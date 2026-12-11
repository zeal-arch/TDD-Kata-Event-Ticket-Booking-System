import { ChildProcess, spawn } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTempDbPath, TempDbHandle } from './helpers/testDb.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_ROOT = path.resolve(__dirname, '..');
const FRONTEND_ROOT = path.resolve(__dirname, '../../frontend');

function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') {
        server.close();
        reject(new Error('Could not allocate free port'));
        return;
      }
      const { port } = addr;
      server.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

function waitForOutput(proc: ChildProcess, needle: string, timeoutMs = 15000): Promise<void> {
  return new Promise((resolve, reject) => {
    let buffer = '';
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for "${needle}". Logs:\n${buffer}`));
    }, timeoutMs);

    const onData = (chunk: Buffer) => {
      buffer += chunk.toString();
      if (buffer.includes(needle)) {
        clearTimeout(timer);
        proc.stdout?.off('data', onData);
        proc.stderr?.off('data', onData);
        resolve();
      }
    };

    proc.stdout?.on('data', onData);
    proc.stderr?.on('data', onData);
    proc.once('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Process exited early with code ${code}. Logs:\n${buffer}`));
    });
  });
}

function stopProcess(proc: ChildProcess): Promise<void> {
  return new Promise((resolve) => {
    if (proc.exitCode !== null || proc.killed) {
      resolve();
      return;
    }
    proc.once('exit', () => resolve());
    proc.kill('SIGTERM');
    setTimeout(() => {
      if (proc.exitCode === null) proc.kill('SIGKILL');
      resolve();
    }, 3000);
  });
}

async function apiRequest<T>(
  baseUrl: string,
  route: string,
  options: { method?: string; token?: string; body?: unknown } = {}
): Promise<{ status: number; data: T }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  const res = await fetch(`${baseUrl}${route}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined
  });
  const data = (await res.json()) as T;
  return { status: res.status, data };
}

describe('Full-Stack Live E2E (Frontend Vite Proxy -> Backend Express -> SQLite File)', () => {
  let dbHandle: TempDbHandle;
  let backendProc: ChildProcess;
  let frontendProc: ChildProcess;
  let backendPort: number;
  let frontendPort: number;
  let frontendBaseUrl: string;

  const startBackend = async (port: number, dbPath: string): Promise<ChildProcess> => {
    const tsxBin = path.join(BACKEND_ROOT, 'node_modules', '.bin', 'tsx');
    const proc = spawn(tsxBin, [path.join(BACKEND_ROOT, 'src', 'server.ts')], {
      cwd: BACKEND_ROOT,
      env: {
        ...process.env,
        PORT: String(port),
        DB_PATH: dbPath,
        JWT_SECRET: 'e2e-jwt-secret',
        ADMIN_INVITE_SECRET: 'e2e-admin-secret'
      },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    await waitForOutput(proc, `http://localhost:${port}`);
    return proc;
  };

  beforeAll(async () => {
    dbHandle = createTempDbPath('e2e-fullstack-');
    backendPort = await getFreePort();
    frontendPort = await getFreePort();
    frontendBaseUrl = `http://127.0.0.1:${frontendPort}`;

    backendProc = await startBackend(backendPort, dbHandle.dbPath);

    const viteBin = path.join(FRONTEND_ROOT, 'node_modules', '.bin', 'vite');
    frontendProc = spawn(
      viteBin,
      ['--host', '127.0.0.1', '--port', String(frontendPort), '--strictPort'],
      {
        cwd: FRONTEND_ROOT,
        env: {
          ...process.env,
          VITE_API_PROXY_TARGET: `http://127.0.0.1:${backendPort}`
        },
        stdio: ['ignore', 'pipe', 'pipe']
      }
    );
    await waitForOutput(frontendProc, String(frontendPort));
  }, 30000);

  afterAll(async () => {
    if (frontendProc) await stopProcess(frontendProc);
    if (backendProc) await stopProcess(backendProc);
    dbHandle?.cleanup();
  });

  it('runs complete admin, search, booking, cancellation, authorization, and persistence workflow through live servers', async () => {
    // 1. Live Vite frontend serves SPA HTML
    const htmlRes = await fetch(`${frontendBaseUrl}/`);
    const html = await htmlRes.text();
    expect(htmlRes.status).toBe(200);
    expect(html).toContain('TicketPulse');
    expect(html).toContain('<div id="root"></div>');

    // 2. Proxy health check
    const health = await apiRequest<{ status: string; database: string }>(
      frontendBaseUrl,
      '/api/health'
    );
    expect(health.status).toBe(200);
    expect(health.data.status).toBe('ok');
    expect(health.data.database).toBe('sqlite');

    // 3. Seeded dummy admin login
    const adminLogin = await apiRequest<{ token: string; user: { role: string; email: string } }>(
      frontendBaseUrl,
      '/api/auth/login',
      {
        method: 'POST',
        body: { email: 'admin@dummy.com', password: 'admin@dummy.com' }
      }
    );
    expect(adminLogin.status).toBe(200);
    expect(adminLogin.data.user.role).toBe('admin');
    const adminToken = adminLogin.data.token;

    // 4. Register two standard users (Alice and Bob)
    const aliceReg = await apiRequest<{ token: string }>(frontendBaseUrl, '/api/auth/register', {
      method: 'POST',
      body: { name: 'Alice', email: 'alice-e2e@example.com', password: 'Password123!' }
    });
    expect(aliceReg.status).toBe(201);
    const aliceToken = aliceReg.data.token;

    const bobReg = await apiRequest<{ token: string }>(frontendBaseUrl, '/api/auth/register', {
      method: 'POST',
      body: { name: 'Bob', email: 'bob-e2e@example.com', password: 'Password123!' }
    });
    expect(bobReg.status).toBe(201);
    const bobToken = bobReg.data.token;

    // 5. Admin creates upcoming and past events; regular user blocked (403)
    const futureIso = (days: number) =>
      new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
    const pastIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

    const userCreateAttempt = await apiRequest<{ error: string }>(
      frontendBaseUrl,
      '/api/events',
      {
        method: 'POST',
        token: aliceToken,
        body: {
          eventCode: 'FORBID-1',
          name: 'Blocked',
          venue: 'Nowhere',
          category: 'concert',
          dateTime: futureIso(5),
          ticketPrice: 10,
          seatsAvailable: 10
        }
      }
    );
    expect(userCreateAttempt.status).toBe(403);

    const conCreate = await apiRequest<{ event: { id: number; seatsAvailable: number } }>(
      frontendBaseUrl,
      '/api/events',
      {
        method: 'POST',
        token: adminToken,
        body: {
          eventCode: 'E2E-CON',
          name: 'BookMyShow Live Concert',
          venue: 'Dome Arena',
          category: 'concert',
          dateTime: futureIso(7),
          ticketPrice: 80,
          seatsAvailable: 15
        }
      }
    );
    expect(conCreate.status).toBe(201);
    const concertId = conCreate.data.event.id;

    const confCreate = await apiRequest<{ event: { id: number } }>(
      frontendBaseUrl,
      '/api/events',
      {
        method: 'POST',
        token: adminToken,
        body: {
          eventCode: 'E2E-CONF',
          name: 'Dev Summit',
          venue: 'Tech Hub',
          category: 'conference',
          dateTime: futureIso(14),
          ticketPrice: 200,
          seatsAvailable: 50
        }
      }
    );
    expect(confCreate.status).toBe(201);
    const confId = confCreate.data.event.id;

    await apiRequest(frontendBaseUrl, '/api/events', {
      method: 'POST',
      token: adminToken,
      body: {
        eventCode: 'E2E-PAST',
        name: 'Expired Show',
        venue: 'Old Hall',
        category: 'theatre',
        dateTime: pastIso,
        ticketPrice: 30,
        seatsAvailable: 20
      }
    });

    // Duplicate event code rejected (409)
    const dupEvent = await apiRequest<{ error: string }>(frontendBaseUrl, '/api/events', {
      method: 'POST',
      token: adminToken,
      body: {
        eventCode: 'E2E-CON',
        name: 'Duplicate',
        venue: 'Elsewhere',
        category: 'concert',
        dateTime: futureIso(9),
        ticketPrice: 50,
        seatsAvailable: 10
      }
    });
    expect(dupEvent.status).toBe(409);

    // 6. Admin adds 5 seats to concert (15 -> 20)
    const addSeats = await apiRequest<{ event: { seatsAvailable: number } }>(
      frontendBaseUrl,
      `/api/events/${concertId}/add-seats`,
      {
        method: 'POST',
        token: adminToken,
        body: { seats: 5 }
      }
    );
    expect(addSeats.status).toBe(200);
    expect(addSeats.data.event.seatsAvailable).toBe(20);

    // 7. Alice lists upcoming events (past excluded) and searches
    const upcoming = await apiRequest<{ events: Array<{ eventCode: string }> }>(
      frontendBaseUrl,
      '/api/events',
      { token: aliceToken }
    );
    expect(upcoming.status).toBe(200);
    expect(upcoming.data.events.map((e) => e.eventCode)).toEqual(['E2E-CON', 'E2E-CONF']);

    const search = await apiRequest<{ events: Array<{ eventCode: string }> }>(
      frontendBaseUrl,
      '/api/events/search?category=concert&minPrice=50&maxPrice=100',
      { token: aliceToken }
    );
    expect(search.status).toBe(200);
    expect(search.data.events.map((e) => e.eventCode)).toEqual(['E2E-CON']);

    // 8. Alice books 4 tickets at $80 ($320 total), seats drop 20 -> 16
    const book = await apiRequest<{
      booking: { id: number; totalPrice: number; status: string };
      seatsAvailable: number;
    }>(frontendBaseUrl, `/api/events/${concertId}/book`, {
      method: 'POST',
      token: aliceToken,
      body: { tickets: 4 }
    });
    expect(book.status).toBe(201);
    expect(book.data.booking.totalPrice).toBe(320);
    expect(book.data.booking.status).toBe('confirmed');
    expect(book.data.seatsAvailable).toBe(16);
    const bookingId = book.data.booking.id;

    // 9. Admin changes ticket price to $120; Alice's booking keeps $320
    const priceUpdate = await apiRequest(frontendBaseUrl, `/api/events/${concertId}`, {
      method: 'PUT',
      token: adminToken,
      body: { ticketPrice: 120 }
    });
    expect(priceUpdate.status).toBe(200);

    // 10. Bob cannot cancel Alice's booking (403); Alice cancels -> seats return to 20
    const bobCancel = await apiRequest(
      frontendBaseUrl,
      `/api/bookings/${bookingId}/cancel`,
      { method: 'POST', token: bobToken }
    );
    expect(bobCancel.status).toBe(403);

    const aliceCancel = await apiRequest<{
      booking: { status: string };
      seatsAvailable: number;
    }>(frontendBaseUrl, `/api/bookings/${bookingId}/cancel`, {
      method: 'POST',
      token: aliceToken
    });
    expect(aliceCancel.status).toBe(200);
    expect(aliceCancel.data.booking.status).toBe('cancelled');
    expect(aliceCancel.data.seatsAvailable).toBe(20);

    // Double cancel blocked (400)
    const doubleCancel = await apiRequest(
      frontendBaseUrl,
      `/api/bookings/${bookingId}/cancel`,
      { method: 'POST', token: aliceToken }
    );
    expect(doubleCancel.status).toBe(400);

    // Admin deletes conference event
    const delConf = await apiRequest(frontendBaseUrl, `/api/events/${confId}`, {
      method: 'DELETE',
      token: adminToken
    });
    expect(delConf.status).toBe(200);

    // 11. Restart backend server against same SQLite DB file to confirm persistence
    await stopProcess(backendProc);
    backendProc = await startBackend(backendPort, dbHandle.dbPath);

    const aliceLoginAfterRestart = await apiRequest<{ token: string }>(
      frontendBaseUrl,
      '/api/auth/login',
      {
        method: 'POST',
        body: { email: 'alice-e2e@example.com', password: 'Password123!' }
      }
    );
    expect(aliceLoginAfterRestart.status).toBe(200);

    const bookingsAfterRestart = await apiRequest<{
      bookings: Array<{ id: number; status: string; totalPrice: number }>;
    }>(frontendBaseUrl, '/api/bookings/me', {
      token: aliceLoginAfterRestart.data.token
    });
    expect(bookingsAfterRestart.status).toBe(200);
    expect(bookingsAfterRestart.data.bookings).toHaveLength(1);
    expect(bookingsAfterRestart.data.bookings[0]).toMatchObject({
      id: bookingId,
      status: 'cancelled',
      totalPrice: 320
    });
  }, 30000);
});
