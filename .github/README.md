# TicketPulse

Event ticket booking application built with Node.js, TypeScript, Express, SQLite/PostgreSQL, React, and Tailwind CSS.

![Upcoming Events Dashboard](../docs/screenshots/events-dashboard.png)

## Overview

TicketPulse lets registered users browse and search upcoming events, book tickets with live seat validation, and manage or cancel existing reservations. Admin accounts can create, edit, and delete events and add seats to existing inventory.

## Screenshots

| Booking Modal | My Bookings |
| :---: | :---: |
| ![Booking Modal](../docs/screenshots/booking-modal.png) | ![My Bookings](../docs/screenshots/my-bookings.png) |

| Admin Event Console | Mobile View |
| :---: | :---: |
| ![Admin Console](../docs/screenshots/admin-console.png) | ![Mobile Events View](../docs/screenshots/mobile-events.png) |

| Login |
| :---: |
| ![Login Page](../docs/screenshots/login-page.png) |

## Tech Stack

- Backend: Node.js, TypeScript, Express 5, `bcryptjs`, `jsonwebtoken`
- Database: SQLite (`node:sqlite` file-backed storage) by default, with optional PostgreSQL/Supabase (`pg`) support via `DATABASE_URL`
- Frontend: React 19, TypeScript, Vite, React Router, Tailwind CSS
- Testing: Vitest, Supertest, React Testing Library

## API Endpoints

| Method | Endpoint | Access | Notes |
| :--- | :--- | :--- | :--- |
| POST | `/api/auth/register` | Public | Register a new account and return a JWT |
| POST | `/api/auth/login` | Public | Authenticate user and return a JWT |
| GET | `/api/health` | Public | Service health and active database status |
| GET | `/api/events` | Authenticated | List upcoming events sorted by date |
| GET | `/api/events/search` | Authenticated | Filter by `name`, `venue`, `category`, `dateFrom`, `dateTo`, `minPrice`, `maxPrice` |
| POST | `/api/events` | Admin | Create an event with a unique `eventCode` |
| PUT | `/api/events/:id` | Admin | Update event details (enforces unique `eventCode`) |
| DELETE | `/api/events/:id` | Admin | Delete an event |
| POST | `/api/events/:id/book` | Authenticated | Book whole-number tickets atomically and store booking-time total price |
| POST | `/api/events/:id/add-seats` | Admin | Increase available seats for an event |
| GET | `/api/bookings/me` | Authenticated | List bookings for the current user |
| POST | `/api/bookings/:id/cancel` | Booking owner | Cancel before event start and return tickets to available seats |

## Running Locally

Requires Node.js 22+ and npm.

### 1. Clone the repository

```bash
git clone https://github.com/zeal-arch/TDD-Kata-Event-Ticket-Booking-System.git
cd TDD-Kata-Event-Ticket-Booking-System
```

### 2. Start the backend

```bash
cd backend
npm install
npm run dev
```

The API runs on `http://localhost:4000` and creates a SQLite database at `backend/data/event_booking.db`.

Seeded admin account created on startup:

- Email: `admin@dummy.com`
- Password: `admin@dummy.com`

Environment variables are documented in `backend/.env.example`:

- `PORT` (default `4000`)
- `DB_PATH` (default `./data/event_booking.db`)
- `DATABASE_URL` (optional PostgreSQL connection string; SQLite is used when omitted)
- `JWT_SECRET`
- `ADMIN_INVITE_SECRET` (default `admin-invite-2026`)
- `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (optional)

PostgreSQL DDL and RLS policies for Supabase live in `backend/supabase/schema.sql`.

### 3. Start the frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api` requests to `http://localhost:4000`.

### 4. Production builds

```bash
cd backend && npm run build
cd frontend && npm run build
```

## Tests

```bash
cd backend && npm run test:coverage
cd frontend && npm test
```

Latest test run summary (39 tests passing across 11 files):

| Suite | Files | Passed | Coverage |
| :--- | :--- | :--- | :--- |
| Backend (`tests/auth.test.ts`, `events.test.ts`, `bookings.test.ts`, `postgresStore.test.ts`, `e2e.fullstack.test.ts`) | 5 | 28 / 28 | 94.14% lines/stmts, 83.27% branches, 98.31% functions |
| Frontend (`EventCard`, `BookingModal`, `MyBookingsPage`, `supabase`, `authSession`, `App.e2e`) | 6 | 11 / 11 | n/a |
