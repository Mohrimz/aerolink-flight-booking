'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import ProtectedRoute from '@/components/ProtectedRoute';
import LoadingSpinner from '@/components/LoadingSpinner';
import { checkInBaggage, checkInBooking, cancelBooking, getBookingBaggage, getBookingById, getNotificationsByEmail } from '@/lib/api';
import { formatCurrency, formatFlightTime, getApiErrorMessage } from '@/lib/utils';
import toast from 'react-hot-toast';

const inputClass =
  'min-h-[52px] w-full rounded-2xl border border-sand-line bg-white px-4 py-3 text-base outline-none transition focus:border-brand-400 focus:ring-4 focus:ring-brand-100';

export default function BookingDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const bookingId = params.id;

  const [booking, setBooking] = useState(null);
  const [baggage, setBaggage] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');
  const [baggageForm, setBaggageForm] = useState({
    weightKg: '',
    baggageType: 'CHECKED',
    currentLocation: 'Check-in Counter',
  });

  useEffect(() => {
    const fetchBooking = async () => {
      try {
        const bookingResponse = await getBookingById(bookingId);
        setBooking(bookingResponse);

        const [baggageResponse, notificationResponse] = await Promise.all([
          getBookingBaggage(bookingId),
          getNotificationsByEmail(bookingResponse.passenger_email || bookingResponse.passengerEmail),
        ]);

        setBaggage(baggageResponse);
        setNotifications(notificationResponse.filter((item) => item.related_booking_id === bookingId || item.relatedBookingId === bookingId || item.booking_id === bookingId));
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

  const handleBaggageChange = (event) => {
    const { name, value } = event.target;
    setBaggageForm((current) => ({ ...current, [name]: value }));
  };

  const handleCheckIn = async () => {
    setActionLoading(true);

    try {
      await checkInBooking(bookingId);
      toast.success('Passenger checked in');
      router.refresh();
    } catch (actionError) {
      toast.error(getApiErrorMessage(actionError));
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancel = async () => {
    if (!window.confirm('Cancel this booking?')) {
      return;
    }

    setActionLoading(true);

    try {
      await cancelBooking(bookingId);
      toast.success('Booking cancelled');
      router.push('/my-bookings');
    } catch (actionError) {
      toast.error(getApiErrorMessage(actionError));
    } finally {
      setActionLoading(false);
    }
  };

  const handleBaggageSubmit = async (event) => {
    event.preventDefault();
    setActionLoading(true);

    try {
      await checkInBaggage(bookingId, {
        weightKg: Number(baggageForm.weightKg),
        baggageType: baggageForm.baggageType,
        currentLocation: baggageForm.currentLocation,
      });

      toast.success('Baggage checked in');
      const baggageResponse = await getBookingBaggage(bookingId);
      setBaggage(baggageResponse);
      setBaggageForm((current) => ({ ...current, weightKg: '' }));
    } catch (actionError) {
      toast.error(getApiErrorMessage(actionError));
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4 py-10">
        <LoadingSpinner label="Loading booking details" />
      </div>
    );
  }

  if (error) {
    return <div className="mx-auto max-w-3xl px-4 py-12 text-red-700">{error}</div>;
  }

  return (
    <ProtectedRoute>
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <div className="mb-8 rounded-3xl border border-sand-line bg-white p-6 shadow-card">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-brand-600">Booking details</p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink">Booking {booking?.id}</h1>
          <p className="mt-2 text-ink-soft">
            {booking?.flight_number} • {booking?.passenger_name}
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          <section className="space-y-6">
            <div className="rounded-3xl border border-sand-line bg-white p-6 shadow-card">
              <h2 className="font-display text-xl font-semibold text-ink">Booking summary</h2>
              <dl className="mt-6 grid gap-4 sm:grid-cols-2">
                <div>
                  <dt className="text-sm font-semibold text-ink">Status</dt>
                  <dd className="mt-1 text-ink-soft">{booking?.status}</dd>
                </div>
                <div>
                  <dt className="text-sm font-semibold text-ink">Seat</dt>
                  <dd className="mt-1 text-ink-soft">{booking?.seat_number}</dd>
                </div>
                <div>
                  <dt className="text-sm font-semibold text-ink">Email</dt>
                  <dd className="mt-1 text-ink-soft">{booking?.passenger_email}</dd>
                </div>
                <div>
                  <dt className="text-sm font-semibold text-ink">Amount</dt>
                  <dd className="mt-1 text-ink-soft">{formatCurrency(booking?.total_amount, booking?.currency)}</dd>
                </div>
                <div>
                  <dt className="text-sm font-semibold text-ink">Booked at</dt>
                  <dd className="mt-1 text-ink-soft">{formatFlightTime(booking?.booked_at || booking?.created_at)}</dd>
                </div>
              </dl>

              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={handleCheckIn}
                  disabled={actionLoading || booking?.status !== 'CONFIRMED'}
                  className="min-h-[48px] rounded-2xl bg-brand-600 px-5 py-3 font-semibold text-white shadow-glow transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Check in
                </button>
                <button
                  type="button"
                  onClick={handleCancel}
                  disabled={actionLoading || booking?.status === 'CANCELLED'}
                  className="min-h-[48px] rounded-2xl border border-red-200 px-5 py-3 font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Cancel booking
                </button>
              </div>
            </div>

            <div className="rounded-3xl border border-sand-line bg-white p-6 shadow-card">
              <h2 className="font-display text-xl font-semibold text-ink">Baggage check-in</h2>
              <form onSubmit={handleBaggageSubmit} className="mt-6 grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-ink">Weight (kg)</label>
                  <input type="number" name="weightKg" value={baggageForm.weightKg} onChange={handleBaggageChange} className={inputClass} />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-ink">Baggage type</label>
                  <select name="baggageType" value={baggageForm.baggageType} onChange={handleBaggageChange} className={inputClass}>
                    <option value="CHECKED">CHECKED</option>
                    <option value="CARRY_ON">CARRY_ON</option>
                    <option value="OVERSIZED">OVERSIZED</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-2 block text-sm font-semibold text-ink">Current location</label>
                  <input type="text" name="currentLocation" value={baggageForm.currentLocation} onChange={handleBaggageChange} className={inputClass} />
                </div>

                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    disabled={actionLoading}
                    className="inline-flex min-h-[52px] w-full items-center justify-center rounded-2xl bg-emerald-600 px-4 py-3 font-semibold text-white shadow-card transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {actionLoading ? 'Saving…' : 'Check in baggage'}
                  </button>
                </div>
              </form>
            </div>
          </section>

          <aside className="space-y-6">
            <div className="rounded-3xl border border-sand-line bg-white p-6 shadow-card">
              <h2 className="font-display text-xl font-semibold text-ink">Checked baggage</h2>
              <div className="mt-4 space-y-3">
                {baggage.length > 0 ? baggage.map((item) => (
                  <div key={item.id || item.tag_id} className="rounded-2xl bg-sand-deep p-4 text-sm text-ink-soft">
                    <p className="font-semibold text-ink">{item.tag_id}</p>
                    <p>Type: {item.baggage_type}</p>
                    <p>Status: {item.status}</p>
                  </div>
                )) : <p className="text-sm text-ink-muted">No baggage recorded yet.</p>}
              </div>
            </div>

            <div className="rounded-3xl border border-sand-line bg-white p-6 shadow-card">
              <h2 className="font-display text-xl font-semibold text-ink">Notifications</h2>
              <div className="mt-4 space-y-3">
                {notifications.length > 0 ? notifications.map((item) => (
                  <div key={item.id} className="rounded-2xl bg-sand-deep p-4 text-sm text-ink-soft">
                    <p className="font-semibold text-ink">{item.event_type || item.eventType}</p>
                    <p>{item.message}</p>
                  </div>
                )) : <p className="text-sm text-ink-muted">No notifications found for this booking.</p>}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </ProtectedRoute>
  );
}
