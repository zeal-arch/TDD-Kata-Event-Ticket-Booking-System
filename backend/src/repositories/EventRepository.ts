import { DatabaseSync, SQLInputValue } from 'node:sqlite';

export interface EventRecord {
  id: number;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateEventData {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
}

export interface UpdateEventData {
  eventCode?: string;
  name?: string;
  venue?: string;
  category?: string;
  dateTime?: string;
  ticketPrice?: number;
  seatsAvailable?: number;
}

export interface EventSearchFilters {
  name?: string;
  venue?: string;
  category?: string;
  dateFrom?: string;
  dateTo?: string;
  minPrice?: number;
  maxPrice?: number;
  includePast?: boolean;
}

interface EventRow {
  id: number;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  date_time: string;
  ticket_price: number;
  seats_available: number;
  created_at: string;
  updated_at: string;
}

function mapEventRow(row: EventRow): EventRecord {
  return {
    id: Number(row.id),
    eventCode: row.event_code,
    name: row.name,
    venue: row.venue,
    category: row.category,
    dateTime: row.date_time,
    ticketPrice: Number(row.ticket_price),
    seatsAvailable: Number(row.seats_available),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

const EVENT_SELECT_COLUMNS =
  'id, event_code, name, venue, category, date_time, ticket_price, seats_available, created_at, updated_at';

export class EventRepository {
  constructor(private readonly db: DatabaseSync) {}

  findById(id: number): EventRecord | null {
    const row = this.db
      .prepare(`SELECT ${EVENT_SELECT_COLUMNS} FROM events WHERE id = ?`)
      .get(id) as EventRow | undefined;

    return row ? mapEventRow(row) : null;
  }

  findByEventCode(eventCode: string): EventRecord | null {
    const row = this.db
      .prepare(`SELECT ${EVENT_SELECT_COLUMNS} FROM events WHERE LOWER(event_code) = LOWER(?)`)
      .get(eventCode.trim()) as EventRow | undefined;

    return row ? mapEventRow(row) : null;
  }

  create(data: CreateEventData): EventRecord {
    const now = new Date().toISOString();
    const result = this.db
      .prepare(
        `INSERT INTO events (event_code, name, venue, category, date_time, ticket_price, seats_available, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        data.eventCode,
        data.name,
        data.venue,
        data.category,
        data.dateTime,
        data.ticketPrice,
        data.seatsAvailable,
        now,
        now
      );

    return {
      id: Number(result.lastInsertRowid),
      ...data,
      createdAt: now,
      updatedAt: now
    };
  }

  update(id: number, data: UpdateEventData): EventRecord | null {
    const existing = this.findById(id);
    if (!existing) {
      return null;
    }

    const updated: EventRecord = {
      ...existing,
      eventCode: data.eventCode ?? existing.eventCode,
      name: data.name ?? existing.name,
      venue: data.venue ?? existing.venue,
      category: data.category ?? existing.category,
      dateTime: data.dateTime ?? existing.dateTime,
      ticketPrice: data.ticketPrice ?? existing.ticketPrice,
      seatsAvailable: data.seatsAvailable ?? existing.seatsAvailable,
      updatedAt: new Date().toISOString()
    };

    this.db
      .prepare(
        `UPDATE events
         SET event_code = ?, name = ?, venue = ?, category = ?, date_time = ?, ticket_price = ?, seats_available = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(
        updated.eventCode,
        updated.name,
        updated.venue,
        updated.category,
        updated.dateTime,
        updated.ticketPrice,
        updated.seatsAvailable,
        updated.updatedAt,
        id
      );

    return updated;
  }

  delete(id: number): boolean {
    const result = this.db.prepare('DELETE FROM events WHERE id = ?').run(id);
    return Number(result.changes) > 0;
  }

  listUpcoming(nowIso: string, includePast = false): EventRecord[] {
    if (includePast) {
      const rows = this.db
        .prepare(`SELECT ${EVENT_SELECT_COLUMNS} FROM events ORDER BY date_time ASC`)
        .all() as unknown as EventRow[];
      return rows.map(mapEventRow);
    }

    const rows = this.db
      .prepare(`SELECT ${EVENT_SELECT_COLUMNS} FROM events WHERE date_time > ? ORDER BY date_time ASC`)
      .all(nowIso) as unknown as EventRow[];
    return rows.map(mapEventRow);
  }

  search(filters: EventSearchFilters, nowIso: string): EventRecord[] {
    const clauses: string[] = [];
    const params: SQLInputValue[] = [];

    if (!filters.includePast) {
      clauses.push('date_time > ?');
      params.push(nowIso);
    }
    if (filters.name) {
      clauses.push('LOWER(name) LIKE ?');
      params.push(`%${filters.name.toLowerCase()}%`);
    }
    if (filters.venue) {
      clauses.push('LOWER(venue) LIKE ?');
      params.push(`%${filters.venue.toLowerCase()}%`);
    }
    if (filters.category) {
      clauses.push('LOWER(category) = LOWER(?)');
      params.push(filters.category);
    }
    if (filters.dateFrom) {
      clauses.push('date_time >= ?');
      params.push(filters.dateFrom);
    }
    if (filters.dateTo) {
      clauses.push('date_time <= ?');
      params.push(filters.dateTo);
    }
    if (filters.minPrice !== undefined) {
      clauses.push('ticket_price >= ?');
      params.push(filters.minPrice);
    }
    if (filters.maxPrice !== undefined) {
      clauses.push('ticket_price <= ?');
      params.push(filters.maxPrice);
    }

    const whereClause = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = this.db
      .prepare(`SELECT ${EVENT_SELECT_COLUMNS} FROM events ${whereClause} ORDER BY date_time ASC`)
      .all(...params) as unknown as EventRow[];

    return rows.map(mapEventRow);
  }

  adjustSeats(id: number, delta: number): EventRecord {
    const updatedAt = new Date().toISOString();
    this.db
      .prepare('UPDATE events SET seats_available = seats_available + ?, updated_at = ? WHERE id = ?')
      .run(delta, updatedAt, id);

    const updated = this.findById(id);
    if (!updated) {
      throw new Error(`Event ${id} not found after seat adjustment`);
    }
    return updated;
  }
}
