import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { PostgresStore, QueryExecutor, QueryPool } from '../src/repositories/PostgresStore.js';

describe('PostgresStore (Supabase PostgreSQL adapter)', () => {
  it('executes parameterized queries and manages transactions with BEGIN/COMMIT/ROLLBACK and release', async () => {
    const calls: Array<{ sql: string; params: unknown[] }> = [];
    let released = 0;

    const sampleEventRow = {
      id: '10',
      event_code: 'PG-1',
      name: 'PG Event',
      venue: 'Cloud Hall',
      category: 'conference',
      date_time: new Date('2027-01-01T18:00:00Z'),
      ticket_price: '99.50',
      seats_available: 40,
      created_at: new Date('2026-12-11T00:00:00Z'),
      updated_at: new Date('2026-12-11T00:00:00Z')
    };

    const sampleUserRow = {
      id: '7',
      name: 'PG Admin',
      email: 'admin@dummy.com',
      password_hash: 'hash',
      role: 'admin',
      created_at: new Date('2026-12-11T00:00:00Z')
    };

    const sampleBookingRow = {
      id: '21',
      user_id: '7',
      event_id: '10',
      tickets: 2,
      total_price: '199.00',
      booked_at: new Date('2026-12-11T01:00:00Z'),
      status: 'confirmed'
    };

    const fakeClient: QueryExecutor & { release: () => void } = {
      query: vi.fn(async (sql: string, params: unknown[] = []) => {
        const trimmed = sql.trim();
        calls.push({ sql: trimmed, params });

        if (trimmed.includes('INSERT INTO users') || trimmed.includes('FROM users')) {
          return { rows: [sampleUserRow], rowCount: 1 };
        }
        if (trimmed.startsWith('DELETE FROM events')) {
          return { rows: [], rowCount: 1 };
        }
        if (trimmed.includes('FROM bookings b')) {
          return {
            rows: [
              {
                ...sampleBookingRow,
                event_code: sampleEventRow.event_code,
                event_name: sampleEventRow.name,
                event_venue: sampleEventRow.venue,
                event_category: sampleEventRow.category,
                event_date_time: sampleEventRow.date_time,
                event_ticket_price: sampleEventRow.ticket_price,
                event_seats_available: sampleEventRow.seats_available
              }
            ],
            rowCount: 1
          };
        }
        if (trimmed.includes('UPDATE bookings')) {
          return { rows: [{ ...sampleBookingRow, status: 'cancelled' }], rowCount: 1 };
        }
        if (trimmed.includes('INSERT INTO bookings') || trimmed.includes('FROM bookings WHERE')) {
          return { rows: [sampleBookingRow], rowCount: 1 };
        }
        if (
          trimmed.includes('FROM events') ||
          trimmed.includes('INSERT INTO events') ||
          trimmed.includes('UPDATE events')
        ) {
          return { rows: [sampleEventRow], rowCount: 1 };
        }
        return { rows: [], rowCount: 0 };
      }),
      release: () => {
        released += 1;
      }
    };

    const fakePool: QueryPool = {
      query: fakeClient.query,
      connect: vi.fn(async () => fakeClient),
      end: vi.fn(async () => undefined)
    };

    const store = new PostgresStore(fakePool);
    expect(store.kind).toBe('postgres');

    // Users
    const byEmail = await store.users.findByEmail(' ADMIN@DUMMY.COM ');
    expect(byEmail).toMatchObject({ id: 7, email: 'admin@dummy.com', role: 'admin' });
    expect(await store.users.findById(7)).toMatchObject({ id: 7 });
    expect(
      await store.users.create({
        name: 'PG Admin',
        email: 'admin@dummy.com',
        passwordHash: 'hash',
        role: 'admin'
      })
    ).toMatchObject({ id: 7 });

    // Events
    expect(
      await store.events.create({
        eventCode: 'PG-1',
        name: 'PG Event',
        venue: 'Cloud Hall',
        category: 'conference',
        dateTime: '2027-01-01T18:00:00.000Z',
        ticketPrice: 99.5,
        seatsAvailable: 40
      })
    ).toMatchObject({ id: 10, eventCode: 'PG-1' });
    expect(await store.events.findByEventCode('PG-1')).toMatchObject({ id: 10 });
    expect(await store.events.update(10, { name: 'PG Event Updated' })).toMatchObject({ id: 10 });
    expect(await store.events.listUpcoming('2026-12-11T00:00:00.000Z', false)).toHaveLength(1);
    expect(await store.events.listUpcoming('2026-12-11T00:00:00.000Z', true)).toHaveLength(1);
    expect(
      await store.events.search(
        {
          name: 'PG',
          venue: 'Cloud',
          category: 'conference',
          dateFrom: '2026-12-01T00:00:00.000Z',
          dateTo: '2028-01-01T00:00:00.000Z',
          minPrice: 50,
          maxPrice: 150
        },
        '2026-12-11T00:00:00.000Z'
      )
    ).toHaveLength(1);
    expect(await store.events.adjustSeats(10, -2)).toMatchObject({ seatsAvailable: 40 });
    expect(await store.events.delete(10)).toBe(true);

    // Bookings
    expect(
      await store.bookings.create({ userId: 7, eventId: 10, tickets: 2, totalPrice: 199 })
    ).toMatchObject({ id: 21, totalPrice: 199 });
    expect(await store.bookings.findById(21, { forUpdate: true })).toMatchObject({ id: 21 });
    expect(await store.bookings.findByUserIdWithEvent(7)).toHaveLength(1);
    expect(await store.bookings.markCancelled(21)).toMatchObject({ status: 'cancelled' });

    // Transactions
    await store.inTransaction(async (repos) => {
      const event = await repos.events.findById(10, { forUpdate: true });
      expect(event?.ticketPrice).toBe(99.5);
    });

    expect(calls.some((c) => c.sql === 'BEGIN')).toBe(true);
    expect(calls.some((c) => c.sql.includes('FOR UPDATE'))).toBe(true);
    expect(calls.some((c) => c.sql === 'COMMIT')).toBe(true);
    expect(released).toBe(1);

    await expect(
      store.inTransaction(async () => {
        throw new Error('boom');
      })
    ).rejects.toThrow('boom');

    expect(calls.some((c) => c.sql === 'ROLLBACK')).toBe(true);
    expect(released).toBe(2);

    await store.close();
    expect(fakePool.end).toHaveBeenCalledTimes(1);
  });

  it('mounts PostgresStore via createApp and reports database: postgres on /api/health', async () => {
    const fakePool: QueryPool = {
      query: vi.fn(async () => ({ rows: [], rowCount: 0 })),
      connect: vi.fn(async () => ({
        query: vi.fn(async () => ({ rows: [], rowCount: 0 })),
        release: () => undefined
      })),
      end: vi.fn(async () => undefined)
    };

    const store = new PostgresStore(fakePool);
    const appInstance = createApp({
      store,
      jwtSecret: 'test-jwt-secret',
      supabaseUrl: 'https://example.supabase.co',
      supabasePublishableKey: 'sb_publishable_123'
    });

    const health = await request(appInstance.app).get('/api/health');
    expect(health.status).toBe(200);
    expect(health.body).toEqual({
      status: 'ok',
      database: 'postgres',
      supabaseConfigured: true
    });

    await appInstance.close();
  });
});
