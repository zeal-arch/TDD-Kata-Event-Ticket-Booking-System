import bcrypt from 'bcryptjs';
import path from 'node:path';
import { createApp } from './app.js';
import { UserRepository } from './repositories/UserRepository.js';

const PORT = Number(process.env.PORT ?? 4000);
const DB_PATH = process.env.DB_PATH ?? path.resolve(process.cwd(), 'data', 'event_booking.db');
const JWT_SECRET = process.env.JWT_SECRET ?? 'dev-event-ticket-booking-secret-change-in-prod';
const ADMIN_INVITE_SECRET = process.env.ADMIN_INVITE_SECRET ?? 'admin-invite-2026';

async function start(): Promise<void> {
  const { app, db } = createApp({
    dbPath: DB_PATH,
    jwtSecret: JWT_SECRET,
    adminInviteSecret: ADMIN_INVITE_SECRET
  });

  // Seed default admin account idempotently for local setup and evaluation
  const userRepo = new UserRepository(db);
  const defaultAdminEmail = process.env.DEFAULT_ADMIN_EMAIL ?? 'admin@eventhub.local';
  const defaultAdminPassword = process.env.DEFAULT_ADMIN_PASSWORD ?? 'Admin@123';
  if (!userRepo.findByEmail(defaultAdminEmail)) {
    const passwordHash = await bcrypt.hash(defaultAdminPassword, 10);
    userRepo.create({
      name: 'System Admin',
      email: defaultAdminEmail,
      passwordHash,
      role: 'admin'
    });
  }

  app.listen(PORT, () => {
    console.log(`Event Ticket Booking API running on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
