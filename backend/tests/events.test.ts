import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { AppInstance, createApp } from '../src/app.js';
import { createTempDbPath, TempDbHandle } from './helpers/testDb.js';

describe('Events API (/api/events)', () => {
  let dbHandle: TempDbHandle;
  let appInstance: AppInstance;
  let adminToken: string;
  let userToken: string;

  const futureDate = (daysFromNow: number): string => {
    return new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString();
  };

  const pastDate = (daysAgo: number): string => {
    return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
  };

  beforeEach(async () => {
    dbHandle = createTempDbPath('events-test-');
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

    const userRes = await request(appInstance.app).post('/api/auth/register').send({
      name: 'Regular User',
      email: 'user@example.com',
      password: 'Password123!'
    });
    userToken = userRes.body.token;
  });

  afterEach(() => {
    appInstance.close();
    dbHandle.cleanup();
  });

  it('requires authentication on all /api/events endpoints', async () => {
    const getRes = await request(appInstance.app).get('/api/events');
    expect(getRes.status).toBe(401);

    const searchRes = await request(appInstance.app).get('/api/events/search?name=Jazz');
    expect(searchRes.status).toBe(401);

    const postRes = await request(appInstance.app).post('/api/events').send({});
    expect(postRes.status).toBe(401);
  });

  describe('POST /api/events', () => {
    it('allows admin to create an event and rejects regular user with 403', async () => {
      const payload = {
        eventCode: 'EVT-101',
        name: 'Summer Jazz Night',
        venue: 'Blue Note Hall',
        category: 'concert',
        dateTime: futureDate(10),
        ticketPrice: 49.5,
        seatsAvailable: 120
      };

      const forbiddenRes = await request(appInstance.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send(payload);
      expect(forbiddenRes.status).toBe(403);

      const createdRes = await request(appInstance.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload);

      expect(createdRes.status).toBe(201);
      expect(createdRes.body.event).toMatchObject({
        id: expect.any(Number),
        eventCode: 'EVT-101',
        name: 'Summer Jazz Night',
        venue: 'Blue Note Hall',
        category: 'concert',
        ticketPrice: 49.5,
        seatsAvailable: 120
      });
    });

    it('rejects duplicate eventCode with 409', async () => {
      const payload = {
        eventCode: 'CONF-2026',
        name: 'Tech Conf',
        venue: 'Convention Center',
        category: 'conference',
        dateTime: futureDate(5),
        ticketPrice: 150,
        seatsAvailable: 300
      };

      await request(appInstance.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload)
        .expect(201);

      const dupRes = await request(appInstance.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...payload, name: 'Another Tech Conf' });

      expect(dupRes.status).toBe(409);
      expect(dupRes.body.error).toMatch(/event code/i);
    });

    it('rejects invalid event data (negative price, non-integer seats, invalid date)', async () => {
      const badPrice = await request(appInstance.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'BAD-1',
          name: 'Test',
          venue: 'Hall',
          category: 'concert',
          dateTime: futureDate(3),
          ticketPrice: -10,
          seatsAvailable: 50
        });
      expect(badPrice.status).toBe(400);

      const badSeats = await request(appInstance.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'BAD-2',
          name: 'Test',
          venue: 'Hall',
          category: 'concert',
          dateTime: futureDate(3),
          ticketPrice: 10,
          seatsAvailable: 12.5
        });
      expect(badSeats.status).toBe(400);

      const badDate = await request(appInstance.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'BAD-3',
          name: 'Test',
          venue: 'Hall',
          category: 'concert',
          dateTime: 'not-a-date',
          ticketPrice: 10,
          seatsAvailable: 20
        });
      expect(badDate.status).toBe(400);
    });
  });

  describe('GET /api/events & GET /api/events/search', () => {
    beforeEach(async () => {
      const events = [
        {
          eventCode: 'PAST-1',
          name: 'Old Classic Play',
          venue: 'Royal Theatre',
          category: 'theatre',
          dateTime: pastDate(2),
          ticketPrice: 30,
          seatsAvailable: 50
        },
        {
          eventCode: 'CON-1',
          name: 'Indie Rock Live',
          venue: 'City Arena',
          category: 'concert',
          dateTime: futureDate(5),
          ticketPrice: 60,
          seatsAvailable: 200
        },
        {
          eventCode: 'CONF-1',
          name: 'Cloud Summit',
          venue: 'Expo Center',
          category: 'conference',
          dateTime: futureDate(15),
          ticketPrice: 250,
          seatsAvailable: 400
        },
        {
          eventCode: 'SPT-1',
          name: 'City Derby Match',
          venue: 'National Stadium',
          category: 'sports',
          dateTime: futureDate(30),
          ticketPrice: 90,
          seatsAvailable: 500
        }
      ];

      for (const evt of events) {
        await request(appInstance.app)
          .post('/api/events')
          .set('Authorization', `Bearer ${adminToken}`)
          .send(evt)
          .expect(201);
      }
    });

    it('lists only upcoming events sorted by dateTime ascending', async () => {
      const res = await request(appInstance.app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.events).toHaveLength(3);
      expect(res.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'CON-1',
        'CONF-1',
        'SPT-1'
      ]);
    });

    it('searches upcoming events by name, venue, category, date range, and price range', async () => {
      const byName = await request(appInstance.app)
        .get('/api/events/search?name=rock')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byName.status).toBe(200);
      expect(byName.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual(['CON-1']);

      const byVenue = await request(appInstance.app)
        .get('/api/events/search?venue=Stadium')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byVenue.status).toBe(200);
      expect(byVenue.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual(['SPT-1']);

      const byCategory = await request(appInstance.app)
        .get('/api/events/search?category=conference')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byCategory.status).toBe(200);
      expect(byCategory.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual(['CONF-1']);

      const byPrice = await request(appInstance.app)
        .get('/api/events/search?minPrice=50&maxPrice=100')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byPrice.status).toBe(200);
      expect(byPrice.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'CON-1',
        'SPT-1'
      ]);

      const byDate = await request(appInstance.app)
        .get(
          `/api/events/search?dateFrom=${encodeURIComponent(futureDate(10))}&dateTo=${encodeURIComponent(futureDate(20))}`
        )
        .set('Authorization', `Bearer ${userToken}`);
      expect(byDate.status).toBe(200);
      expect(byDate.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual(['CONF-1']);
    });
  });

  describe('PUT /api/events/:id & DELETE /api/events/:id', () => {
    let event1Id: number;
    let event2Id: number;

    beforeEach(async () => {
      const res1 = await request(appInstance.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'CODE-1',
          name: 'Event One',
          venue: 'Venue A',
          category: 'concert',
          dateTime: futureDate(7),
          ticketPrice: 40,
          seatsAvailable: 100
        });
      event1Id = res1.body.event.id;

      const res2 = await request(appInstance.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'CODE-2',
          name: 'Event Two',
          venue: 'Venue B',
          category: 'theatre',
          dateTime: futureDate(8),
          ticketPrice: 55,
          seatsAvailable: 80
        });
      event2Id = res2.body.event.id;
    });

    it('updates event details for admin and enforces unique eventCode', async () => {
      const forbidden = await request(appInstance.app)
        .put(`/api/events/${event1Id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Hacked' });
      expect(forbidden.status).toBe(403);

      // Keeping its own eventCode succeeds
      const updated = await request(appInstance.app)
        .put(`/api/events/${event1Id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'CODE-1', name: 'Event One Updated', ticketPrice: 45 });
      expect(updated.status).toBe(200);
      expect(updated.body.event.name).toBe('Event One Updated');
      expect(updated.body.event.ticketPrice).toBe(45);

      // Changing to another event's eventCode fails with 409
      const duplicate = await request(appInstance.app)
        .put(`/api/events/${event1Id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'CODE-2' });
      expect(duplicate.status).toBe(409);
      expect(duplicate.body.error).toMatch(/event code/i);
    });

    it('deletes an event for admin and returns 404 for unknown event', async () => {
      const forbidden = await request(appInstance.app)
        .delete(`/api/events/${event2Id}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(forbidden.status).toBe(403);

      const deleted = await request(appInstance.app)
        .delete(`/api/events/${event2Id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(deleted.status).toBe(200);

      const notFound = await request(appInstance.app)
        .delete(`/api/events/${event2Id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(notFound.status).toBe(404);
    });
  });
});
