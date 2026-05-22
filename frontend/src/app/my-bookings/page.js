'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import ProtectedRoute from '@/components/ProtectedRoute';
import LoadingSpinner from '@/components/LoadingSpinner';
import { getBookings } from '@/lib/api';
import { formatCurrency, formatFlightTime, getApiErrorMessage } from '@/lib/utils';
import toast from 'react-hot-toast';

export default function MyBookingsPage() {
  const { user } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchBookings = async () => {
      try {
        const bookingList = await getBookings({ email: user?.email });
        setBookings(bookingList);
      } catch (fetchError) {
        const message = getApiErrorMessage(fetchError);
        setError(message);
        toast.error(message);
      } finally {
        setLoading(false);
      }
    };

    if (user?.email) {
      fetchBookings();
    }
  }, [user]);

  return (
    <ProtectedRoute>
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col gap-2">
          <p className="text-sm font-semibold uppercase tracking-[0.24em] text-sky-700">My bookings</p>
          <h1 className="text-3xl font-semibold text-slate-950">Your travel history</h1>
          <p className="text-slate-600">Signed in as {user?.email}</p>
        </div>

        {loading ? (
          <div className="flex min-h-[40vh] items-center justify-center rounded-3xl border border-slate-200 bg-white">
            <LoadingSpinner label="Loading bookings" />
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-6 py-5 text-red-700">{error}</div>
        ) : bookings.length > 0 ? (
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {bookings.map((booking) => (
              <article key={booking.id} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold uppercase tracking-[0.2em] text-sky-700">{booking.flight_number}</p>
                    <h2 className="mt-2 text-xl font-semibold text-slate-950">{booking.passenger_name}</h2>
                  </div>
                  <span className="rounded-full bg-slate-950 px-3 py-1 text-xs font-semibold text-white">
                    {booking.status}
                  </span>
                </div>

                <dl className="mt-5 space-y-3 text-sm text-slate-600">
                  <div className="flex justify-between gap-4">
                    <dt>Seat</dt>
                    <dd className="font-medium text-slate-900">{booking.seat_number}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt>Amount</dt>
                    <dd className="font-medium text-slate-900">{formatCurrency(booking.total_amount, booking.currency)}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt>Booked</dt>
                    <dd className="font-medium text-slate-900">{formatFlightTime(booking.booked_at || booking.created_at)}</dd>
                  </div>
                </dl>

                <Link
                  href={`/my-bookings/${booking.id}`}
                  className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-sky-600 px-4 py-3 font-semibold text-white transition hover:bg-sky-500"
                >
                  View details
                </Link>
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-3xl border border-slate-200 bg-white px-6 py-10 text-center shadow-sm">
            <p className="text-lg font-semibold text-slate-950">No bookings yet</p>
            <p className="mt-2 text-slate-600">Search for a flight and make your first booking.</p>
            <Link href="/flights" className="mt-6 inline-flex rounded-xl bg-sky-600 px-6 py-3 font-semibold text-white transition hover:bg-sky-500">
              Browse flights
            </Link>
          </div>
        )}
      </div>
    </ProtectedRoute>
  );
}