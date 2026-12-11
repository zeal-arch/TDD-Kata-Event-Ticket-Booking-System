import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { EventCard } from '../components/EventCard';
import { EventItem } from '../types';

const baseEvent: EventItem = {
  id: 1,
  eventCode: 'EVT-100',
  name: 'Jazz Night Live',
  venue: 'Blue Note Hall',
  category: 'concert',
  dateTime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  ticketPrice: 45,
  seatsAvailable: 25,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString()
};

describe('EventCard', () => {
  it('renders event metadata and enables Book button for upcoming events with seats', () => {
    const onBookClick = vi.fn();
    render(<EventCard event={baseEvent} onBookClick={onBookClick} />);

    expect(screen.getByText('EVT-100')).toBeInTheDocument();
    expect(screen.getByText('Jazz Night Live')).toBeInTheDocument();
    expect(screen.getByText('Blue Note Hall')).toBeInTheDocument();
    expect(screen.getByText('25 available')).toBeInTheDocument();
    expect(screen.getByText('$45.00')).toBeInTheDocument();

    const bookBtn = screen.getByRole('button', { name: 'Book' });
    expect(bookBtn).toBeEnabled();
    fireEvent.click(bookBtn);
    expect(onBookClick).toHaveBeenCalledWith(baseEvent);
  });

  it('disables booking button when event is sold out', () => {
    render(
      <EventCard event={{ ...baseEvent, seatsAvailable: 0 }} onBookClick={vi.fn()} />
    );

    const btn = screen.getByRole('button', { name: 'Sold Out' });
    expect(btn).toBeDisabled();
  });

  it('disables booking button when event has already started', () => {
    const pastIso = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    render(
      <EventCard event={{ ...baseEvent, dateTime: pastIso }} onBookClick={vi.fn()} />
    );

    const btn = screen.getByRole('button', { name: 'Started' });
    expect(btn).toBeDisabled();
  });
});
