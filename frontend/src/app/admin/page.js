'use client';

import { useEffect, useState } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import LoadingSpinner from '@/components/LoadingSpinner';
import { getAllFlights, getBookings, getUsers } from '@/lib/api';
import { getApiErrorMessage } from '@/lib/utils';
import toast from 'react-hot-toast';

export default function AdminPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [stats, setStats] = useState({ flights: 0, bookings: 0, users: 0 });

  useEffect(() => {
    const loadStats = async () => {
      try {
        const [flights, bookings, users] = await Promise.all([getAllFlights(), getBookings(), getUsers()]);
        setStats({ flights: flights.length, bookings: bookings.length, users: users.length });
      } catch (fetchError) {
        const message = getApiErrorMessage(fetchError);
        setError(message);
        toast.error(message);
      } finally {
        setLoading(false);
      }
    };

    loadStats();
  }, []);

  return (
    <ProtectedRoute>
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-semibold text-slate-950">Admin dashboard</h1>
        {loading ? (
          <div className="mt-8 flex min-h-[40vh] items-center justify-center rounded-3xl border border-slate-200 bg-white">
            <LoadingSpinner label="Loading admin stats" />
          </div>
        ) : error ? (
          <div className="mt-8 rounded-2xl border border-red-200 bg-red-50 px-6 py-5 text-red-700">{error}</div>
        ) : (
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {[
              { label: 'Flights', value: stats.flights },
              { label: 'Bookings', value: stats.bookings },
              { label: 'Users', value: stats.users },
            ].map((item) => (
              <div key={item.label} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                <p className="text-sm font-semibold uppercase tracking-[0.2em] text-sky-700">{item.label}</p>
                <p className="mt-3 text-4xl font-semibold text-slate-950">{item.value}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </ProtectedRoute>
  );
}