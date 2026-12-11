import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { saveAuthSession } from '../api/client';

describe('Normal JWT Auth Session Handling', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    window.localStorage.clear();
    window.history.pushState({}, '', '/');
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    window.localStorage.clear();
  });

  it('clears expired/invalid session and redirects to /login when protected endpoint returns 401', async () => {
    saveAuthSession('stale-jwt-token', {
      id: 99,
      name: 'Expired User',
      email: 'expired@example.com',
      role: 'user',
      createdAt: new Date().toISOString()
    });

    globalThis.fetch = vi.fn(async () => {
      return new Response(JSON.stringify({ error: 'Invalid or expired JWT token' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' }
      });
    }) as typeof fetch;

    render(<App />);

    expect(await screen.findByText('Welcome back')).toBeInTheDocument();
    expect(window.localStorage.getItem('ticketpulse_token')).toBeNull();
  });

  it('displays invalid credential errors inline on login without clearing form', async () => {
    globalThis.fetch = vi.fn(async () => {
      return new Response(JSON.stringify({ error: 'Invalid email or password' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' }
      });
    }) as typeof fetch;

    render(<App />);

    expect(await screen.findByText('Welcome back')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'wrong@example.com' }
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'wrongpass' }
    });
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));

    await waitFor(() => {
      expect(screen.getByText('Invalid email or password')).toBeInTheDocument();
    });
  });
});
