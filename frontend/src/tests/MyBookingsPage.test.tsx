import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MyBookingsPage } from '../pages/MyBookingsPage';
import { bookingsApi } from '../api/client';

vi.mock('../api/client', () => ({
  bookingsApi: {
    myBookings: vi.fn(),
    cancel: vi.fn()
  }
}));

describe('MyBookingsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows Cancel button only for confirmed upcoming bookings and cancels on click', async () => {
    const futureIso = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
    const pastIso = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();

    vi.mocked(bookingsApi.myBookings).mockResolvedValue({
      bookings: [
        {
          id: 11,
          userId: 1,
          eventId: 101,
          tickets: 2,
          totalPrice: 100,
          bookedAt: new Date().toISOString(),
          status: 'confirmed',
          event: {
            id: 101,
            eventCode: 'UP-1',
            name: 'Upcoming Concert',
            venue: 'Main Arena',
            category: 'concert',
            dateTime: futureIso,
            ticketPrice: 50,
            seatsAvailable: 48
          }
        },
        {
          id: 12,
          userId: 1,
          eventId: 102,
          tickets: 1,
          totalPrice: 40,
          bookedAt: new Date().toISOString(),
          status: 'cancelled',
          event: {
            id: 102,
            eventCode: 'CAN-1',
            name: 'Already Cancelled Show',
            venue: 'Side Stage',
            category: 'theatre',
            dateTime: futureIso,
            ticketPrice: 40,
            seatsAvailable: 20
          }
        },
        {
          id: 13,
          userId: 1,
          eventId: 103,
          tickets: 1,
          totalPrice: 70,
          bookedAt: new Date().toISOString(),
          status: 'confirmed',
          event: {
            id: 103,
            eventCode: 'PAST-1',
            name: 'Started Match',
            venue: 'Stadium',
            category: 'sports',
            dateTime: pastIso,
            ticketPrice: 70,
            seatsAvailable: 10
          }
        }
      ]
    });

    vi.mocked(bookingsApi.cancel).mockResolvedValue({
      booking: {
        id: 11,
        userId: 1,
        eventId: 101,
        tickets: 2,
        totalPrice: 100,
        bookedAt: new Date().toISOString(),
        status: 'cancelled',
        event: {
          id: 101,
          eventCode: 'UP-1',
          name: 'Upcoming Concert',
          venue: 'Main Arena',
          category: 'concert',
          dateTime: futureIso,
          ticketPrice: 50,
          seatsAvailable: 50
        }
      },
      seatsAvailable: 50
    });

    render(<MyBookingsPage />);

    expect(await screen.findByText('Upcoming Concert')).toBeInTheDocument();
    expect(screen.getByText('Already Cancelled Show')).toBeInTheDocument();
    expect(screen.getByText('Started Match')).toBeInTheDocument();

    const cancelButtons = screen.getAllByRole('button', { name: 'Cancel' });
    expect(cancelButtons).toHaveLength(1);

    fireEvent.click(cancelButtons[0]);
    await waitFor(() => {
      expect(bookingsApi.cancel).toHaveBeenCalledWith(11);
    });
  });
});
