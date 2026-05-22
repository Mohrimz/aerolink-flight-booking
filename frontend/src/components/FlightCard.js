import Link from 'next/link';
import { Clock3, PlaneLanding, PlaneTakeoff, Ticket } from 'lucide-react';
import { formatCurrency, formatFlightTime } from '@/lib/utils';

export default function FlightCard({ flight }) {
  const originLabel = flight.origin_city ? `${flight.origin_city} (${flight.origin})` : flight.origin;
  const destinationLabel = flight.destination_city ? `${flight.destination_city} (${flight.destination})` : flight.destination;

  return (
    <article className="flex h-full flex-col rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-soft">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.24em] text-sky-700">{flight.airline}</p>
          <h3 className="mt-2 text-xl font-semibold text-slate-950">
            {originLabel} <span className="text-slate-400">→</span> {destinationLabel}
          </h3>
        </div>
        <div className="rounded-2xl bg-slate-950 px-3 py-2 text-right text-white">
          <p className="text-[10px] uppercase tracking-[0.2em] text-sky-300">From</p>
          <p className="text-lg font-semibold">{formatCurrency(flight.price, flight.currency)}</p>
        </div>
      </div>

      <div className="grid gap-3 text-sm text-slate-600">
        <div className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3">
          <span className="inline-flex items-center gap-2 font-medium text-slate-700"><PlaneTakeoff className="h-4 w-4 text-sky-600" /> Departure</span>
          <span>{formatFlightTime(flight.departure_time)}</span>
        </div>
        <div className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3">
          <span className="inline-flex items-center gap-2 font-medium text-slate-700"><PlaneLanding className="h-4 w-4 text-sky-600" /> Arrival</span>
          <span>{formatFlightTime(flight.arrival_time)}</span>
        </div>
        <div className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3">
          <span className="inline-flex items-center gap-2 font-medium text-slate-700"><Clock3 className="h-4 w-4 text-sky-600" /> Duration</span>
          <span>{flight.duration_minutes} mins</span>
        </div>
        <div className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3">
          <span className="inline-flex items-center gap-2 font-medium text-slate-700"><Ticket className="h-4 w-4 text-sky-600" /> Seats</span>
          <span>{flight.available_seats} / {flight.total_seats}</span>
        </div>
      </div>

      <Link
        href={`/book/${flight.id}`}
        className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-sky-600 px-4 py-3 font-semibold text-white transition hover:bg-sky-500"
      >
        Book Now
      </Link>
    </article>
  );
}
