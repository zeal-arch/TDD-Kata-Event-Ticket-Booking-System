import cors from 'cors';
import express, { Express } from 'express';
import { getSupabaseConfig } from './config/supabase.js';
import { AuthController } from './controllers/AuthController.js';
import { BookingController } from './controllers/BookingController.js';
import { EventController } from './controllers/EventController.js';
import { createAuthMiddleware } from './middleware/authMiddleware.js';
import { errorHandler } from './middleware/errorHandler.js';
import { PostgresStore } from './repositories/PostgresStore.js';
import { SqliteStore } from './repositories/SqliteStore.js';
import { DatabaseStore } from './repositories/types.js';
import { createAuthRouter } from './routes/authRoutes.js';
import { createBookingRouter } from './routes/bookingRoutes.js';
import { createEventRouter } from './routes/eventRoutes.js';
import { AuthService } from './services/AuthService.js';
import { BookingService } from './services/BookingService.js';
import { EventService } from './services/EventService.js';

export interface AppConfig {
  dbPath?: string;
  databaseUrl?: string;
  store?: DatabaseStore;
  jwtSecret: string;
  adminInviteSecret?: string;
  supabaseUrl?: string;
  supabasePublishableKey?: string;
}

export interface AppInstance {
  app: Express;
  store: DatabaseStore;
  close: () => void | Promise<void>;
}

function resolveStore(config: AppConfig): DatabaseStore {
  if (config.store) {
    return config.store;
  }
  if (config.databaseUrl) {
    return PostgresStore.fromConnectionString(config.databaseUrl);
  }
  if (config.dbPath) {
    return new SqliteStore(config.dbPath);
  }
  throw new Error('Provide one of store, databaseUrl, or dbPath in AppConfig');
}

export function createApp(config: AppConfig): AppInstance {
  const store = resolveStore(config);
  const adminInviteSecret = config.adminInviteSecret ?? '';

  const authService = new AuthService(store.users, config.jwtSecret, adminInviteSecret);
  const eventService = new EventService(store.events);
  const bookingService = new BookingService(store);

  const authController = new AuthController(authService);
  const eventController = new EventController(eventService);
  const bookingController = new BookingController(bookingService);
  const requireAuth = createAuthMiddleware(config.jwtSecret);

  const supabaseConfig = getSupabaseConfig({
    url: config.supabaseUrl,
    publishableKey: config.supabasePublishableKey
  });

  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      database: store.kind,
      supabaseConfigured: supabaseConfig.configured
    });
  });

  app.use('/api/auth', createAuthRouter(authController));
  app.use('/api/events', createEventRouter(eventController, bookingController, requireAuth));
  app.use('/api/bookings', createBookingRouter(bookingController, requireAuth));

  app.use(errorHandler);

  return {
    app,
    store,
    close: () => store.close()
  };
}
