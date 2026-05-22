'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import ProtectedRoute from '@/components/ProtectedRoute';
import LoadingSpinner from '@/components/LoadingSpinner';
import { getBookingById, getPaymentsByBooking } from '@/lib/api';
import { formatCurrency, formatFlightTime, getApiErrorMessage } from '@/lib/utils';
import toast from 'react-hot-toast';

export default function ConfirmationBookingPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const bookingId = params.bookingId;

  const [booking, setBooking] = useState(null);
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

        setBooking(bookingResponse);
        setPayments(paymentResponse);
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
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mb-4 text-5xl">✅</div>
          <h1 className="text-3xl font-semibold text-slate-950">Booking Confirmed</h1>
          <p className="mt-3 text-slate-600">Your booking and payment have been processed successfully.</p>

          <div className="mt-8 grid gap-4 rounded-2xl bg-sky-50 p-5 text-left sm:grid-cols-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-700">Booking ID</p>
              <p className="mt-1 font-semibold text-slate-900">{booking?.id}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-700">Flight</p>
              <p className="mt-1 font-semibold text-slate-900">{booking?.flight_number}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-700">Seat</p>
              <p className="mt-1 font-semibold text-slate-900">{booking?.seat_number}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-700">Amount</p>
              <p className="mt-1 font-semibold text-slate-900">{formatCurrency(booking?.total_amount, booking?.currency)}</p>
            </div>
          </div>

          <div className="mt-6 text-sm text-slate-600">
            Departure: {formatFlightTime(booking?.departure_time || searchParams.get('departureTime'))}
          </div>

          {payments.length > 0 ? (
            <div className="mt-8 rounded-2xl border border-slate-200 p-5 text-left">
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-500">Payment record</p>
              <p className="mt-2 text-sm text-slate-700">Payment ID: {payments[0].id}</p>
              <p className="text-sm text-slate-700">Status: {payments[0].status}</p>
            </div>
          ) : null}

          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href="/my-bookings" className="rounded-xl bg-sky-600 px-6 py-3 font-semibold text-white transition hover:bg-sky-500">
              View bookings
            </Link>
            <Link href="/" className="rounded-xl border border-slate-200 px-6 py-3 font-semibold text-slate-700 transition hover:border-sky-200 hover:text-sky-700">
              Back home
            </Link>
          </div>
        </div>
      </div>
    </ProtectedRoute>
  );
}