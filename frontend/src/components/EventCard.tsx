import React from 'react';
import { EventItem } from '../types';

interface EventCardProps {
  event: EventItem;
  onBookClick: (event: EventItem) => void;
}

const CATEGORY_STYLES: Record<string, string> = {
  concert: 'bg-bms-crimson-soft text-bms-crimson',
  conference: 'bg-slate-100 text-bms-navy',
  sports: 'bg-emerald-50 text-emerald-700',
  theatre: 'bg-fuchsia-50 text-bms-plum'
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
    <article className="flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-md">
      <div className="h-1.5 w-full bg-bms-crimson" />

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span
              className={`rounded-md px-2.5 py-0.5 text-xs font-semibold capitalize ${badgeStyle}`}
            >
              {event.category}
            </span>
            <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-600">
              {event.eventCode}
            </span>
          </div>

          <h3 className="mt-3 text-lg font-bold leading-snug text-bms-ink">{event.name}</h3>

          <dl className="mt-3 space-y-2 text-sm text-slate-600">
            <div className="flex items-start justify-between gap-3">
              <dt className="shrink-0 font-medium text-slate-500">Venue</dt>
              <dd className="text-right font-medium text-bms-ink">{event.venue}</dd>
            </div>
            <div className="flex items-start justify-between gap-3">
              <dt className="shrink-0 font-medium text-slate-500">Date & Time</dt>
              <dd className="text-right">{formattedDate}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="shrink-0 font-medium text-slate-500">Seats Left</dt>
              <dd
                className={`font-semibold ${
                  isSoldOut
                    ? 'text-bms-crimson'
                    : event.seatsAvailable <= 10
                      ? 'text-amber-600'
                      : 'text-emerald-700'
                }`}
              >
                {isSoldOut ? 'Sold Out' : `${event.seatsAvailable} available`}
              </dd>
            </div>
          </dl>
        </div>

        <div className="mt-5 flex items-center justify-between gap-3 border-t border-dashed border-slate-200 pt-4">
          <div>
            <span className="block text-[11px] font-medium uppercase tracking-wide text-slate-500">
              Ticket Price
            </span>
            <p className="text-xl font-bold text-bms-ink">${event.ticketPrice.toFixed(2)}</p>
          </div>
          <button
            type="button"
            disabled={isDisabled}
            onClick={() => onBookClick(event)}
            className={`rounded-lg px-5 py-2.5 text-sm font-semibold transition-colors ${
              isDisabled
                ? 'cursor-not-allowed bg-slate-200 text-slate-500'
                : 'cursor-pointer bg-bms-crimson text-white hover:bg-bms-crimson-hover shadow-xs'
            }`}
          >
            {hasStarted ? 'Started' : isSoldOut ? 'Sold Out' : 'Book'}
          </button>
        </div>
      </div>
    </article>
  );
};
