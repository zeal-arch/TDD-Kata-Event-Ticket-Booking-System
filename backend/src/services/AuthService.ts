import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  UnauthorizedError
} from '../errors/AppError.js';
import { IUserRepository, UserRecord, UserRole } from '../repositories/types.js';

export interface PublicUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  user: PublicUser;
}

export interface RegisterInput {
  name?: unknown;
  email?: unknown;
  password?: unknown;
  role?: unknown;
  adminSecret?: unknown;
}

export interface LoginInput {
  email?: unknown;
  password?: unknown;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function toPublicUser(user: UserRecord): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt
  };
}

export class AuthService {
  constructor(
    private readonly userRepository: IUserRepository,
    private readonly jwtSecret: string,
    private readonly adminInviteSecret: string
  ) {}

  async register(input: RegisterInput): Promise<AuthResponse> {
    const name = typeof input.name === 'string' ? input.name.trim() : '';
    const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
    const password = typeof input.password === 'string' ? input.password : '';

    if (!name) {
      throw new BadRequestError('Name is required');
    }
    if (!email || !EMAIL_REGEX.test(email)) {
      throw new BadRequestError('Valid email is required');
    }
    if (password.length < 6) {
      throw new BadRequestError('Password must be at least 6 characters long');
    }

    let role: UserRole = 'user';
    if (input.role !== undefined) {
      if (input.role !== 'user' && input.role !== 'admin') {
        throw new BadRequestError('Role must be either user or admin');
      }
      if (input.role === 'admin') {
        if (
          typeof input.adminSecret !== 'string' ||
          !this.adminInviteSecret ||
          input.adminSecret !== this.adminInviteSecret
        ) {
          throw new ForbiddenError('Valid admin invite secret is required to register an admin');
        }
        role = 'admin';
      }
    }

    const existing = await this.userRepository.findByEmail(email);
    if (existing) {
      throw new ConflictError('A user with this email already exists');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const created = await this.userRepository.create({
      name,
      email,
      passwordHash,
      role
    });

    return {
      token: this.signToken(created),
      user: toPublicUser(created)
    };
  }

  async login(input: LoginInput): Promise<AuthResponse> {
    const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
    const password = typeof input.password === 'string' ? input.password : '';

    if (!email || !password) {
      throw new BadRequestError('Email and password are required');
    }

    const user = await this.userRepository.findByEmail(email);
    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedError('Invalid email or password');
    }

    return {
      token: this.signToken(user),
      user: toPublicUser(user)
    };
  }

  private signToken(user: UserRecord): string {
    return jwt.sign(
      {
        sub: user.id,
        email: user.email,
        role: user.role,
        name: user.name
      },
      this.jwtSecret,
      { expiresIn: '24h' }
    );
  }
}
