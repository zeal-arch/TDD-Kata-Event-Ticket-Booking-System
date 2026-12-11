import React, { useCallback, useEffect, useState } from 'react';
import { bookingsApi } from '../api/client';
import { BookingItem } from '../types';

export const MyBookingsPage: React.FC = () => {
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<number | null>(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await bookingsApi.myBookings();
      setBookings(res.bookings);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load bookings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleCancel = async (bookingId: number) => {
    setCancellingId(bookingId);
    setError(null);
    try {
      await bookingsApi.cancel(bookingId);
      await loadBookings();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel booking');
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="mb-6 border-b border-slate-200 pb-4">
        <h1 className="text-2xl font-bold text-bms-ink">My Bookings</h1>
        <p className="mt-1 text-sm text-slate-500">
          Review your confirmed and cancelled ticket reservations.
        </p>
      </div>

      {error && (
        <div className="mb-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-16 text-center text-sm text-slate-500">Loading your bookings...</div>
      ) : bookings.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-16 text-center">
          <p className="text-base font-semibold text-bms-ink">No bookings yet</p>
          <p className="mt-1 text-sm text-slate-500">
            Explore upcoming events to book your first tickets.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const eventStarted = Date.parse(booking.event.dateTime) <= Date.now();
            const canCancel = booking.status === 'confirmed' && !eventStarted;

            return (
              <div
                key={booking.id}
                className={`flex flex-col justify-between gap-4 rounded-xl border border-slate-200 border-l-4 bg-white p-5 shadow-xs sm:flex-row sm:items-center ${
                  booking.status === 'confirmed'
                    ? 'border-l-bms-crimson'
                    : 'border-l-slate-300 opacity-85'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded px-2.5 py-0.5 text-xs font-semibold uppercase ${
                        booking.status === 'confirmed'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {booking.status}
                    </span>
                    <span className="font-mono text-xs text-slate-500">
                      {booking.event.eventCode}
                    </span>
                  </div>

                  <h2 className="mt-2 text-lg font-bold text-bms-ink">{booking.event.name}</h2>
                  <p className="text-sm text-slate-600">
                    {booking.event.venue} • {new Date(booking.event.dateTime).toLocaleString()}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Booked on {new Date(booking.bookedAt).toLocaleString()}
                  </p>
                </div>

                <div className="flex flex-col gap-3 border-t border-dashed border-slate-200 pt-3 sm:flex-row sm:items-center sm:gap-6 sm:border-t-0 sm:pt-0">
                  <div className="flex items-baseline justify-between sm:block sm:text-right">
                    <p className="text-sm font-medium text-slate-600">
                      {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}
                    </p>
                    <p className="text-lg font-bold text-bms-ink">
                      ${booking.totalPrice.toFixed(2)}
                    </p>
                  </div>

                  {canCancel && (
                    <button
                      type="button"
                      disabled={cancellingId === booking.id}
                      onClick={() => handleCancel(booking.id)}
                      className="w-full rounded-lg border border-bms-crimson/40 bg-bms-crimson-soft px-4 py-2 text-sm font-semibold text-bms-crimson hover:bg-bms-crimson hover:text-white disabled:opacity-60 transition-colors sm:w-auto cursor-pointer"
                    >
                      {cancellingId === booking.id ? 'Cancelling...' : 'Cancel'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
};
