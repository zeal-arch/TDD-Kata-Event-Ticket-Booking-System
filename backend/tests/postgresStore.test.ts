import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { PostgresStore, QueryExecutor, QueryPool } from '../src/repositories/PostgresStore.js';

describe('PostgresStore (Supabase PostgreSQL adapter)', () => {
  it('executes parameterized queries and manages transactions with BEGIN/COMMIT/ROLLBACK and release', async () => {
    const calls: Array<{ sql: string; params: unknown[] }> = [];
    let released = 0;

    const fakeClient: QueryExecutor & { release: () => void } = {
      query: vi.fn(async (sql: string, params: unknown[] = []) => {
        calls.push({ sql: sql.trim(), params });
        if (sql.includes('FROM users WHERE LOWER(email)')) {
          return {
            rows: [
              {
                id: '7',
                name: 'PG Admin',
                email: 'admin@dummy.com',
                password_hash: 'hash',
                role: 'admin',
                created_at: new Date('2026-12-11T00:00:00Z')
              }
            ],
            rowCount: 1
          };
        }
        if (sql.includes('FROM events WHERE id = $1')) {
          return {
            rows: [
              {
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
              }
            ],
            rowCount: 1
          };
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

    const user = await store.users.findByEmail(' ADMIN@DUMMY.COM ');
    expect(user).toMatchObject({
      id: 7,
      name: 'PG Admin',
      email: 'admin@dummy.com',
      role: 'admin',
      createdAt: '2026-12-11T00:00:00.000Z'
    });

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
