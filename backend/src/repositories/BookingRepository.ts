import { DatabaseSync } from 'node:sqlite';
import { BookingRecord, BookingStatus, BookingWithEvent, IBookingRepository } from './types.js';

export type { BookingRecord, BookingStatus, BookingWithEvent };

interface BookingRow {
  id: number;
  user_id: number;
  event_id: number;
  tickets: number;
  total_price: number;
  booked_at: string;
  status: BookingStatus;
}

interface BookingJoinRow extends BookingRow {
  event_code: string;
  event_name: string;
  event_venue: string;
  event_category: string;
  event_date_time: string;
  event_ticket_price: number;
  event_seats_available: number;
}

function mapBookingRow(row: BookingRow): BookingRecord {
  return {
    id: Number(row.id),
    userId: Number(row.user_id),
    eventId: Number(row.event_id),
    tickets: Number(row.tickets),
    totalPrice: Number(row.total_price),
    bookedAt: row.booked_at,
    status: row.status
  };
}

export class BookingRepository implements IBookingRepository {
  constructor(private readonly db: DatabaseSync) {}

  async create(input: {
    userId: number;
    eventId: number;
    tickets: number;
    totalPrice: number;
  }): Promise<BookingRecord> {
    const bookedAt = new Date().toISOString();
    const result = this.db
      .prepare(
        `INSERT INTO bookings (user_id, event_id, tickets, total_price, booked_at, status)
         VALUES (?, ?, ?, ?, ?, 'confirmed')`
      )
      .run(input.userId, input.eventId, input.tickets, input.totalPrice, bookedAt);

    return {
      id: Number(result.lastInsertRowid),
      userId: input.userId,
      eventId: input.eventId,
      tickets: input.tickets,
      totalPrice: input.totalPrice,
      bookedAt,
      status: 'confirmed'
    };
  }

  async findById(id: number): Promise<BookingRecord | null> {
    const row = this.db
      .prepare(
        'SELECT id, user_id, event_id, tickets, total_price, booked_at, status FROM bookings WHERE id = ?'
      )
      .get(id) as BookingRow | undefined;

    return row ? mapBookingRow(row) : null;
  }

  async findByUserIdWithEvent(userId: number): Promise<BookingWithEvent[]> {
    const rows = this.db
      .prepare(
        `SELECT
           b.id, b.user_id, b.event_id, b.tickets, b.total_price, b.booked_at, b.status,
           e.event_code, e.name AS event_name, e.venue AS event_venue,
           e.category AS event_category, e.date_time AS event_date_time,
           e.ticket_price AS event_ticket_price, e.seats_available AS event_seats_available
         FROM bookings b
         INNER JOIN events e ON e.id = b.event_id
         WHERE b.user_id = ?
         ORDER BY b.booked_at DESC, b.id DESC`
      )
      .all(userId) as unknown as BookingJoinRow[];

    return rows.map((row) => ({
      ...mapBookingRow(row),
      event: {
        id: Number(row.event_id),
        eventCode: row.event_code,
        name: row.event_name,
        venue: row.event_venue,
        category: row.event_category,
        dateTime: row.event_date_time,
        ticketPrice: Number(row.event_ticket_price),
        seatsAvailable: Number(row.event_seats_available)
      }
    }));
  }

  async markCancelled(id: number): Promise<BookingRecord> {
    this.db.prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ?").run(id);
    const updated = await this.findById(id);
    if (!updated) {
      throw new Error(`Booking ${id} not found after cancellation`);
    }
    return updated;
  }
}
