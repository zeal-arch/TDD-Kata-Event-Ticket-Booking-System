import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { AppInstance, createApp } from '../src/app.js';
import { createTempDbPath, TempDbHandle } from './helpers/testDb.js';

describe('Bookings API (/api/events/:id/* & /api/bookings/*)', () => {
  let dbHandle: TempDbHandle;
  let appInstance: AppInstance;
  let adminToken: string;
  let aliceToken: string;
  let bobToken: string;

  const futureDate = (daysFromNow: number): string => {
    return new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString();
  };

  const pastDate = (daysAgo: number): string => {
    return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
  };

  beforeEach(async () => {
    dbHandle = createTempDbPath('bookings-test-');
    appInstance = createApp({
      dbPath: dbHandle.dbPath,
      jwtSecret: 'test-jwt-secret',
      adminInviteSecret: 'test-admin-secret'
    });

    const adminRes = await request(appInstance.app).post('/api/auth/register').send({
      name: 'Admin User',
      email: 'admin@example.com',
      password: 'Password123!',
      role: 'admin',
      adminSecret: 'test-admin-secret'
    });
    adminToken = adminRes.body.token;

    const aliceRes = await request(appInstance.app).post('/api/auth/register').send({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'Password123!'
    });
    aliceToken = aliceRes.body.token;

    const bobRes = await request(appInstance.app).post('/api/auth/register').send({
      name: 'Bob',
      email: 'bob@example.com',
      password: 'Password123!'
    });
    bobToken = bobRes.body.token;
  });

  afterEach(() => {
    appInstance.close();
    dbHandle.cleanup();
  });

  async function createSampleEvent(overrides: Record<string, unknown> = {}) {
    const res = await request(appInstance.app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'LIVE-001',
        name: 'Acoustic Evening',
        venue: 'Grand Hall',
        category: 'concert',
        dateTime: futureDate(7),
        ticketPrice: 75,
        seatsAvailable: 10,
        ...overrides
      })
      .expect(201);
    return res.body.event;
  }

  describe('POST /api/events/:id/book', () => {
    it('books tickets, calculates totalPrice at booking time, decrements seatsAvailable, and records booking', async () => {
      const event = await createSampleEvent({ ticketPrice: 75, seatsAvailable: 10 });

      const bookRes = await request(appInstance.app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 3 });

      expect(bookRes.status).toBe(201);
      expect(bookRes.body.booking).toMatchObject({
        id: expect.any(Number),
        eventId: event.id,
        tickets: 3,
        totalPrice: 225,
        status: 'confirmed',
        bookedAt: expect.any(String)
      });
      expect(bookRes.body.seatsAvailable).toBe(7);

      // Updating event ticketPrice later must not mutate the historical booking's totalPrice
      await request(appInstance.app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ticketPrice: 120 })
        .expect(200);

      const myBookings = await request(appInstance.app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${aliceToken}`)
        .expect(200);

      expect(myBookings.body.bookings).toHaveLength(1);
      expect(myBookings.body.bookings[0].totalPrice).toBe(225);
      expect(myBookings.body.bookings[0].event.seatsAvailable).toBe(7);
    });

    it('rejects invalid ticket counts (0, negative, float, exceeding available) without changing seats', async () => {
      const event = await createSampleEvent({ seatsAvailable: 5 });

      for (const badTickets of [0, -2, 1.5, 'two', 6]) {
        const res = await request(appInstance.app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${aliceToken}`)
          .send({ tickets: badTickets });

        expect(res.status).toBe(400);
        expect(res.body.error).toEqual(expect.any(String));
      }

      const eventsRes = await request(appInstance.app)
        .get('/api/events')
        .set('Authorization', `Bearer ${aliceToken}`)
        .expect(200);
      expect(eventsRes.body.events[0].seatsAvailable).toBe(5);
    });

    it('rejects booking an event whose dateTime has already passed', async () => {
      const pastEvent = await createSampleEvent({
        eventCode: 'OLD-1',
        dateTime: pastDate(1),
        seatsAvailable: 20
      });

      const res = await request(appInstance.app)
        .post(`/api/events/${pastEvent.id}/book`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 1 });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/past|started/i);
    });
  });

  describe('POST /api/events/:id/add-seats', () => {
    it('allows admin to add seats and rejects regular users or invalid counts', async () => {
      const event = await createSampleEvent({ seatsAvailable: 10 });

      const forbidden = await request(appInstance.app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ seats: 50 });
      expect(forbidden.status).toBe(403);

      const badSeats = await request(appInstance.app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 0 });
      expect(badSeats.status).toBe(400);

      const added = await request(appInstance.app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 50 });
      expect(added.status).toBe(200);
      expect(added.body.event.seatsAvailable).toBe(60);
    });
  });

  describe('GET /api/bookings/me & POST /api/bookings/:id/cancel', () => {
    it('allows only the booking owner to cancel before event starts, restores seats, and blocks double cancel', async () => {
      const event = await createSampleEvent({ seatsAvailable: 10 });

      const bookingRes = await request(appInstance.app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 4 })
        .expect(201);
      const bookingId = bookingRes.body.booking.id;

      // Another user (or even admin) cannot cancel Alice's booking
      const bobCancel = await request(appInstance.app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${bobToken}`);
      expect(bobCancel.status).toBe(403);

      const adminCancel = await request(appInstance.app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminCancel.status).toBe(403);

      // Owner cancels successfully and seats are returned
      const aliceCancel = await request(appInstance.app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${aliceToken}`);
      expect(aliceCancel.status).toBe(200);
      expect(aliceCancel.body.booking.status).toBe('cancelled');
      expect(aliceCancel.body.seatsAvailable).toBe(10);

      // Cannot cancel twice
      const secondCancel = await request(appInstance.app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${aliceToken}`);
      expect(secondCancel.status).toBe(400);
      expect(secondCancel.body.error).toMatch(/already cancelled/i);
    });

    it('rejects cancelling a booking once the event has started', async () => {
      const soonEvent = await createSampleEvent({
        eventCode: 'SOON-1',
        dateTime: new Date(Date.now() + 60_000).toISOString(),
        seatsAvailable: 10
      });

      const bookRes = await request(appInstance.app)
        .post(`/api/events/${soonEvent.id}/book`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 2 })
        .expect(201);

      // Move event date into the past as admin to simulate event already started
      await request(appInstance.app)
        .put(`/api/events/${soonEvent.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ dateTime: pastDate(1) })
        .expect(200);

      const cancelRes = await request(appInstance.app)
        .post(`/api/bookings/${bookRes.body.booking.id}/cancel`)
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(cancelRes.status).toBe(400);
      expect(cancelRes.body.error).toMatch(/started|past/i);
    });

    it('returns 404 for nonexistent events/bookings and 400 for invalid IDs', async () => {
      const bookMissing = await request(appInstance.app)
        .post('/api/events/9999/book')
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 1 });
      expect(bookMissing.status).toBe(404);

      const addSeatsMissing = await request(appInstance.app)
        .post('/api/events/9999/add-seats')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 10 });
      expect(addSeatsMissing.status).toBe(404);

      const cancelMissing = await request(appInstance.app)
        .post('/api/bookings/9999/cancel')
        .set('Authorization', `Bearer ${aliceToken}`);
      expect(cancelMissing.status).toBe(404);

      const invalidId = await request(appInstance.app)
        .post('/api/events/abc/book')
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 1 });
      expect(invalidId.status).toBe(400);
    });
  });
});
