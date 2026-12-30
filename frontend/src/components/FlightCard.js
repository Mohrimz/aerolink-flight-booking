import Link from 'next/link';
import { ArrowRight, Clock3, PlaneLanding, PlaneTakeoff, Ticket } from 'lucide-react';
import { formatCurrency, formatDuration, formatFlightTime } from '@/lib/utils';

export default function FlightCard({ flight }) {
  const originLabel = flight.origin_city ? `${flight.origin_city} (${flight.origin})` : flight.origin;
  const destinationLabel = flight.destination_city
    ? `${flight.destination_city} (${flight.destination})`
    : flight.destination;
  const seatsLeft = Number(flight.available_seats);
  const lowSeats = !Number.isNaN(seatsLeft) && seatsLeft <= 30;

  return (
    <article className="flex h-full flex-col rounded-3xl border border-sand-line bg-white p-6 shadow-card transition hover:-translate-y-1 hover:shadow-soft">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-brand-600">{flight.airline}</p>
          <h3 className="mt-2 font-display text-xl font-semibold text-ink">
            {originLabel} <span className="text-ink-muted">→</span> {destinationLabel}
          </h3>
        </div>
        <div className="rounded-2xl bg-ink px-3 py-2 text-right text-white">
          <p className="text-[10px] uppercase tracking-[0.2em] text-brand-300">From</p>
          <p className="text-lg font-semibold">{formatCurrency(flight.price, flight.currency)}</p>
        </div>
      </div>

      <div className="grid gap-3 text-sm text-ink-soft">
        <div className="flex items-center justify-between rounded-2xl bg-sand-deep px-4 py-3">
          <span className="inline-flex items-center gap-2 font-medium text-ink">
            <PlaneTakeoff className="h-4 w-4 text-brand-600" /> Departure
          </span>
          <span>{formatFlightTime(flight.departure_time)}</span>
        </div>
        <div className="flex items-center justify-between rounded-2xl bg-sand-deep px-4 py-3">
          <span className="inline-flex items-center gap-2 font-medium text-ink">
            <PlaneLanding className="h-4 w-4 text-brand-600" /> Arrival
          </span>
          <span>{formatFlightTime(flight.arrival_time)}</span>
        </div>
        <div className="flex items-center justify-between rounded-2xl bg-sand-deep px-4 py-3">
          <span className="inline-flex items-center gap-2 font-medium text-ink">
            <Clock3 className="h-4 w-4 text-brand-600" /> Duration
          </span>
          <span>{formatDuration(flight.duration_minutes)}</span>
        </div>
        <div className="flex items-center justify-between rounded-2xl bg-sand-deep px-4 py-3">
          <span className="inline-flex items-center gap-2 font-medium text-ink">
            <Ticket className="h-4 w-4 text-brand-600" /> Seats
          </span>
          <span className={lowSeats ? 'font-semibold text-brand-700' : ''}>
            {flight.available_seats} / {flight.total_seats}
          </span>
        </div>
      </div>

      <Link
        href={`/book/${flight.id}`}
        className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-600 px-4 py-3 font-semibold text-white shadow-glow transition hover:bg-brand-700"
      >
        Book now
        <ArrowRight className="h-4 w-4" />
      </Link>
    </article>
  );
}
