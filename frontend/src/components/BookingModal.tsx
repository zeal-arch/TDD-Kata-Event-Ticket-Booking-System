import React, { useState } from 'react';
import { EventItem } from '../types';

interface BookingModalProps {
  event: EventItem;
  onClose: () => void;
  onConfirm: (tickets: number) => Promise<void>;
}

export const BookingModal: React.FC<BookingModalProps> = ({ event, onClose, onConfirm }) => {
  const [ticketInput, setTicketInput] = useState<string>('1');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsedTickets = Number(ticketInput);
  const validTickets = Number.isInteger(parsedTickets) && parsedTickets >= 1 ? parsedTickets : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (validTickets < 1) {
      setError('Please enter a whole number of at least 1 ticket');
      return;
    }
    setSubmitting(true);
    try {
      await onConfirm(validTickets);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to complete booking');
      setSubmitting(false);
    }
  };

  const total = (event.ticketPrice * validTickets).toFixed(2);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-bms-navy/60 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 shadow-xl sm:p-6">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <span className="font-mono text-xs font-semibold text-bms-crimson">
              {event.eventCode}
            </span>
            <h2 className="mt-0.5 text-xl font-bold text-bms-ink">{event.name}</h2>
            <p className="text-sm text-slate-500">{event.venue}</p>
          </div>
          <button
            type="button"
            aria-label="Close booking modal"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-bms-ink cursor-pointer"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="ticket-count" className="block text-sm font-medium text-bms-ink">
              Number of Tickets (max {event.seatsAvailable})
            </label>
            <input
              id="ticket-count"
              type="number"
              min={1}
              max={event.seatsAvailable}
              step={1}
              value={ticketInput}
              onChange={(e) => setTicketInput(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-bms-crimson focus:outline-none focus:ring-2 focus:ring-bms-crimson/20"
              required
            />
          </div>

          <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-bms-surface p-4">
            <span className="text-sm font-medium text-slate-600">Total Price</span>
            <span className="text-xl font-bold text-bms-ink">${total}</span>
          </div>

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {error}
            </div>
          )}

          <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 sm:w-auto cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-bms-crimson px-5 py-2.5 text-sm font-semibold text-white hover:bg-bms-crimson-hover disabled:opacity-60 sm:w-auto cursor-pointer"
            >
              {submitting ? 'Booking...' : 'Confirm Booking'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
