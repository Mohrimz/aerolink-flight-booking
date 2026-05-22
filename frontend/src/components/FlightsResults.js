'use client';

import { useEffect, useMemo, useState } from 'react';
import FlightCard from '@/components/FlightCard';
import LoadingSpinner from '@/components/LoadingSpinner';
import { getAllFlights } from '@/lib/api';
import { getApiErrorMessage } from '@/lib/utils';
import toast from 'react-hot-toast';

export default function FlightsResults({ searchParams = {} }) {
  const [flights, setFlights] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const filters = useMemo(() => ({
    origin: (searchParams.origin || '').trim().toLowerCase(),
    destination: (searchParams.destination || '').trim().toLowerCase(),
    date: searchParams.date || '',
  }), [searchParams]);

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

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col gap-3">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-sky-700">Flights</p>
        <h1 className="text-3xl font-semibold text-slate-950 sm:text-4xl">Available flights</h1>
        <p className="max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
          Live flight inventory is loaded from the API gateway at http://localhost:8080.
        </p>
        {(filters.origin || filters.destination || filters.date) ? (
          <p className="text-sm text-slate-500">
            Showing results for {filters.origin || 'any origin'} to {filters.destination || 'any destination'}{filters.date ? ` on ${filters.date}` : ''}.
          </p>
        ) : null}
      </div>

      {loading ? (
        <div className="flex min-h-[40vh] items-center justify-center rounded-3xl border border-slate-200 bg-white/80">
          <LoadingSpinner label="Loading flights" />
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
        <div className="rounded-3xl border border-slate-200 bg-white px-6 py-10 text-center text-slate-600 shadow-sm">
          No flights match your search.
        </div>
      )}
    </section>
  );
}