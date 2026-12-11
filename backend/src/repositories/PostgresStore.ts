import { Pool } from 'pg';
import {
  BookingRecord,
  BookingStatus,
  BookingWithEvent,
  CreateEventData,
  CreateUserInput,
  DatabaseStore,
  EventRecord,
  EventSearchFilters,
  IBookingRepository,
  IEventRepository,
  IUserRepository,
  RepositoryBundle,
  UpdateEventData,
  UserRecord,
  UserRole
} from './types.js';

export interface QueryResult<T = Record<string, unknown>> {
  rows: T[];
  rowCount: number | null;
}

export interface QueryExecutor {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<QueryResult<T>>;
}

export interface QueryPool extends QueryExecutor {
  connect(): Promise<QueryExecutor & { release: () => void }>;
  end(): Promise<void>;
}

function toIso(value: string | Date): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

interface PgUserRow {
  id: string | number;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  created_at: string | Date;
}

interface PgEventRow {
  id: string | number;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  date_time: string | Date;
  ticket_price: string | number;
  seats_available: number;
  created_at: string | Date;
  updated_at: string | Date;
}

interface PgBookingRow {
  id: string | number;
  user_id: string | number;
  event_id: string | number;
  tickets: number;
  total_price: string | number;
  booked_at: string | Date;
  status: BookingStatus;
}

interface PgBookingJoinRow extends PgBookingRow {
  event_code: string;
  event_name: string;
  event_venue: string;
  event_category: string;
  event_date_time: string | Date;
  event_ticket_price: string | number;
  event_seats_available: number;
}

function mapUserRow(row: PgUserRow): UserRecord {
  return {
    id: Number(row.id),
    name: row.name,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role,
    createdAt: toIso(row.created_at)
  };
}

function mapEventRow(row: PgEventRow): EventRecord {
  return {
    id: Number(row.id),
    eventCode: row.event_code,
    name: row.name,
    venue: row.venue,
    category: row.category,
    dateTime: toIso(row.date_time),
    ticketPrice: Number(row.ticket_price),
    seatsAvailable: Number(row.seats_available),
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at)
  };
}

function mapBookingRow(row: PgBookingRow): BookingRecord {
  return {
    id: Number(row.id),
    userId: Number(row.user_id),
    eventId: Number(row.event_id),
    tickets: Number(row.tickets),
    totalPrice: Number(row.total_price),
    bookedAt: toIso(row.booked_at),
    status: row.status
  };
}

const EVENT_COLUMNS =
  'id, event_code, name, venue, category, date_time, ticket_price, seats_available, created_at, updated_at';

class PgUserRepository implements IUserRepository {
  constructor(private readonly db: QueryExecutor) {}

  async findByEmail(email: string): Promise<UserRecord | null> {
    const res = await this.db.query<PgUserRow>(
      'SELECT id, name, email, password_hash, role, created_at FROM users WHERE LOWER(email) = LOWER($1)',
      [email.trim()]
    );
    return res.rows[0] ? mapUserRow(res.rows[0]) : null;
  }

  async findById(id: number): Promise<UserRecord | null> {
    const res = await this.db.query<PgUserRow>(
      'SELECT id, name, email, password_hash, role, created_at FROM users WHERE id = $1',
      [id]
    );
    return res.rows[0] ? mapUserRow(res.rows[0]) : null;
  }

  async create(input: CreateUserInput): Promise<UserRecord> {
    const res = await this.db.query<PgUserRow>(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, email, password_hash, role, created_at`,
      [input.name.trim(), input.email.trim().toLowerCase(), input.passwordHash, input.role]
    );
    return mapUserRow(res.rows[0]);
  }
}

class PgEventRepository implements IEventRepository {
  constructor(private readonly db: QueryExecutor) {}

  async findById(id: number, options?: { forUpdate?: boolean }): Promise<EventRecord | null> {
    const lockClause = options?.forUpdate ? ' FOR UPDATE' : '';
    const res = await this.db.query<PgEventRow>(
      `SELECT ${EVENT_COLUMNS} FROM events WHERE id = $1${lockClause}`,
      [id]
    );
    return res.rows[0] ? mapEventRow(res.rows[0]) : null;
  }

  async findByEventCode(eventCode: string): Promise<EventRecord | null> {
    const res = await this.db.query<PgEventRow>(
      `SELECT ${EVENT_COLUMNS} FROM events WHERE LOWER(event_code) = LOWER($1)`,
      [eventCode.trim()]
    );
    return res.rows[0] ? mapEventRow(res.rows[0]) : null;
  }

  async create(data: CreateEventData): Promise<EventRecord> {
    const res = await this.db.query<PgEventRow>(
      `INSERT INTO events (event_code, name, venue, category, date_time, ticket_price, seats_available)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING ${EVENT_COLUMNS}`,
      [
        data.eventCode,
        data.name,
        data.venue,
        data.category,
        data.dateTime,
        data.ticketPrice,
        data.seatsAvailable
      ]
    );
    return mapEventRow(res.rows[0]);
  }

  async update(id: number, data: UpdateEventData): Promise<EventRecord | null> {
    const existing = await this.findById(id);
    if (!existing) {
      return null;
    }

    const res = await this.db.query<PgEventRow>(
      `UPDATE events
       SET event_code = $1, name = $2, venue = $3, category = $4, date_time = $5,
           ticket_price = $6, seats_available = $7, updated_at = NOW()
       WHERE id = $8
       RETURNING ${EVENT_COLUMNS}`,
      [
        data.eventCode ?? existing.eventCode,
        data.name ?? existing.name,
        data.venue ?? existing.venue,
        data.category ?? existing.category,
        data.dateTime ?? existing.dateTime,
        data.ticketPrice ?? existing.ticketPrice,
        data.seatsAvailable ?? existing.seatsAvailable,
        id
      ]
    );
    return res.rows[0] ? mapEventRow(res.rows[0]) : null;
  }

  async delete(id: number): Promise<boolean> {
    const res = await this.db.query('DELETE FROM events WHERE id = $1', [id]);
    return (res.rowCount ?? 0) > 0;
  }

  async listUpcoming(nowIso: string, includePast = false): Promise<EventRecord[]> {
    if (includePast) {
      const res = await this.db.query<PgEventRow>(
        `SELECT ${EVENT_COLUMNS} FROM events ORDER BY date_time ASC`
      );
      return res.rows.map(mapEventRow);
    }

    const res = await this.db.query<PgEventRow>(
      `SELECT ${EVENT_COLUMNS} FROM events WHERE date_time > $1 ORDER BY date_time ASC`,
      [nowIso]
    );
    return res.rows.map(mapEventRow);
  }

  async search(filters: EventSearchFilters, nowIso: string): Promise<EventRecord[]> {
    const clauses: string[] = [];
    const params: unknown[] = [];
    const pushParam = (value: unknown): string => {
      params.push(value);
      return `$${params.length}`;
    };

    if (!filters.includePast) {
      clauses.push(`date_time > ${pushParam(nowIso)}`);
    }
    if (filters.name) {
      clauses.push(`LOWER(name) LIKE ${pushParam(`%${filters.name.toLowerCase()}%`)}`);
    }
    if (filters.venue) {
      clauses.push(`LOWER(venue) LIKE ${pushParam(`%${filters.venue.toLowerCase()}%`)}`);
    }
    if (filters.category) {
      clauses.push(`LOWER(category) = LOWER(${pushParam(filters.category)})`);
    }
    if (filters.dateFrom) {
      clauses.push(`date_time >= ${pushParam(filters.dateFrom)}`);
    }
    if (filters.dateTo) {
      clauses.push(`date_time <= ${pushParam(filters.dateTo)}`);
    }
    if (filters.minPrice !== undefined) {
      clauses.push(`ticket_price >= ${pushParam(filters.minPrice)}`);
    }
    if (filters.maxPrice !== undefined) {
      clauses.push(`ticket_price <= ${pushParam(filters.maxPrice)}`);
    }

    const whereClause = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const res = await this.db.query<PgEventRow>(
      `SELECT ${EVENT_COLUMNS} FROM events ${whereClause} ORDER BY date_time ASC`,
      params
    );
    return res.rows.map(mapEventRow);
  }

  async adjustSeats(id: number, delta: number): Promise<EventRecord> {
    const res = await this.db.query<PgEventRow>(
      `UPDATE events
       SET seats_available = seats_available + $1, updated_at = NOW()
       WHERE id = $2
       RETURNING ${EVENT_COLUMNS}`,
      [delta, id]
    );
    if (!res.rows[0]) {
      throw new Error(`Event ${id} not found after seat adjustment`);
    }
    return mapEventRow(res.rows[0]);
  }
}

class PgBookingRepository implements IBookingRepository {
  constructor(private readonly db: QueryExecutor) {}

  async create(input: {
    userId: number;
    eventId: number;
    tickets: number;
    totalPrice: number;
  }): Promise<BookingRecord> {
    const res = await this.db.query<PgBookingRow>(
      `INSERT INTO bookings (user_id, event_id, tickets, total_price, status)
       VALUES ($1, $2, $3, $4, 'confirmed')
       RETURNING id, user_id, event_id, tickets, total_price, booked_at, status`,
      [input.userId, input.eventId, input.tickets, input.totalPrice]
    );
    return mapBookingRow(res.rows[0]);
  }

  async findById(id: number, options?: { forUpdate?: boolean }): Promise<BookingRecord | null> {
    const lockClause = options?.forUpdate ? ' FOR UPDATE' : '';
    const res = await this.db.query<PgBookingRow>(
      `SELECT id, user_id, event_id, tickets, total_price, booked_at, status
       FROM bookings WHERE id = $1${lockClause}`,
      [id]
    );
    return res.rows[0] ? mapBookingRow(res.rows[0]) : null;
  }

  async findByUserIdWithEvent(userId: number): Promise<BookingWithEvent[]> {
    const res = await this.db.query<PgBookingJoinRow>(
      `SELECT
         b.id, b.user_id, b.event_id, b.tickets, b.total_price, b.booked_at, b.status,
         e.event_code, e.name AS event_name, e.venue AS event_venue,
         e.category AS event_category, e.date_time AS event_date_time,
         e.ticket_price AS event_ticket_price, e.seats_available AS event_seats_available
       FROM bookings b
       INNER JOIN events e ON e.id = b.event_id
       WHERE b.user_id = $1
       ORDER BY b.booked_at DESC, b.id DESC`,
      [userId]
    );

    return res.rows.map((row) => ({
      ...mapBookingRow(row),
      event: {
        id: Number(row.event_id),
        eventCode: row.event_code,
        name: row.event_name,
        venue: row.event_venue,
        category: row.event_category,
        dateTime: toIso(row.event_date_time),
        ticketPrice: Number(row.event_ticket_price),
        seatsAvailable: Number(row.event_seats_available)
      }
    }));
  }

  async markCancelled(id: number): Promise<BookingRecord> {
    const res = await this.db.query<PgBookingRow>(
      `UPDATE bookings
       SET status = 'cancelled'
       WHERE id = $1
       RETURNING id, user_id, event_id, tickets, total_price, booked_at, status`,
      [id]
    );
    if (!res.rows[0]) {
      throw new Error(`Booking ${id} not found after cancellation`);
    }
    return mapBookingRow(res.rows[0]);
  }
}

export class PostgresStore implements DatabaseStore {
  public readonly kind = 'postgres' as const;
  public readonly users: IUserRepository;
  public readonly events: IEventRepository;
  public readonly bookings: IBookingRepository;

  constructor(private readonly pool: QueryPool) {
    this.users = new PgUserRepository(pool);
    this.events = new PgEventRepository(pool);
    this.bookings = new PgBookingRepository(pool);
  }

  static fromConnectionString(connectionString: string): PostgresStore {
    const isLocal =
      connectionString.includes('localhost') || connectionString.includes('127.0.0.1');
    const pool = new Pool({
      connectionString,
      ssl: isLocal ? false : { rejectUnauthorized: false }
    });
    return new PostgresStore(pool as unknown as QueryPool);
  }

  async inTransaction<T>(fn: (repos: RepositoryBundle) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await fn({
        users: new PgUserRepository(client),
        events: new PgEventRepository(client),
        bookings: new PgBookingRepository(client)
      });
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
