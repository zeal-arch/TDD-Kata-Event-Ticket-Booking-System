import { DatabaseSync } from 'node:sqlite';
import { openDatabase } from '../db/database.js';
import { BookingRepository } from './BookingRepository.js';
import { EventRepository } from './EventRepository.js';
import { DatabaseStore, RepositoryBundle } from './types.js';
import { UserRepository } from './UserRepository.js';

export class SqliteStore implements DatabaseStore {
  public readonly kind = 'sqlite' as const;
  public readonly db: DatabaseSync;
  public readonly users: UserRepository;
  public readonly events: EventRepository;
  public readonly bookings: BookingRepository;

  constructor(dbPath: string) {
    this.db = openDatabase(dbPath);
    this.users = new UserRepository(this.db);
    this.events = new EventRepository(this.db);
    this.bookings = new BookingRepository(this.db);
  }

  async inTransaction<T>(fn: (repos: RepositoryBundle) => Promise<T>): Promise<T> {
    this.db.exec('BEGIN IMMEDIATE;');
    try {
      const result = await fn({
        users: this.users,
        events: this.events,
        bookings: this.bookings
      });
      this.db.exec('COMMIT;');
      return result;
    } catch (error) {
      this.db.exec('ROLLBACK;');
      throw error;
    }
  }

  close(): void {
    if (this.db.isOpen) {
      this.db.close();
    }
  }
}
