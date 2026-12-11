import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BookingModal } from '../components/BookingModal';
import { EventItem } from '../types';

const sampleEvent: EventItem = {
  id: 2,
  eventCode: 'CONF-22',
  name: 'Tech Summit',
  venue: 'Convention Center',
  category: 'conference',
  dateTime: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
  ticketPrice: 120,
  seatsAvailable: 10,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString()
};

describe('BookingModal', () => {
  it('updates total price live and submits chosen ticket quantity', async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    render(<BookingModal event={sampleEvent} onClose={vi.fn()} onConfirm={onConfirm} />);

    expect(screen.getByText('$120.00')).toBeInTheDocument();

    const input = screen.getByLabelText(/Number of Tickets/i);
    fireEvent.change(input, { target: { value: '3' } });
    expect(screen.getByText('$360.00')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Confirm Booking' }));
    await waitFor(() => {
      expect(onConfirm).toHaveBeenCalledWith(3);
    });
  });

  it('shows server errors inside the modal when booking fails', async () => {
    const onConfirm = vi.fn().mockRejectedValue(new Error('Insufficient seats available'));
    render(<BookingModal event={sampleEvent} onClose={vi.fn()} onConfirm={onConfirm} />);

    fireEvent.click(screen.getByRole('button', { name: 'Confirm Booking' }));
    expect(await screen.findByText('Insufficient seats available')).toBeInTheDocument();
  });
});
