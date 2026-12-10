import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { ForbiddenError, UnauthorizedError } from '../errors/AppError.js';
import { UserRole } from '../repositories/UserRepository.js';

export interface AuthenticatedUser {
  id: number;
  email: string;
  role: UserRole;
  name: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

interface JwtPayload {
  sub: number;
  email: string;
  role: UserRole;
  name: string;
}

export function createAuthMiddleware(jwtSecret: string) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedError('Missing or invalid Authorization header');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      throw new UnauthorizedError('Missing JWT token');
    }

    try {
      const decoded = jwt.verify(token, jwtSecret) as unknown as JwtPayload;
      req.user = {
        id: Number(decoded.sub),
        email: decoded.email,
        role: decoded.role,
        name: decoded.name
      };
      next();
    } catch {
      throw new UnauthorizedError('Invalid or expired JWT token');
    }
  };
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) {
    throw new UnauthorizedError('Authentication required');
  }
  if (req.user.role !== 'admin') {
    throw new ForbiddenError('Admin access required');
  }
  next();
}
