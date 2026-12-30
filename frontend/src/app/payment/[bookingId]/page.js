'use client';

import { useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { CheckCircle2, CreditCard, Lock, XCircle } from 'lucide-react';
import ProtectedRoute from '@/components/ProtectedRoute';
import LoadingSpinner from '@/components/LoadingSpinner';
import toast from 'react-hot-toast';
import { getBookingById, processPayment } from '@/lib/api';
import { formatCurrency, formatStatus, getApiErrorMessage } from '@/lib/utils';

// Demo cards understood by the payment service sandbox.
const DEMO_CARDS = [
  {
    id: 'success',
    title: 'Successful payment',
    description: 'This card is approved and confirms your booking.',
    number: '4242 4242 4242 4242',
    expiry: '12/28',
    cvv: '123',
    brand: 'Visa',
    tone: 'success',
  },
  {
    id: 'decline',
    title: 'Declined payment',
    description: 'This card is rejected — use it to test a failed payment.',
    number: '4000 0000 0000 0002',
    expiry: '12/28',
    cvv: '123',
    brand: 'Visa',
    tone: 'decline',
  },
];

export default function PaymentBookingPage() {
  const params = useParams();
  const router = useRouter();
  const bookingId = params.bookingId;

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [selectedCardId, setSelectedCardId] = useState('');
  const [showConfirm, setShowConfirm] = useState(false);
  // Identifies one payment attempt, so sending it twice cannot charge the card twice.
  const idempotencyKey = useRef(null);

  useEffect(() => {
    const fetchBooking = async () => {
      try {
        const bookingResponse = await getBookingById(bookingId);
        setBooking(bookingResponse);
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

  const handleSubmit = (event) => {
    event.preventDefault();

    if (!selectedCardId) {
      toast.error('Select a card to continue');
      return;
    }

    // Ask the user to confirm before completing the booking/payment.
    setShowConfirm(true);
  };

  const confirmAndPay = async () => {
    const card = DEMO_CARDS.find((item) => item.id === selectedCardId);
    if (!card) {
      toast.error('Select a card to continue');
      setShowConfirm(false);
      return;
    }

    const cardHolder = (booking?.passenger_name || booking?.passengerName || '').trim();

    setSubmitting(true);
    idempotencyKey.current = idempotencyKey.current || `${bookingId}-${Date.now()}`;

    try {
      const response = await processPayment({
        bookingId,
        amount: booking.total_amount || booking.totalAmount || booking.amount,
        currency: booking.currency || 'USD',
        cardNumber: card.number,
        cardHolder,
        cardExpiry: card.expiry,
        cardCvv: card.cvv,
        idempotencyKey: idempotencyKey.current,
      });

      const paymentId = response.payment?.id || response.id;
      toast.success('Payment completed');
      router.push(`/confirmation/${bookingId}?paymentId=${paymentId}`);
    } catch (submitError) {
      // Once the server has answered, the next try is a new attempt. Without an answer
      // the payment may have gone through, so the key is kept for the retry.
      if (submitError.response) {
        idempotencyKey.current = null;
      }
      toast.error(getApiErrorMessage(submitError));
      setShowConfirm(false);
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

  const selectedCard = DEMO_CARDS.find((item) => item.id === selectedCardId);
  const lastFour = selectedCard ? selectedCard.number.replace(/\s/g, '').slice(-4) : '';

  return (
    <ProtectedRoute>
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <div className="mb-8 rounded-3xl border border-sand-line bg-white p-6 shadow-card">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-brand-600">Payment</p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink">
            Pay for booking {booking?.id}
          </h1>
          <p className="mt-2 text-ink-soft">
            {booking?.flight_number} • {formatCurrency(booking?.total_amount, booking?.currency)}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-3xl border border-sand-line bg-white p-6 shadow-card">
            <h2 className="font-display text-xl font-semibold text-ink">Choose a payment card</h2>
            <p className="mt-1 text-sm text-ink-muted">Select one of the demo cards below to complete your booking.</p>

            <div className="mt-6 space-y-4">
              {DEMO_CARDS.map((card) => {
                const active = selectedCardId === card.id;
                const success = card.tone === 'success';
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => setSelectedCardId(card.id)}
                    aria-pressed={active}
                    className={`w-full rounded-2xl border p-5 text-left transition focus:outline-none focus:ring-4 ${
                      active
                        ? success
                          ? 'border-emerald-500 bg-emerald-50/60 ring-emerald-100'
                          : 'border-red-400 bg-red-50/60 ring-red-100'
                        : 'border-sand-line bg-white hover:border-brand-300 hover:bg-sand-deep focus:ring-brand-100'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-11 w-11 items-center justify-center rounded-2xl ${success ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}
                        >
                          {success ? <CheckCircle2 className="h-5 w-5" /> : <XCircle className="h-5 w-5" />}
                        </span>
                        <div>
                          <p className="font-semibold text-ink">{card.title}</p>
                          <p className="mt-0.5 text-sm text-ink-muted">{card.description}</p>
                        </div>
                      </div>
                      <span
                        className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                          active ? (success ? 'border-emerald-500' : 'border-red-400') : 'border-sand-line'
                        }`}
                      >
                        {active ? (
                          <span className={`h-2.5 w-2.5 rounded-full ${success ? 'bg-emerald-500' : 'bg-red-400'}`} />
                        ) : null}
                      </span>
                    </div>

                    <div className="mt-4 flex items-center justify-between rounded-xl bg-ink px-4 py-3 text-white">
                      <span className="inline-flex items-center gap-2 font-mono text-sm tracking-widest">
                        <CreditCard className="h-4 w-4 text-brand-300" />
                        {card.number}
                      </span>
                      <span className="text-xs uppercase tracking-[0.18em] text-white/70">
                        {card.brand} • {card.expiry}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-5 flex items-center gap-2 text-xs text-ink-muted">
              <Lock className="h-4 w-4" />
              Demo sandbox — no real card is charged.
            </div>

            <button
              type="submit"
              disabled={submitting || !selectedCardId}
              className="mt-6 inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 py-3 font-semibold text-white shadow-card transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  Processing payment…
                </>
              ) : (
                `Pay ${formatCurrency(booking?.total_amount, booking?.currency)}`
              )}
            </button>
          </div>

          <aside className="rounded-3xl border border-sand-line bg-white p-6 shadow-card">
            <h2 className="font-display text-xl font-semibold text-ink">Payment summary</h2>
            <dl className="mt-6 space-y-4 text-sm text-ink-soft">
              <div>
                <dt className="font-semibold text-ink">Passenger</dt>
                <dd className="mt-1">{booking?.passenger_name}</dd>
              </div>
              <div>
                <dt className="font-semibold text-ink">Seat</dt>
                <dd className="mt-1">{booking?.seat_number}</dd>
              </div>
              <div>
                <dt className="font-semibold text-ink">Amount</dt>
                <dd className="mt-1">{formatCurrency(booking?.total_amount, booking?.currency)}</dd>
              </div>
              <div>
                <dt className="font-semibold text-ink">Booking status</dt>
                <dd className="mt-1">{formatStatus(booking?.status)}</dd>
              </div>
            </dl>
            <div className="mt-6 rounded-2xl bg-sand-deep p-4 text-sm text-ink-muted">
              Pick the <span className="font-semibold text-emerald-700">Successful payment</span> card to confirm, or
              the <span className="font-semibold text-red-700">Declined payment</span> card to see a failed transaction.
            </div>
          </aside>
        </form>

        {showConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 px-4">
            <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-soft">
              <h3 className="font-display text-lg font-semibold text-ink">Confirm payment</h3>
              <p className="mt-1 text-sm text-ink-muted">Review the details and confirm to complete your booking.</p>

              <dl className="mt-5 space-y-3 text-sm">
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-ink-muted">Flight</dt>
                  <dd className="font-medium text-ink">{booking?.flight_number}</dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-ink-muted">Seat</dt>
                  <dd className="font-medium text-ink">{booking?.seat_number}</dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-ink-muted">Card</dt>
                  <dd className="font-medium text-ink">
                    {selectedCard ? `${selectedCard.brand} •••• ${lastFour}` : '—'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 border-t border-sand-line pt-3">
                  <dt className="text-ink-muted">Amount</dt>
                  <dd className="font-display text-lg font-semibold text-ink">
                    {formatCurrency(booking?.total_amount, booking?.currency)}
                  </dd>
                </div>
              </dl>

              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowConfirm(false)}
                  disabled={submitting}
                  className="min-h-[48px] flex-1 rounded-2xl border border-sand-line px-4 py-3 text-sm font-semibold text-ink-soft transition hover:bg-sand-deep disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={confirmAndPay}
                  disabled={submitting}
                  className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-card transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                      Processing…
                    </>
                  ) : (
                    'Confirm & pay'
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </ProtectedRoute>
  );
}
