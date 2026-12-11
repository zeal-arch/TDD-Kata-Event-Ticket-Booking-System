import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp, AppInstance } from '../src/app.js';
import { createTempDbPath, TempDbHandle } from './helpers/testDb.js';

describe('Auth API (/api/auth)', () => {
  let dbHandle: TempDbHandle;
  let appInstance: AppInstance;

  beforeEach(() => {
    dbHandle = createTempDbPath('auth-test-');
    appInstance = createApp({
      dbPath: dbHandle.dbPath,
      jwtSecret: 'test-jwt-secret',
      adminInviteSecret: 'test-admin-secret',
      supabaseUrl: '',
      supabasePublishableKey: ''
    });
  });

  afterEach(() => {
    appInstance.close();
    dbHandle.cleanup();
  });

  describe('POST /api/auth/register', () => {
    it('registers a standard user, returns JWT token, and hides passwordHash', async () => {
      const res = await request(appInstance.app)
        .post('/api/auth/register')
        .send({
          name: 'Alice Johnson',
          email: 'Alice@Example.com',
          password: 'Password123!'
        });

      expect(res.status).toBe(201);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user).toMatchObject({
        id: expect.any(Number),
        name: 'Alice Johnson',
        email: 'alice@example.com',
        role: 'user'
      });
      expect(res.body.user.password).toBeUndefined();
      expect(res.body.user.passwordHash).toBeUndefined();
    });

    it('persists user to the SQLite file across app restarts', async () => {
      await request(appInstance.app)
        .post('/api/auth/register')
        .send({
          name: 'Bob Smith',
          email: 'bob@example.com',
          password: 'Password123!'
        })
        .expect(201);

      appInstance.close();

      const restarted = createApp({
        dbPath: dbHandle.dbPath,
        jwtSecret: 'test-jwt-secret',
        adminInviteSecret: 'test-admin-secret'
      });

      const loginRes = await request(restarted.app)
        .post('/api/auth/login')
        .send({
          email: 'bob@example.com',
          password: 'Password123!'
        });

      restarted.close();

      expect(loginRes.status).toBe(200);
      expect(loginRes.body.user.email).toBe('bob@example.com');
    });

    it('rejects duplicate emails case-insensitively with 409', async () => {
      await request(appInstance.app)
        .post('/api/auth/register')
        .send({
          name: 'Alice',
          email: 'alice@example.com',
          password: 'Password123!'
        })
        .expect(201);

      const res = await request(appInstance.app)
        .post('/api/auth/register')
        .send({
          name: 'Alice Duplicate',
          email: 'ALICE@example.com',
          password: 'Password123!'
        });

      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/already exists/i);
    });

    it('rejects invalid input (missing name, bad email, short password) with 400', async () => {
      const badEmail = await request(appInstance.app)
        .post('/api/auth/register')
        .send({ name: 'Test', email: 'not-an-email', password: 'Password123!' });
      expect(badEmail.status).toBe(400);

      const shortPass = await request(appInstance.app)
        .post('/api/auth/register')
        .send({ name: 'Test', email: 't@example.com', password: '123' });
      expect(shortPass.status).toBe(400);

      const missingName = await request(appInstance.app)
        .post('/api/auth/register')
        .send({ name: '   ', email: 't@example.com', password: 'Password123!' });
      expect(missingName.status).toBe(400);
    });

    it('rejects admin registration without a valid adminInviteSecret and allows it with one', async () => {
      const forbidden = await request(appInstance.app)
        .post('/api/auth/register')
        .send({
          name: 'Fake Admin',
          email: 'fake@example.com',
          password: 'Password123!',
          role: 'admin'
        });
      expect(forbidden.status).toBe(403);

      const allowed = await request(appInstance.app)
        .post('/api/auth/register')
        .send({
          name: 'Real Admin',
          email: 'admin@example.com',
          password: 'Password123!',
          role: 'admin',
          adminSecret: 'test-admin-secret'
        });
      expect(allowed.status).toBe(201);
      expect(allowed.body.user.role).toBe('admin');
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await request(appInstance.app)
        .post('/api/auth/register')
        .send({
          name: 'Jane Doe',
          email: 'jane@example.com',
          password: 'Password123!'
        })
        .expect(201);
    });

    it('logs in with valid credentials and returns JWT token', async () => {
      const res = await request(appInstance.app)
        .post('/api/auth/login')
        .send({
          email: 'JANE@example.com',
          password: 'Password123!'
        });

      expect(res.status).toBe(200);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user).toMatchObject({
        name: 'Jane Doe',
        email: 'jane@example.com',
        role: 'user'
      });
    });

    it('rejects wrong password or nonexistent user with 401', async () => {
      const wrongPass = await request(appInstance.app)
        .post('/api/auth/login')
        .send({ email: 'jane@example.com', password: 'WrongPassword' });
      expect(wrongPass.status).toBe(401);

      const unknownUser = await request(appInstance.app)
        .post('/api/auth/login')
        .send({ email: 'nobody@example.com', password: 'Password123!' });
      expect(unknownUser.status).toBe(401);
    });

    it('rejects missing email or password with 400', async () => {
      const res = await request(appInstance.app)
        .post('/api/auth/login')
        .send({ email: 'jane@example.com' });
      expect(res.status).toBe(400);
    });
  });

  describe('JWT Middleware', () => {
    it('rejects missing or invalid Bearer tokens on protected routes with 401', async () => {
      const missing = await request(appInstance.app).get('/api/events');
      expect(missing.status).toBe(401);

      const badToken = await request(appInstance.app)
        .get('/api/events')
        .set('Authorization', 'Bearer not-a-valid-jwt');
      expect(badToken.status).toBe(401);
    });
  });

  describe('GET /api/health', () => {
    it('reports service health and supabase configuration status', async () => {
      const unconfigured = await request(appInstance.app).get('/api/health');
      expect(unconfigured.status).toBe(200);
      expect(unconfigured.body).toEqual({
        status: 'ok',
        database: 'sqlite',
        supabaseConfigured: false
      });

      const withSupabase = createApp({
        dbPath: dbHandle.dbPath,
        jwtSecret: 'test-jwt-secret',
        supabaseUrl: 'https://example.supabase.co',
        supabasePublishableKey: 'sb_publishable_example'
      });
      const configuredRes = await request(withSupabase.app).get('/api/health');
      withSupabase.close();

      expect(configuredRes.status).toBe(200);
      expect(configuredRes.body).toEqual({
        status: 'ok',
        database: 'sqlite',
        supabaseConfigured: true
      });
    });
  });
});
