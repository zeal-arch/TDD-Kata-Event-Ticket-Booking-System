import cors from 'cors';
import express, { Express } from 'express';
import { DatabaseSync } from 'node:sqlite';
import { AuthController } from './controllers/AuthController.js';
import { openDatabase } from './db/database.js';
import { errorHandler } from './middleware/errorHandler.js';
import { UserRepository } from './repositories/UserRepository.js';
import { createAuthRouter } from './routes/authRoutes.js';
import { AuthService } from './services/AuthService.js';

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
  const authService = new AuthService(userRepository, config.jwtSecret, adminInviteSecret);
  const authController = new AuthController(authService);

  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.use('/api/auth', createAuthRouter(authController));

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
