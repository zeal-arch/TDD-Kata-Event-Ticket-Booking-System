import cors from 'cors';
import express, { Express } from 'express';
import { DatabaseSync } from 'node:sqlite';
import { AuthController } from './controllers/AuthController.js';
import { EventController } from './controllers/EventController.js';
import { openDatabase } from './db/database.js';
import { createAuthMiddleware } from './middleware/authMiddleware.js';
import { errorHandler } from './middleware/errorHandler.js';
import { EventRepository } from './repositories/EventRepository.js';
import { UserRepository } from './repositories/UserRepository.js';
import { createAuthRouter } from './routes/authRoutes.js';
import { createEventRouter } from './routes/eventRoutes.js';
import { AuthService } from './services/AuthService.js';
import { EventService } from './services/EventService.js';

export interface AppConfig {
  dbPath: string;
  jwtSecret: string;
  adminInviteSecret?: string;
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

  const authService = new AuthService(userRepository, config.jwtSecret, adminInviteSecret);
  const eventService = new EventService(eventRepository);

  const authController = new AuthController(authService);
  const eventController = new EventController(eventService);
  const requireAuth = createAuthMiddleware(config.jwtSecret);

  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.use('/api/auth', createAuthRouter(authController));
  app.use('/api/events', createEventRouter(eventController, requireAuth));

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
