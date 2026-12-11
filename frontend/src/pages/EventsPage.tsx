import React, { useCallback, useEffect, useState } from 'react';
import { eventsApi } from '../api/client';
import { BookingModal } from '../components/BookingModal';
import { EventCard } from '../components/EventCard';
import { EventItem, SearchFilters } from '../types';

const INITIAL_FILTERS: SearchFilters = {
  name: '',
  venue: '',
  category: '',
  dateFrom: '',
  dateTo: '',
  minPrice: '',
  maxPrice: ''
};

export const EventsPage: React.FC = () => {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [filters, setFilters] = useState<SearchFilters>(INITIAL_FILTERS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

  const loadEvents = useCallback(async (activeFilters: SearchFilters) => {
    setLoading(true);
    setError(null);
    try {
      const normalized: SearchFilters = {
        ...activeFilters,
        dateFrom: activeFilters.dateFrom
          ? new Date(`${activeFilters.dateFrom}T00:00:00.000`).toISOString()
          : undefined,
        dateTo: activeFilters.dateTo
          ? new Date(`${activeFilters.dateTo}T23:59:59.999`).toISOString()
          : undefined
      };
      const res = await eventsApi.search(normalized);
      setEvents(res.events);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load events');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents(INITIAL_FILTERS);
  }, [loadEvents]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    loadEvents(filters);
  };

  const handleClear = () => {
    setFilters(INITIAL_FILTERS);
    loadEvents(INITIAL_FILTERS);
  };

  const handleBookConfirm = async (tickets: number) => {
    if (!selectedEvent) return;
    const res = await eventsApi.book(selectedEvent.id, tickets);
    setBannerMessage(
      `Booked ${tickets} ticket(s) for "${selectedEvent.name}". Total: $${res.booking.totalPrice.toFixed(2)}.`
    );
    setSelectedEvent(null);
    await loadEvents(filters);
  };

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <section className="mb-6 rounded-xl border-l-4 border-l-bms-crimson bg-bms-navy px-5 py-6 text-white shadow-sm sm:px-7">
        <span className="inline-block rounded bg-bms-crimson px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
          Now Showing & Upcoming
        </span>
        <h1 className="mt-2.5 text-2xl font-bold tracking-tight sm:text-3xl">Upcoming Events</h1>
        <p className="mt-1.5 max-w-2xl text-sm text-slate-300">
          Discover live concerts, conferences, sports fixtures, and theatre shows. Filter by venue,
          category, dates, or budget and lock in your seats instantly.
        </p>
      </section>

      <form
        onSubmit={handleSearch}
        className="mb-6 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input
            type="text"
            placeholder="Search event name..."
            value={filters.name}
            onChange={(e) => setFilters((f) => ({ ...f, name: e.target.value }))}
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-bms-crimson focus:outline-none focus:ring-2 focus:ring-bms-crimson/20"
          />
          <input
            type="text"
            placeholder="Venue..."
            value={filters.venue}
            onChange={(e) => setFilters((f) => ({ ...f, venue: e.target.value }))}
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-bms-crimson focus:outline-none focus:ring-2 focus:ring-bms-crimson/20"
          />
          <select
            value={filters.category}
            onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-bms-crimson focus:outline-none focus:ring-2 focus:ring-bms-crimson/20"
          >
            <option value="">All Categories</option>
            <option value="concert">Concert</option>
            <option value="conference">Conference</option>
            <option value="sports">Sports</option>
            <option value="theatre">Theatre</option>
          </select>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min={0}
              placeholder="Min $"
              value={filters.minPrice}
              onChange={(e) => setFilters((f) => ({ ...f, minPrice: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-bms-crimson focus:outline-none focus:ring-2 focus:ring-bms-crimson/20"
            />
            <input
              type="number"
              min={0}
              placeholder="Max $"
              value={filters.maxPrice}
              onChange={(e) => setFilters((f) => ({ ...f, maxPrice: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-bms-crimson focus:outline-none focus:ring-2 focus:ring-bms-crimson/20"
            />
          </div>

          <div className="grid grid-cols-1 gap-2 sm:col-span-2 sm:grid-cols-2">
            <div className="flex items-center gap-2">
              <label className="w-10 shrink-0 text-xs font-semibold text-slate-500">From</label>
              <input
                type="date"
                value={filters.dateFrom}
                onChange={(e) => setFilters((f) => ({ ...f, dateFrom: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-bms-crimson focus:outline-none focus:ring-2 focus:ring-bms-crimson/20"
              />
            </div>
            <div className="flex items-center gap-2">
              <label className="w-10 shrink-0 text-xs font-semibold text-slate-500">To</label>
              <input
                type="date"
                value={filters.dateTo}
                onChange={(e) => setFilters((f) => ({ ...f, dateTo: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-bms-crimson focus:outline-none focus:ring-2 focus:ring-bms-crimson/20"
              />
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:col-span-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={handleClear}
              className="w-full rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 sm:w-auto cursor-pointer"
            >
              Reset
            </button>
            <button
              type="submit"
              className="w-full rounded-lg bg-bms-crimson px-5 py-2 text-sm font-semibold text-white hover:bg-bms-crimson-hover sm:w-auto cursor-pointer"
            >
              Search Events
            </button>
          </div>
        </div>
      </form>

      {bannerMessage && (
        <div className="mb-6 flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <span>{bannerMessage}</span>
          <button
            type="button"
            onClick={() => setBannerMessage(null)}
            className="shrink-0 font-semibold text-emerald-700 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {error && (
        <div className="mb-6 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-16 text-center text-sm text-slate-500">Loading upcoming events...</div>
      ) : events.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white py-16 px-4 text-center">
          <p className="text-base font-semibold text-bms-ink">No upcoming events match your filters</p>
          <p className="mt-1 text-sm text-slate-500">
            Try clearing your search filters or ask an admin to publish new events.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard key={event.id} event={event} onBookClick={setSelectedEvent} />
          ))}
        </div>
      )}

      {selectedEvent && (
        <BookingModal
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onConfirm={handleBookConfirm}
        />
      )}
    </main>
  );
};
