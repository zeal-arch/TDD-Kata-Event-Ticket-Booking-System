import cors from 'cors';
import express, { Express } from 'express';
import { DatabaseSync } from 'node:sqlite';
import { getSupabaseConfig } from './config/supabase.js';
import { AuthController } from './controllers/AuthController.js';
import { BookingController } from './controllers/BookingController.js';
import { EventController } from './controllers/EventController.js';
import { openDatabase } from './db/database.js';
import { createAuthMiddleware } from './middleware/authMiddleware.js';
import { errorHandler } from './middleware/errorHandler.js';
import { BookingRepository } from './repositories/BookingRepository.js';
import { EventRepository } from './repositories/EventRepository.js';
import { UserRepository } from './repositories/UserRepository.js';
import { createAuthRouter } from './routes/authRoutes.js';
import { createBookingRouter } from './routes/bookingRoutes.js';
import { createEventRouter } from './routes/eventRoutes.js';
import { AuthService } from './services/AuthService.js';
import { BookingService } from './services/BookingService.js';
import { EventService } from './services/EventService.js';

export interface AppConfig {
  dbPath: string;
  jwtSecret: string;
  adminInviteSecret?: string;
  supabaseUrl?: string;
  supabasePublishableKey?: string;
}

export interface AppInstance {
  app: Express;
  db: DatabaseSync;
  close: () => void;
}

export function createApp(config: AppConfig): AppInstance {
  const db = openDatabase(config.dbPath);
  const adminInviteSecret = config.adminInviteSecret ?? '';

  const userRepository = new UserRepository(db);
  const eventRepository = new EventRepository(db);
  const bookingRepository = new BookingRepository(db);

  const authService = new AuthService(userRepository, config.jwtSecret, adminInviteSecret);
  const eventService = new EventService(eventRepository);
  const bookingService = new BookingService(db, bookingRepository, eventRepository);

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
      database: 'sqlite',
      supabaseConfigured: supabaseConfig.configured
    });
  });

  app.use('/api/auth', createAuthRouter(authController));
  app.use('/api/events', createEventRouter(eventController, bookingController, requireAuth));
  app.use('/api/bookings', createBookingRouter(bookingController, requireAuth));

  app.use(errorHandler);

  return {
    app,
    db,
    close: () => {
      if (db.isOpen) {
        db.close();
      }
    }
  };
}
