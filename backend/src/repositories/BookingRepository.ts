import { DatabaseSync } from 'node:sqlite';

export type BookingStatus = 'confirmed' | 'cancelled';

export interface BookingRecord {
  id: number;
  userId: number;
  eventId: number;
  tickets: number;
  totalPrice: number;
  bookedAt: string;
  status: BookingStatus;
}

export interface BookingWithEvent extends BookingRecord {
  event: {
    id: number;
    eventCode: string;
    name: string;
    venue: string;
    category: string;
    dateTime: string;
    ticketPrice: number;
    seatsAvailable: number;
  };
}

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

export class BookingRepository {
  constructor(private readonly db: DatabaseSync) {}

  create(input: {
    userId: number;
    eventId: number;
    tickets: number;
    totalPrice: number;
  }): BookingRecord {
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

  findById(id: number): BookingRecord | null {
    const row = this.db
      .prepare(
        'SELECT id, user_id, event_id, tickets, total_price, booked_at, status FROM bookings WHERE id = ?'
      )
      .get(id) as BookingRow | undefined;

    return row ? mapBookingRow(row) : null;
  }

  findByUserIdWithEvent(userId: number): BookingWithEvent[] {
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

  markCancelled(id: number): BookingRecord {
    this.db.prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ?").run(id);
    const updated = this.findById(id);
    if (!updated) {
      throw new Error(`Booking ${id} not found after cancellation`);
    }
    return updated;
  }
}
