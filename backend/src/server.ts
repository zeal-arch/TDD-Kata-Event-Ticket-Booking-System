import bcrypt from 'bcryptjs';
import path from 'node:path';
import { createApp } from './app.js';
import { UserRepository } from './repositories/UserRepository.js';

try {
  process.loadEnvFile(path.resolve(process.cwd(), '.env'));
} catch {
  // .env file is optional; environment variables may be injected directly
}

const PORT = Number(process.env.PORT ?? 4000);
const DB_PATH = process.env.DB_PATH ?? path.resolve(process.cwd(), 'data', 'event_booking.db');
const JWT_SECRET = process.env.JWT_SECRET ?? 'dev-event-ticket-booking-secret-change-in-prod';
const ADMIN_INVITE_SECRET = process.env.ADMIN_INVITE_SECRET ?? 'admin-invite-2026';

async function ensureAdmin(
  userRepo: UserRepository,
  name: string,
  email: string,
  password: string
): Promise<void> {
  if (!userRepo.findByEmail(email)) {
    const passwordHash = await bcrypt.hash(password, 10);
    userRepo.create({
      name,
      email,
      passwordHash,
      role: 'admin'
    });
  }
}

async function start(): Promise<void> {
  const { app, db, close } = createApp({
    dbPath: DB_PATH,
    jwtSecret: JWT_SECRET,
    adminInviteSecret: ADMIN_INVITE_SECRET
  });

  // Seed default admin accounts idempotently for local setup and evaluation
  const userRepo = new UserRepository(db);
  await ensureAdmin(
    userRepo,
    'System Admin',
    process.env.DEFAULT_ADMIN_EMAIL ?? 'admin@dummy.com',
    process.env.DEFAULT_ADMIN_PASSWORD ?? 'admin@dummy.com'
  );
  await ensureAdmin(userRepo, 'System Admin', 'admin@eventhub.local', 'Admin@123');

  const server = app.listen(PORT, () => {
    console.log(`Event Ticket Booking API running on http://localhost:${PORT}`);
  });

  const shutdown = () => {
    server.close(() => {
      close();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
