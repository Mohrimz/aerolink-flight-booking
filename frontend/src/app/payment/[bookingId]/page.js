'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import ProtectedRoute from '@/components/ProtectedRoute';
import LoadingSpinner from '@/components/LoadingSpinner';
import toast from 'react-hot-toast';
import { getBookingById, processPayment } from '@/lib/api';
import { formatCurrency, getApiErrorMessage } from '@/lib/utils';

function isValidCardNumber(value) {
  return /^\d{16}$/.test(value.replace(/\s+/g, ''));
}

export default function PaymentBookingPage() {
  const params = useParams();
  const router = useRouter();
  const bookingId = params.bookingId;

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    cardNumber: '4242 4242 4242 4242',
    cardHolder: '',
    cardExpiry: '',
    cardCvv: '',
    idempotencyKey: '',
  });

  useEffect(() => {
    const fetchBooking = async () => {
      try {
        const bookingResponse = await getBookingById(bookingId);
        setBooking(bookingResponse);
        setFormData((current) => ({
          ...current,
          cardHolder: bookingResponse.passenger_name || bookingResponse.passengerName || '',
        }));
      } catch (fetchError) {
        const message = getApiErrorMessage(fetchError);
        setError(message);
        toast.error(message);
      } finally {
        setLoading(false);
      }
    };

    fetchBooking();
  }, [bookingId]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!isValidCardNumber(formData.cardNumber)) {
      toast.error('Enter a valid 16-digit card number');
      return;
    }

    if (!formData.cardHolder.trim() || !formData.cardExpiry.trim() || !formData.cardCvv.trim()) {
      toast.error('Complete all card details');
      return;
    }

    setSubmitting(true);

    try {
      const response = await processPayment({
        bookingId,
        amount: booking.total_amount || booking.totalAmount || booking.amount,
        currency: booking.currency || 'USD',
        cardNumber: formData.cardNumber,
        cardHolder: formData.cardHolder.trim(),
        cardExpiry: formData.cardExpiry.trim(),
        cardCvv: formData.cardCvv.trim(),
        idempotencyKey: formData.idempotencyKey.trim() || undefined,
      });

      const paymentId = response.payment?.id || response.id;
      toast.success('Payment completed');
      router.push(`/confirmation/${bookingId}?paymentId=${paymentId}`);
    } catch (submitError) {
      toast.error(getApiErrorMessage(submitError));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4 py-10">
        <LoadingSpinner label="Loading booking" />
      </div>
    );
  }

  if (error) {
    return <div className="mx-auto max-w-3xl px-4 py-12 text-red-700">{error}</div>;
  }

  return (
    <ProtectedRoute>
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-sm font-semibold uppercase tracking-[0.24em] text-sky-700">Payment</p>
          <h1 className="mt-2 text-3xl font-semibold text-slate-950">Pay for booking {booking?.id}</h1>
          <p className="mt-2 text-slate-600">
            {booking?.flight_number} • {formatCurrency(booking?.total_amount, booking?.currency)}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-xl font-semibold text-slate-950">Card details</h2>
            <div className="mt-6 space-y-4">
              <div>
                <label className="mb-2 block font-semibold text-slate-700">Card number</label>
                <input
                  type="text"
                  name="cardNumber"
                  value={formData.cardNumber}
                  onChange={handleChange}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-100"
                />
              </div>
              <div>
                <label className="mb-2 block font-semibold text-slate-700">Card holder</label>
                <input
                  type="text"
                  name="cardHolder"
                  value={formData.cardHolder}
                  onChange={handleChange}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-100"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block font-semibold text-slate-700">Expiry</label>
                  <input
                    type="text"
                    name="cardExpiry"
                    value={formData.cardExpiry}
                    onChange={handleChange}
                    placeholder="12/28"
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-100"
                  />
                </div>
                <div>
                  <label className="mb-2 block font-semibold text-slate-700">CVV</label>
                  <input
                    type="text"
                    name="cardCvv"
                    value={formData.cardCvv}
                    onChange={handleChange}
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-100"
                  />
                </div>
              </div>
              <div>
                <label className="mb-2 block font-semibold text-slate-700">Idempotency key</label>
                <input
                  type="text"
                  name="idempotencyKey"
                  value={formData.idempotencyKey}
                  onChange={handleChange}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-100"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-emerald-600 px-4 py-3 font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:bg-emerald-300"
            >
              {submitting ? 'Processing payment...' : 'Pay now'}
            </button>
          </div>

          <aside className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-xl font-semibold text-slate-950">Payment summary</h2>
            <dl className="mt-6 space-y-4 text-sm text-slate-600">
              <div>
                <dt className="font-semibold text-slate-700">Passenger</dt>
                <dd className="mt-1">{booking?.passenger_name}</dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-700">Seat</dt>
                <dd className="mt-1">{booking?.seat_number}</dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-700">Amount</dt>
                <dd className="mt-1">{formatCurrency(booking?.total_amount, booking?.currency)}</dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-700">Booking status</dt>
                <dd className="mt-1">{booking?.status}</dd>
              </div>
            </dl>
            <div className="mt-6 rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">
              Test cards: 4242 4242 4242 4242 succeeds, 4000 0000 0000 0002 declines.
            </div>
          </aside>
        </form>
      </div>
    </ProtectedRoute>
  );
}