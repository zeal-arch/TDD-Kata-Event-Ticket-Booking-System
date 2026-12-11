import { DatabaseSync } from 'node:sqlite';
import { CreateUserInput, IUserRepository, UserRecord, UserRole } from './types.js';

export type { CreateUserInput, UserRecord, UserRole };

interface UserRow {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  created_at: string;
}

function mapUserRow(row: UserRow): UserRecord {
  return {
    id: Number(row.id),
    name: row.name,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role,
    createdAt: row.created_at
  };
}

export class UserRepository implements IUserRepository {
  constructor(private readonly db: DatabaseSync) {}

  async findByEmail(email: string): Promise<UserRecord | null> {
    const row = this.db
      .prepare('SELECT id, name, email, password_hash, role, created_at FROM users WHERE email = ?')
      .get(email.trim().toLowerCase()) as UserRow | undefined;

    return row ? mapUserRow(row) : null;
  }

  async findById(id: number): Promise<UserRecord | null> {
    const row = this.db
      .prepare('SELECT id, name, email, password_hash, role, created_at FROM users WHERE id = ?')
      .get(id) as UserRow | undefined;

    return row ? mapUserRow(row) : null;
  }

  async create(input: CreateUserInput): Promise<UserRecord> {
    const now = new Date().toISOString();
    const normalizedEmail = input.email.trim().toLowerCase();

    const result = this.db
      .prepare(
        'INSERT INTO users (name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)'
      )
      .run(input.name.trim(), normalizedEmail, input.passwordHash, input.role, now);

    return {
      id: Number(result.lastInsertRowid),
      name: input.name.trim(),
      email: normalizedEmail,
      passwordHash: input.passwordHash,
      role: input.role,
      createdAt: now
    };
  }
}
