import React from 'react';
import { EventItem } from '../types';

interface EventCardProps {
  event: EventItem;
  onBookClick: (event: EventItem) => void;
}

const CATEGORY_STYLES: Record<string, string> = {
  concert: 'bg-purple-100 text-purple-800',
  conference: 'bg-sky-100 text-sky-800',
  sports: 'bg-emerald-100 text-emerald-800',
  theatre: 'bg-amber-100 text-amber-800'
};

export const EventCard: React.FC<EventCardProps> = ({ event, onBookClick }) => {
  const hasStarted = Date.parse(event.dateTime) <= Date.now();
  const isSoldOut = event.seatsAvailable <= 0;
  const isDisabled = hasStarted || isSoldOut;

  const badgeStyle =
    CATEGORY_STYLES[event.category.toLowerCase()] ?? 'bg-slate-100 text-slate-700';

  const formattedDate = new Date(event.dateTime).toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${badgeStyle}`}>
            {event.category}
          </span>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600">
            {event.eventCode}
          </span>
        </div>

        <h3 className="mt-3 text-lg font-bold text-slate-900">{event.name}</h3>

        <dl className="mt-3 space-y-1.5 text-sm text-slate-600">
          <div className="flex items-center justify-between">
            <dt className="font-medium text-slate-500">Venue</dt>
            <dd className="text-right font-medium text-slate-800">{event.venue}</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="font-medium text-slate-500">Date & Time</dt>
            <dd className="text-right">{formattedDate}</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="font-medium text-slate-500">Seats Left</dt>
            <dd
              className={`font-semibold ${
                isSoldOut
                  ? 'text-rose-600'
                  : event.seatsAvailable <= 10
                    ? 'text-amber-600'
                    : 'text-emerald-600'
              }`}
            >
              {isSoldOut ? 'Sold Out' : `${event.seatsAvailable} available`}
            </dd>
          </div>
        </dl>
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
        <div>
          <span className="text-xs text-slate-500">Ticket Price</span>
          <p className="text-xl font-bold text-slate-900">${event.ticketPrice.toFixed(2)}</p>
        </div>
        <button
          type="button"
          disabled={isDisabled}
          onClick={() => onBookClick(event)}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
            isDisabled
              ? 'cursor-not-allowed bg-slate-200 text-slate-500'
              : 'cursor-pointer bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm'
          }`}
        >
          {hasStarted ? 'Started' : isSoldOut ? 'Sold Out' : 'Book'}
        </button>
      </div>
    </article>
  );
};
