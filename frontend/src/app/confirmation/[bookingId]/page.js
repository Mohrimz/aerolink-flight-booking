'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { CheckCircle2 } from 'lucide-react';
import ProtectedRoute from '@/components/ProtectedRoute';
import LoadingSpinner from '@/components/LoadingSpinner';
import { getBookingById, getFlightById, getPaymentsByBooking } from '@/lib/api';
import { formatCurrency, formatFlightTime, formatStatus, getApiErrorMessage } from '@/lib/utils';
import toast from 'react-hot-toast';

export default function ConfirmationBookingPage() {
  const params = useParams();
  const bookingId = params.bookingId;

  const [booking, setBooking] = useState(null);
  const [flight, setFlight] = useState(null);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [bookingResponse, paymentResponse] = await Promise.all([
          getBookingById(bookingId),
          getPaymentsByBooking(bookingId),
        ]);

        // A booking only stores the flight ID. The page still works without the times.
        const flightResponse = await getFlightById(bookingResponse.flight_id).catch(() => null);

        setBooking(bookingResponse);
        setPayments(paymentResponse);
        setFlight(flightResponse);
      } catch (fetchError) {
        const message = getApiErrorMessage(fetchError);
        setError(message);
        toast.error(message);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [bookingId]);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4 py-10">
        <LoadingSpinner label="Loading confirmation" />
      </div>
    );
  }

  if (error) {
    return <div className="mx-auto max-w-3xl px-4 py-12 text-red-700">{error}</div>;
  }

  return (
    <ProtectedRoute>
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <div className="rounded-3xl border border-sand-line bg-white p-6 text-center shadow-card sm:p-8">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <h1 className="mt-4 font-display text-3xl font-semibold tracking-tight text-ink">Booking confirmed</h1>
          <p className="mt-3 text-ink-muted">Your booking and payment have been processed successfully.</p>

          <div className="mt-8 grid gap-4 rounded-2xl bg-sand-deep p-5 text-left sm:grid-cols-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-600">Booking ID</p>
              <p className="mt-1 font-semibold text-ink">{booking?.id}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-600">Flight</p>
              <p className="mt-1 font-semibold text-ink">{booking?.flight_number}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-600">Seat</p>
              <p className="mt-1 font-semibold text-ink">{booking?.seat_number}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-600">Amount</p>
              <p className="mt-1 font-semibold text-ink">{formatCurrency(booking?.total_amount, booking?.currency)}</p>
            </div>
          </div>

          <div className="mt-6 text-sm text-ink-muted">Departure: {formatFlightTime(flight?.departure_time)}</div>

          {payments.length > 0 ? (
            <div className="mt-8 rounded-2xl border border-sand-line p-5 text-left">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-muted">Payment record</p>
              <p className="mt-2 text-sm text-ink-soft">Payment ID: {payments[0].id}</p>
              <p className="text-sm text-ink-soft">Status: {formatStatus(payments[0].status)}</p>
            </div>
          ) : null}

          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href="/my-bookings"
              className="rounded-2xl bg-brand-600 px-6 py-3 font-semibold text-white shadow-glow transition hover:bg-brand-700"
            >
              View bookings
            </Link>
            <Link
              href="/flights"
              className="rounded-2xl border border-sand-line px-6 py-3 font-semibold text-ink-soft transition hover:border-brand-300 hover:text-brand-700"
            >
              Browse more flights
            </Link>
          </div>
        </div>
      </div>
    </ProtectedRoute>
  );
}
