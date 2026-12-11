import React, { useCallback, useEffect, useState } from 'react';
import { eventsApi } from '../api/client';
import { AdminEventModal } from '../components/AdminEventModal';
import { EventItem } from '../types';

export const AdminEventsPage: React.FC = () => {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [seatInputs, setSeatInputs] = useState<Record<number, string>>({});

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await eventsApi.list(true);
      setEvents(res.events);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load events');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const handleSave = async (payload: {
    eventCode: string;
    name: string;
    venue: string;
    category: string;
    dateTime: string;
    ticketPrice: number;
    seatsAvailable: number;
  }) => {
    if (editingEvent) {
      await eventsApi.update(editingEvent.id, payload);
    } else {
      await eventsApi.create(payload);
    }
    setShowModal(false);
    setEditingEvent(null);
    await loadEvents();
  };

  const handleDelete = async (event: EventItem) => {
    if (!window.confirm(`Delete "${event.name}" (${event.eventCode})?`)) {
      return;
    }
    setError(null);
    try {
      await eventsApi.remove(event.id);
      await loadEvents();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete event');
    }
  };

  const handleAddSeats = async (eventId: number) => {
    const seats = Number(seatInputs[eventId] ?? 0);
    setError(null);
    try {
      await eventsApi.addSeats(eventId, seats);
      setSeatInputs((prev) => ({ ...prev, [eventId]: '' }));
      await loadEvents();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add seats');
    }
  };

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="mb-6 flex flex-col justify-between gap-4 border-b border-slate-200 pb-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-bms-ink">Admin Event Console</h1>
          <p className="mt-1 text-sm text-slate-500">
            Create, edit, delete events, and manage seat inventory.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingEvent(null);
            setShowModal(true);
          }}
          className="w-full rounded-lg bg-bms-crimson px-4 py-2.5 text-sm font-semibold text-white hover:bg-bms-crimson-hover shadow-xs sm:w-auto cursor-pointer"
        >
          + Add Event
        </button>
      </div>

      {error && (
        <div className="mb-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-16 text-center text-sm text-slate-500">Loading events...</div>
      ) : events.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-16 text-center">
          <p className="text-base font-semibold text-bms-ink">No events created yet</p>
          <p className="mt-1 text-sm text-slate-500">Click "+ Add Event" to publish your first event.</p>
        </div>
      ) : (
        <>
          {/* Mobile card list (zero horizontal table scroll) */}
          <div className="space-y-4 md:hidden">
            {events.map((event) => (
              <div
                key={event.id}
                className="rounded-xl border border-slate-200 border-t-4 border-t-bms-crimson bg-white p-4 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-semibold text-bms-crimson">
                      {event.eventCode}
                    </span>
                    <h2 className="mt-0.5 text-base font-bold text-bms-ink">{event.name}</h2>
                    <p className="text-xs text-slate-500">
                      {event.venue} • <span className="capitalize">{event.category}</span>
                    </p>
                  </div>
                  <span className="text-base font-bold text-bms-ink">
                    ${event.ticketPrice.toFixed(2)}
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-between text-xs text-slate-600">
                  <span>{new Date(event.dateTime).toLocaleString()}</span>
                  <span className="font-semibold text-bms-ink">{event.seatsAvailable} seats</span>
                </div>

                <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3">
                  <input
                    type="number"
                    min={1}
                    step={1}
                    placeholder="Add seats"
                    value={seatInputs[event.id] ?? ''}
                    onChange={(e) =>
                      setSeatInputs((prev) => ({ ...prev, [event.id]: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-bms-crimson focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddSeats(event.id)}
                    className="shrink-0 rounded-lg bg-bms-charcoal px-3 py-1.5 text-xs font-semibold text-white hover:bg-bms-navy cursor-pointer"
                  >
                    + Add Seats
                  </button>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingEvent(event);
                      setShowModal(true);
                    }}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(event)}
                    className="rounded-lg border border-bms-crimson/40 bg-bms-crimson-soft px-3 py-2 text-xs font-semibold text-bms-crimson hover:bg-bms-crimson hover:text-white transition-colors cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop table */}
          <div className="hidden overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs md:block">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-bms-charcoal text-xs font-semibold uppercase tracking-wider text-slate-200">
                <tr>
                  <th className="px-4 py-3.5">Code</th>
                  <th className="px-4 py-3.5">Event</th>
                  <th className="px-4 py-3.5">Date</th>
                  <th className="px-4 py-3.5">Price</th>
                  <th className="px-4 py-3.5">Seats</th>
                  <th className="px-4 py-3.5">Add Seats</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {events.map((event) => (
                  <tr key={event.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-bms-crimson">
                      {event.eventCode}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-bms-ink">{event.name}</p>
                      <p className="text-xs text-slate-500">
                        {event.venue} • <span className="capitalize">{event.category}</span>
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {new Date(event.dateTime).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-semibold text-bms-ink">
                      ${event.ticketPrice.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 font-semibold text-bms-ink">
                      {event.seatsAvailable}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={1}
                          step={1}
                          placeholder="Seats"
                          value={seatInputs[event.id] ?? ''}
                          onChange={(e) =>
                            setSeatInputs((prev) => ({ ...prev, [event.id]: e.target.value }))
                          }
                          className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-xs focus:border-bms-crimson focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddSeats(event.id)}
                          className="rounded-lg bg-bms-charcoal px-2.5 py-1 text-xs font-semibold text-white hover:bg-bms-navy cursor-pointer"
                        >
                          + Add
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingEvent(event);
                          setShowModal(true);
                        }}
                        className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(event)}
                        className="rounded-lg border border-bms-crimson/40 bg-bms-crimson-soft px-2.5 py-1 text-xs font-semibold text-bms-crimson hover:bg-bms-crimson hover:text-white transition-colors cursor-pointer"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {showModal && (
        <AdminEventModal
          initialEvent={editingEvent}
          onClose={() => {
            setShowModal(false);
            setEditingEvent(null);
          }}
          onSave={handleSave}
        />
      )}
    </main>
  );
};
