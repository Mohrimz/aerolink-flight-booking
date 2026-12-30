'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Plane } from 'lucide-react';
import { useAuth } from 'react-oidc-context';
import ProtectedRoute from '@/components/ProtectedRoute';
import LoadingSpinner from '@/components/LoadingSpinner';
import { getBookings } from '@/lib/api';
import { formatCurrency, formatFlightTime, formatStatus, getApiErrorMessage } from '@/lib/utils';
import toast from 'react-hot-toast';

function statusBadgeClass(status) {
  switch (status) {
    case 'CONFIRMED':
      return 'bg-emerald-50 text-emerald-700';
    case 'CHECKED_IN':
      return 'bg-brand-50 text-brand-700';
    case 'CANCELLED':
      return 'bg-red-50 text-red-700';
    default:
      return 'bg-sand-deep text-ink-soft';
  }
}

export default function MyBookingsPage() {
  const auth = useAuth();
  const email = auth.user?.profile?.email;
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchBookings = async () => {
      try {
        const bookingList = await getBookings({ email });
        setBookings(bookingList);
      } catch (fetchError) {
        const message = getApiErrorMessage(fetchError);
        setError(message);
        toast.error(message);
      } finally {
        setLoading(false);
      }
    };

    if (email) {
      fetchBookings();
    }
  }, [email]);

  return (
    <ProtectedRoute>
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <div className="mb-8 flex flex-col gap-2">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-brand-600">My bookings</p>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">Your travel history</h1>
          <p className="text-sm text-ink-muted">Signed in as {email}</p>
        </div>

        {loading ? (
          <div className="flex min-h-[40vh] items-center justify-center rounded-3xl border border-sand-line bg-white shadow-card">
            <LoadingSpinner label="Loading bookings" />
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-6 py-5 text-red-700">{error}</div>
        ) : bookings.length > 0 ? (
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {bookings.map((booking) => (
              <article
                key={booking.id}
                className="flex h-full flex-col rounded-3xl border border-sand-line bg-white p-6 shadow-card transition hover:-translate-y-1 hover:shadow-soft"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-600">
                      {booking.flight_number}
                    </p>
                    <h2 className="mt-2 font-display text-xl font-semibold text-ink">{booking.passenger_name}</h2>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusBadgeClass(booking.status)}`}>
                    {formatStatus(booking.status)}
                  </span>
                </div>

                <dl className="mt-5 space-y-3 text-sm text-ink-soft">
                  <div className="flex justify-between gap-4">
                    <dt>Seat</dt>
                    <dd className="font-medium text-ink">{booking.seat_number}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt>Amount</dt>
                    <dd className="font-medium text-ink">{formatCurrency(booking.total_amount, booking.currency)}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt>Booked</dt>
                    <dd className="font-medium text-ink">
                      {formatFlightTime(booking.booked_at || booking.created_at)}
                    </dd>
                  </div>
                </dl>

                <Link
                  href={`/my-bookings/${booking.id}`}
                  className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-600 px-4 py-3 font-semibold text-white shadow-glow transition hover:bg-brand-700"
                >
                  View details
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-3xl border border-sand-line bg-white px-6 py-12 text-center shadow-card">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sand-deep text-brand-600">
              <Plane className="h-6 w-6" />
            </div>
            <p className="mt-4 font-display text-lg font-semibold text-ink">No bookings yet</p>
            <p className="mt-2 text-sm text-ink-muted">Search for a flight and make your first booking.</p>
            <Link
              href="/flights"
              className="mt-6 inline-flex rounded-2xl bg-brand-600 px-6 py-3 font-semibold text-white shadow-glow transition hover:bg-brand-700"
            >
              Browse flights
            </Link>
          </div>
        )}
      </div>
    </ProtectedRoute>
  );
}
