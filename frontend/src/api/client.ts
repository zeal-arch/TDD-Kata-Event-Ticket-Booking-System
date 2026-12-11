import { BookingItem, EventItem, SearchFilters, User } from '../types';

const API_BASE = import.meta.env.VITE_API_URL ?? '/api';
const TOKEN_KEY = 'ticketpulse_token';
const USER_KEY = 'ticketpulse_user';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function getStoredUser(): User | null {
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

export function saveAuthSession(token: string, user: User): void {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearAuthSession(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined)
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers
  });

  const data = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    if (response.status === 401 && token && !path.startsWith('/auth/')) {
      clearAuthSession();
      unauthorizedHandler?.();
    }
    throw new Error(data.error ?? `Request failed (${response.status})`);
  }
  return data;
}

export const authApi = {
  register: (payload: {
    name: string;
    email: string;
    password: string;
    role?: 'user' | 'admin';
    adminSecret?: string;
  }) =>
    request<{ token: string; user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  login: (payload: { email: string; password: string }) =>
    request<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload)
    })
};

export const eventsApi = {
  list: (includePast = false) =>
    request<{ events: EventItem[] }>(`/events${includePast ? '?includePast=true' : ''}`),

  search: (filters: SearchFilters) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value && value.trim()) {
        params.set(key, value.trim());
      }
    });
    const qs = params.toString();
    return request<{ events: EventItem[] }>(qs ? `/events/search?${qs}` : '/events');
  },

  create: (payload: {
    eventCode: string;
    name: string;
    venue: string;
    category: string;
    dateTime: string;
    ticketPrice: number;
    seatsAvailable: number;
  }) =>
    request<{ event: EventItem }>('/events', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  update: (
    id: number,
    payload: Partial<{
      eventCode: string;
      name: string;
      venue: string;
      category: string;
      dateTime: string;
      ticketPrice: number;
      seatsAvailable: number;
    }>
  ) =>
    request<{ event: EventItem }>(`/events/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    }),

  remove: (id: number) =>
    request<{ message: string }>(`/events/${id}`, {
      method: 'DELETE'
    }),

  book: (id: number, tickets: number) =>
    request<{ booking: BookingItem; seatsAvailable: number }>(`/events/${id}/book`, {
      method: 'POST',
      body: JSON.stringify({ tickets })
    }),

  addSeats: (id: number, seats: number) =>
    request<{ event: EventItem }>(`/events/${id}/add-seats`, {
      method: 'POST',
      body: JSON.stringify({ seats })
    })
};

export const bookingsApi = {
  myBookings: () => request<{ bookings: BookingItem[] }>('/bookings/me'),

  cancel: (bookingId: number) =>
    request<{ booking: BookingItem; seatsAvailable: number }>(`/bookings/${bookingId}/cancel`, {
      method: 'POST'
    })
};
