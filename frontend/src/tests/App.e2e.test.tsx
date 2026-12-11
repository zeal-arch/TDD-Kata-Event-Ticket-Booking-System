import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';

interface MockUser {
  id: number;
  name: string;
  email: string;
  password: string;
  role: 'user' | 'admin';
  createdAt: string;
}

interface MockEvent {
  id: number;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
  createdAt: string;
  updatedAt: string;
}

interface MockBooking {
  id: number;
  userId: number;
  eventId: number;
  tickets: number;
  totalPrice: number;
  bookedAt: string;
  status: 'confirmed' | 'cancelled';
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

describe('Full-App Frontend E2E User & Admin Flow', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    window.localStorage.clear();
    window.history.pushState({}, '', '/');

    let nextUserId = 2;
    let nextEventId = 1;
    let nextBookingId = 1;

    const users: MockUser[] = [
      {
        id: 1,
        name: 'System Admin',
        email: 'admin@dummy.com',
        password: 'admin@dummy.com',
        role: 'admin',
        createdAt: new Date().toISOString()
      }
    ];
    const events: MockEvent[] = [];
    const bookings: MockBooking[] = [];

    const resolveAuthUser = (init?: RequestInit): MockUser | null => {
      const headers = (init?.headers ?? {}) as Record<string, string>;
      const auth = headers.Authorization ?? headers.authorization ?? '';
      if (!auth.startsWith('Bearer token-')) return null;
      const userId = Number(auth.replace('Bearer token-', ''));
      return users.find((u) => u.id === userId) ?? null;
    };

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const rawUrl = typeof input === 'string' ? input : input.toString();
      const parsed = new URL(rawUrl, 'http://localhost:5173');
      const path = parsed.pathname;
      const method = (init?.method ?? 'GET').toUpperCase();
      const body = init?.body ? JSON.parse(String(init.body)) : {};

      if (path === '/api/auth/login' && method === 'POST') {
        const user = users.find(
          (u) => u.email === String(body.email).toLowerCase() && u.password === body.password
        );
        if (!user) return jsonResponse({ error: 'Invalid email or password' }, 401);
        return jsonResponse({
          token: `token-${user.id}`,
          user: {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            createdAt: user.createdAt
          }
        });
      }

      if (path === '/api/auth/register' && method === 'POST') {
        const email = String(body.email).trim().toLowerCase();
        if (users.some((u) => u.email === email)) {
          return jsonResponse({ error: 'A user with this email already exists' }, 409);
        }
        const created: MockUser = {
          id: nextUserId++,
          name: String(body.name).trim(),
          email,
          password: String(body.password),
          role: 'user',
          createdAt: new Date().toISOString()
        };
        users.push(created);
        return jsonResponse(
          {
            token: `token-${created.id}`,
            user: {
              id: created.id,
              name: created.name,
              email: created.email,
              role: created.role,
              createdAt: created.createdAt
            }
          },
          201
        );
      }

      const authUser = resolveAuthUser(init);
      if (!authUser) {
        return jsonResponse({ error: 'Unauthorized' }, 401);
      }

      if (path === '/api/events' && method === 'GET') {
        const includePast = parsed.searchParams.get('includePast') === 'true';
        const filtered = includePast
          ? events
          : events.filter((e) => Date.parse(e.dateTime) > Date.now());
        return jsonResponse({ events: filtered });
      }

      if (path === '/api/events/search' && method === 'GET') {
        const nameQ = (parsed.searchParams.get('name') ?? '').toLowerCase();
        const catQ = (parsed.searchParams.get('category') ?? '').toLowerCase();
        const filtered = events.filter(
          (e) =>
            Date.parse(e.dateTime) > Date.now() &&
            (!nameQ || e.name.toLowerCase().includes(nameQ)) &&
            (!catQ || e.category.toLowerCase() === catQ)
        );
        return jsonResponse({ events: filtered });
      }

      if (path === '/api/events' && method === 'POST') {
        if (authUser.role !== 'admin') return jsonResponse({ error: 'Forbidden' }, 403);
        const now = new Date().toISOString();
        const created: MockEvent = {
          id: nextEventId++,
          eventCode: body.eventCode,
          name: body.name,
          venue: body.venue,
          category: body.category,
          dateTime: body.dateTime,
          ticketPrice: Number(body.ticketPrice),
          seatsAvailable: Number(body.seatsAvailable),
          createdAt: now,
          updatedAt: now
        };
        events.push(created);
        return jsonResponse({ event: created }, 201);
      }

      const eventMatch = path.match(/^\/api\/events\/(\d+)$/);
      if (eventMatch && method === 'PUT') {
        if (authUser.role !== 'admin') return jsonResponse({ error: 'Forbidden' }, 403);
        const evt = events.find((e) => e.id === Number(eventMatch[1]));
        if (!evt) return jsonResponse({ error: 'Event not found' }, 404);
        Object.assign(evt, body, { updatedAt: new Date().toISOString() });
        return jsonResponse({ event: evt });
      }

      const addSeatsMatch = path.match(/^\/api\/events\/(\d+)\/add-seats$/);
      if (addSeatsMatch && method === 'POST') {
        if (authUser.role !== 'admin') return jsonResponse({ error: 'Forbidden' }, 403);
        const evt = events.find((e) => e.id === Number(addSeatsMatch[1]));
        if (!evt) return jsonResponse({ error: 'Event not found' }, 404);
        evt.seatsAvailable += Number(body.seats);
        return jsonResponse({ event: evt });
      }

      const bookMatch = path.match(/^\/api\/events\/(\d+)\/book$/);
      if (bookMatch && method === 'POST') {
        const evt = events.find((e) => e.id === Number(bookMatch[1]));
        if (!evt) return jsonResponse({ error: 'Event not found' }, 404);
        const tickets = Number(body.tickets);
        evt.seatsAvailable -= tickets;
        const booking: MockBooking = {
          id: nextBookingId++,
          userId: authUser.id,
          eventId: evt.id,
          tickets,
          totalPrice: Number((evt.ticketPrice * tickets).toFixed(2)),
          bookedAt: new Date().toISOString(),
          status: 'confirmed'
        };
        bookings.push(booking);
        return jsonResponse({ booking, seatsAvailable: evt.seatsAvailable }, 201);
      }

      if (path === '/api/bookings/me' && method === 'GET') {
        const mine = bookings
          .filter((b) => b.userId === authUser.id)
          .map((b) => ({
            ...b,
            event: events.find((e) => e.id === b.eventId)!
          }));
        return jsonResponse({ bookings: mine });
      }

      const cancelMatch = path.match(/^\/api\/bookings\/(\d+)\/cancel$/);
      if (cancelMatch && method === 'POST') {
        const booking = bookings.find((b) => b.id === Number(cancelMatch[1]));
        if (!booking) return jsonResponse({ error: 'Booking not found' }, 404);
        if (booking.userId !== authUser.id) return jsonResponse({ error: 'Forbidden' }, 403);
        const evt = events.find((e) => e.id === booking.eventId)!;
        booking.status = 'cancelled';
        evt.seatsAvailable += booking.tickets;
        return jsonResponse({ booking, seatsAvailable: evt.seatsAvailable });
      }

      return jsonResponse({ error: `Unhandled route ${method} ${path}` }, 404);
    }) as typeof fetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    window.localStorage.clear();
  });

  it('completes admin event creation, seat addition, booking, cancellation, and member registration end-to-end', async () => {
    render(<App />);

    // 1. Unauthenticated root redirects to Login page; fill Demo Admin and log in
    expect(await screen.findByText('Welcome back')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Fill' }));
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByText('Upcoming Events')).toBeInTheDocument();

    // 2. Navigate to Admin Console and create a new event
    fireEvent.click(screen.getAllByRole('link', { name: 'Admin' })[0]);
    expect(await screen.findByText('Admin Event Console')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '+ Add Event' }));
    fireEvent.change(screen.getByPlaceholderText('EVT-2026'), {
      target: { value: 'JAZZ-2026' }
    });
    fireEvent.change(screen.getByPlaceholderText('Symphony Under the Stars'), {
      target: { value: 'Summer Jazz Night' }
    });
    fireEvent.change(screen.getByPlaceholderText('Grand Civic Auditorium'), {
      target: { value: 'Blue Note Hall' }
    });
    const numberInputs = screen.getAllByRole('spinbutton');
    fireEvent.change(numberInputs[0], { target: { value: '50' } });
    fireEvent.change(numberInputs[1], { target: { value: '20' } });

    fireEvent.click(screen.getByRole('button', { name: 'Create Event' }));

    expect(await screen.findAllByText('Summer Jazz Night')).not.toHaveLength(0);

    // 3. Add 5 seats in Admin Console (20 -> 25)
    const addSeatsInputs = screen.getAllByPlaceholderText('Seats');
    fireEvent.change(addSeatsInputs[0], { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: '+ Add' }));
    await waitFor(() => {
      expect(screen.getByText('25 seats')).toBeInTheDocument();
    });

    // 4. Navigate to Events, book 3 tickets ($150.00), verify seats decrement to 22
    fireEvent.click(screen.getAllByRole('link', { name: 'Events' })[0]);
    expect(await screen.findByText('25 available')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Book' }));
    const ticketInput = await screen.findByLabelText(/Number of Tickets/i);
    fireEvent.change(ticketInput, { target: { value: '3' } });
    expect(screen.getByText('$150.00')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Confirm Booking' }));
    expect(
      await screen.findByText(/Booked 3 ticket\(s\) for "Summer Jazz Night"\. Total: \$150\.00\./i)
    ).toBeInTheDocument();
    expect(screen.getByText('22 available')).toBeInTheDocument();

    // 5. Navigate to My Bookings, cancel booking, and verify seats return to 25
    fireEvent.click(screen.getAllByRole('link', { name: 'My Bookings' })[0]);
    expect(await screen.findByText('confirmed')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByText('cancelled')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('link', { name: 'Events' })[0]);
    expect(await screen.findByText('25 available')).toBeInTheDocument();

    // 6. Log out and register a regular member; Admin link must not appear
    fireEvent.click(screen.getAllByRole('button', { name: 'Log out' })[0]);
    expect(await screen.findByText('Welcome back')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: 'Create an account' }));
    expect(await screen.findByText('Create your account')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Full Name'), {
      target: { value: 'Alice Member' }
    });
    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'alice@example.com' }
    });
    fireEvent.change(screen.getByLabelText(/Password/i), {
      target: { value: 'Password123!' }
    });
    fireEvent.click(screen.getByRole('button', { name: 'Register' }));

    expect(await screen.findByText('Upcoming Events')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument();
    expect(within(document.body).getByText('Alice Member')).toBeInTheDocument();
  });
});
