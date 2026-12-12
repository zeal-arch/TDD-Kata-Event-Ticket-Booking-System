# TicketPulse — Event Ticket Booking System

A full-stack **Event Ticket Booking System** built using strict **Test-Driven Development (TDD)**, **SOLID** layered architecture, **Node.js + TypeScript + Express + SQLite**, and **React + Tailwind CSS**.

---

## Features

### Backend REST API (`/api`)
- **Authentication & Authorization (`JWT` + `bcryptjs`)**
  - `POST /api/auth/register` — Register a user (optional `role: "admin"` protected by `ADMIN_INVITE_SECRET`)
  - `POST /api/auth/login` — Authenticate and receive a JWT
- **Protected Events API**
  - `POST /api/events` — Create a new event (**Admin only**, enforces unique `eventCode`)
  - `GET /api/events` — List all upcoming events sorted chronologically
  - `GET /api/events/search` — Filter upcoming events by `name`, `venue`, `category`, `dateFrom`, `dateTo`, `minPrice`, and `maxPrice`
  - `PUT /api/events/:id` — Update event details (**Admin only**, enforces unique `eventCode`)
  - `DELETE /api/events/:id` — Delete an event (**Admin only**)
- **Protected Bookings & Inventory API (Transactional SQLite)**
  - `POST /api/events/:id/book` — Book `{ tickets }` atomically; validates whole number `>= 1` and `<= seatsAvailable`, disallows past events, snapshots `totalPrice = ticketPrice * tickets` at booking time, and decrements `seatsAvailable`
  - `POST /api/events/:id/add-seats` — Add `{ seats }` to an event (**Admin only**)
  - `GET /api/bookings/me` — Retrieve the logged-in user's bookings with associated event details
  - `POST /api/bookings/:id/cancel` — Cancel a booking (booking owner only, only before event starts), mark as `cancelled`, restore `seatsAvailable`, and block double cancellation

### Frontend SPA (React + TypeScript + Tailwind CSS)
- User registration and login pages (with demo admin quick-fill on login)
- Upcoming Events dashboard with multi-field search and filter controls
- Interactive booking modal with live total price preview; `Book` button automatically disabled for sold-out or already-started events
- `My Bookings` page displaying booking history, status badges, and conditional `Cancel` action
- `Admin Console` to create, edit, delete events, and add seat inventory

---

## Architecture & Tech Stack

- **Backend:** Node.js, TypeScript, Express 5, supporting both **PostgreSQL / Supabase** (`pg` with `BEGIN`/`COMMIT`/`ROLLBACK` and `FOR UPDATE` row locking when `DATABASE_URL` is configured) and file-backed **SQLite** (`node:sqlite` with `WAL` mode, foreign keys, `CHECK` constraints, and `IMMEDIATE` transactions)
- **Testing:** Vitest + Supertest + `@vitest/coverage-v8` + React Testing Library (using temporary file-backed SQLite databases on disk rather than `:memory:`, mocked `pg.Pool` unit/integration tests, full-app React UI E2E, and live full-stack server E2E)
- **Frontend:** React 19, TypeScript, Vite, React Router DOM, Tailwind CSS v4 (BookMyShow-inspired responsive UI)

```text
├── backend/
│   ├── src/
│   │   ├── app.ts              # Express app factory & dependency wiring
│   │   ├── server.ts           # Entry point & idempotent default admin seed
│   │   ├── db/                 # SQLite schema & transaction helper
│   │   ├── errors/             # Typed HTTP error hierarchy
│   │   ├── middleware/         # JWT auth, admin guard, error handler
│   │   ├── repositories/       # DatabaseStore adapters (SqliteStore & PostgresStore)
│   │   ├── services/           # Business rules & validation
│   │   ├── controllers/        # HTTP request/response handlers
│   │   ├── routes/             # Express routers
│   │   └── utils/              # Shared parameter & numeric validators
│   ├── supabase/               # PostgreSQL schema SQL (users, events, bookings, RLS)
│   └── tests/                  # Integration, unit, and live full-stack E2E test suites
├── docs/
│   └── screenshots/            # Application UI screenshots
└── frontend/
    └── src/
        ├── api/                # Typed Fetch client
        ├── context/            # AuthContext (JWT session)
        ├── components/         # Navbar, EventCard, BookingModal, AdminEventModal
        └── pages/              # Login, Register, Events, MyBookings, AdminEvents
```

---

## Local Setup & Run Instructions

### Prerequisites
- Node.js **v22+** (tested on `v26.13.1`, which provides built-in `node:sqlite`)
- `npm`

### 1. Start the Backend API
```bash
cd backend
npm install
npm run dev
```
The API server starts on `http://localhost:4000` using a persistent SQLite database at `backend/data/event_booking.db`.

A default Admin account is seeded automatically on startup:
- **Email:** `admin@dummy.com`
- **Password:** `admin@dummy.com`
- **Admin Invite Secret (for registering extra admins):** `admin-invite-2026`

Optional environment variables (see `backend/.env.example`):
- `PORT` (default: `4000`)
- `DATABASE_URL` (optional; set to your Supabase PostgreSQL connection string to run against Postgres instead of SQLite)
- `DB_PATH` (default: `./data/event_booking.db`, used when `DATABASE_URL` is unset)
- `JWT_SECRET` (default: dev secret)
- `ADMIN_INVITE_SECRET` (default: `admin-invite-2026`)
- `SUPABASE_URL` & `SUPABASE_PUBLISHABLE_KEY` (optional; reported on `GET /api/health`)

### 2. Start the Frontend Application
In a separate terminal:
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser. Vite proxies `/api/*` requests directly to `http://localhost:4000`.

### 3. Build for Production
```bash
# Backend
cd backend && npm run build

# Frontend
cd frontend && npm run build
```

---

## Test Report

Run both backend and frontend test suites:
```bash
# Backend tests + V8 coverage
cd backend && npm run test:coverage

# Frontend component tests
cd frontend && npm test
```

Latest observed results (**39 tests passed across 11 test files**):
- **Backend (`vitest run --coverage`):**
  - **Test Files:** `5 passed (5)` (`tests/auth.test.ts`, `tests/events.test.ts`, `tests/bookings.test.ts`, `tests/postgresStore.test.ts`, `tests/e2e.fullstack.test.ts`)
  - **Tests:** `28 passed (28)` (including Supabase PostgreSQL adapter tests and live Vite proxy → Express → SQLite restart persistence E2E)
  - **V8 Coverage (`src/**/*.ts` excluding `src/server.ts` & `src/repositories/types.ts`):**
    - **Statements:** `94.14%`
    - **Branches:** `83.27%`
    - **Functions:** `98.31%`
    - **Lines:** `94.14%`
- **Frontend (`vitest run`):**
  - **Test Files:** `6 passed (6)` (`src/tests/EventCard.test.tsx`, `src/tests/BookingModal.test.tsx`, `src/tests/MyBookingsPage.test.tsx`, `src/tests/supabase.test.ts`, `src/tests/authSession.test.tsx`, `src/tests/App.e2e.test.tsx`)
  - **Tests:** `11 passed (11)` (including JWT session expiry redirect & full-app UI end-to-end journey)

---

## Screenshots

### Upcoming Events Dashboard
![Upcoming Events Dashboard](docs/screenshots/events-dashboard.png)

### Ticket Booking Modal
![Booking Modal](docs/screenshots/booking-modal.png)

### My Bookings
![My Bookings Page](docs/screenshots/my-bookings.png)

### Admin Event Console
![Admin Console](docs/screenshots/admin-console.png)

### Login & Responsive Mobile View
| Login | Mobile Events View |
| :---: | :---: |
| ![Login Page](docs/screenshots/login-page.png) | ![Mobile Events View](docs/screenshots/mobile-events.png) |
