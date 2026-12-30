'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Plane } from 'lucide-react';
import FlightCard from '@/components/FlightCard';
import ProtectedRoute from '@/components/ProtectedRoute';
import SearchForm from '@/components/SearchForm';
import { getAllFlights } from '@/lib/api';
import { getApiErrorMessage } from '@/lib/utils';
import toast from 'react-hot-toast';

function FlightSkeleton() {
  return (
    <div className="h-[360px] animate-pulse rounded-3xl border border-sand-line bg-white p-6 shadow-card">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div className="space-y-3">
          <div className="h-3 w-24 rounded bg-sand-deep" />
          <div className="h-5 w-48 rounded bg-sand-deep" />
        </div>
        <div className="h-12 w-20 rounded-2xl bg-sand-deep" />
      </div>
      <div className="space-y-3">
        <div className="h-11 rounded-2xl bg-sand-deep" />
        <div className="h-11 rounded-2xl bg-sand-deep" />
        <div className="h-11 rounded-2xl bg-sand-deep" />
        <div className="h-11 rounded-2xl bg-sand-deep" />
      </div>
      <div className="mt-6 h-12 rounded-2xl bg-sand-deep" />
    </div>
  );
}

export default function FlightsResults({ searchParams = {} }) {
  const [flights, setFlights] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const filters = useMemo(
    () => ({
      origin: (searchParams.origin || '').trim().toLowerCase(),
      destination: (searchParams.destination || '').trim().toLowerCase(),
      date: searchParams.date || '',
    }),
    [searchParams]
  );

  useEffect(() => {
    const fetchFlights = async () => {
      try {
        const flightList = await getAllFlights();
        setFlights(flightList);
      } catch (err) {
        const message = getApiErrorMessage(err);
        setError(message);
        toast.error(message);
      } finally {
        setLoading(false);
      }
    };

    fetchFlights();
  }, [filters.origin, filters.destination, filters.date]);

  const filteredFlights = flights.filter((flight) => {
    const originValue = `${flight.origin || ''} ${flight.origin_city || ''}`.toLowerCase();
    const destinationValue = `${flight.destination || ''} ${flight.destination_city || ''}`.toLowerCase();
    const matchesOrigin = !filters.origin || originValue.includes(filters.origin);
    const matchesDestination = !filters.destination || destinationValue.includes(filters.destination);
    const matchesDate = !filters.date || new Date(flight.departure_time).toISOString().slice(0, 10) === filters.date;
    return matchesOrigin && matchesDestination && matchesDate;
  });

  const hasActiveFilters = filters.origin || filters.destination || filters.date;

  return (
    <ProtectedRoute>
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <div className="mb-6 flex flex-col gap-3">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-brand-600">Flights</p>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            Find your next flight
          </h1>
          <p className="max-w-2xl text-sm leading-6 text-ink-muted sm:text-base">
            Browse live AeroLink inventory and book in a few taps.
          </p>
        </div>

        <div className="mb-8">
          <SearchForm />
        </div>

        {hasActiveFilters ? (
          <p className="mb-6 text-sm text-ink-muted">
            Showing results for {filters.origin || 'any origin'} to {filters.destination || 'any destination'}
            {filters.date ? ` on ${filters.date}` : ''}.
          </p>
        ) : null}

        {loading ? (
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <FlightSkeleton key={index} />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-6 py-5 text-red-700">{error}</div>
        ) : filteredFlights.length > 0 ? (
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {filteredFlights.map((flight) => (
              <FlightCard key={flight.id} flight={flight} />
            ))}
          </div>
        ) : (
          <div className="rounded-3xl border border-sand-line bg-white px-6 py-12 text-center shadow-card">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sand-deep text-brand-600">
              <Plane className="h-6 w-6" />
            </div>
            <p className="mt-4 font-display text-lg font-semibold text-ink">No flights match your search</p>
            <p className="mt-2 text-sm text-ink-muted">Try adjusting your origin, destination, or date.</p>
            {hasActiveFilters ? (
              <Link
                href="/flights"
                className="mt-6 inline-flex rounded-2xl bg-brand-600 px-6 py-3 font-semibold text-white shadow-glow transition hover:bg-brand-700"
              >
                Clear filters
              </Link>
            ) : null}
          </div>
        )}
      </section>
    </ProtectedRoute>
  );
}
