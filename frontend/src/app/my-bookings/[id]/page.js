'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import ProtectedRoute from '@/components/ProtectedRoute';
import LoadingSpinner from '@/components/LoadingSpinner';
import { checkInBooking, cancelBooking, getBookingBaggage, getBookingById, getNotificationsByEmail } from '@/lib/api';
import { formatCurrency, formatFlightTime, formatStatus, getApiErrorMessage } from '@/lib/utils';
import toast from 'react-hot-toast';
import { RefreshCcw } from 'lucide-react';

function baggageBadgeClass(status) {
  switch (status) {
    case 'COLLECTED':
    case 'ARRIVED':
      return 'bg-emerald-50 text-emerald-700';
    case 'LOADED':
    case 'IN_TRANSIT':
      return 'bg-brand-50 text-brand-700';
    case 'CHECKED_IN':
    case 'SECURITY_SCAN':
      return 'bg-amber-50 text-amber-700';
    case 'LOST':
      return 'bg-red-50 text-red-700';
    default:
      return 'bg-sand-deep text-ink-soft';
  }
}

export default function BookingDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const bookingId = params.id;

  const [booking, setBooking] = useState(null);
  const [baggage, setBaggage] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [baggageRefreshing, setBaggageRefreshing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchBooking = async () => {
      try {
        const bookingResponse = await getBookingById(bookingId);
        setBooking(bookingResponse);

        // Independent fetches: a notifications outage must not hide baggage status.
        const [baggageRes, notificationRes] = await Promise.allSettled([
          getBookingBaggage(bookingId),
          getNotificationsByEmail(bookingResponse.passenger_email || bookingResponse.passengerEmail),
        ]);

        if (baggageRes.status === 'fulfilled') setBaggage(baggageRes.value || []);
        if (notificationRes.status === 'fulfilled') {
          setNotifications(
            (notificationRes.value || []).filter(
              (item) =>
                item.related_booking_id === bookingId ||
                item.relatedBookingId === bookingId ||
                item.booking_id === bookingId
            )
          );
        }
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

  const handleCheckIn = async () => {
    setActionLoading(true);

    try {
      await checkInBooking(bookingId);
      setBooking(await getBookingById(bookingId));
      toast.success('Passenger checked in');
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

  const refreshBaggage = async () => {
    setBaggageRefreshing(true);
    try {
      const list = await getBookingBaggage(bookingId);
      setBaggage(list || []);
    } catch (refreshError) {
      toast.error(getApiErrorMessage(refreshError));
    } finally {
      setBaggageRefreshing(false);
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
                  <dd className="mt-1 text-ink-soft">{formatStatus(booking?.status)}</dd>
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
          </section>

          <aside className="space-y-6">
            <div className="rounded-3xl border border-sand-line bg-white p-6 shadow-card">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-xl font-semibold text-ink">Checked baggage</h2>
                <button
                  type="button"
                  onClick={refreshBaggage}
                  disabled={baggageRefreshing}
                  className="inline-flex items-center gap-1.5 rounded-full border border-sand-line px-3 py-1.5 text-xs font-semibold text-ink-soft transition hover:bg-sand-deep disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <RefreshCcw className={`h-3.5 w-3.5 ${baggageRefreshing ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>
              <p className="mt-1 text-xs text-ink-muted">
                Bags are registered by our agents; the status updates as your bag moves through the airport.
              </p>
              <div className="mt-4 space-y-3">
                {baggage.length > 0 ? (
                  baggage.map((item) => (
                    <div key={item.id || item.tag_id} className="rounded-2xl bg-sand-deep p-4 text-sm text-ink-soft">
                      <div className="flex items-center justify-between gap-3">
                        <p className="font-semibold text-ink">{item.tag_id}</p>
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-semibold ${baggageBadgeClass(item.status)}`}
                        >
                          {formatStatus(item.status)}
                        </span>
                      </div>
                      <p className="mt-1">
                        Type: {formatStatus(item.baggage_type)}
                        {item.weight_kg ? ` • ${item.weight_kg} kg` : ''}
                      </p>
                      {item.current_location ? (
                        <p className="mt-0.5 text-xs text-ink-muted">Location: {item.current_location}</p>
                      ) : null}
                      {item.last_scanned_at ? (
                        <p className="text-xs text-ink-muted">Updated: {formatFlightTime(item.last_scanned_at)}</p>
                      ) : null}
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-ink-muted">No baggage recorded yet.</p>
                )}
              </div>
            </div>

            <div className="rounded-3xl border border-sand-line bg-white p-6 shadow-card">
              <h2 className="font-display text-xl font-semibold text-ink">Notifications</h2>
              <div className="mt-4 space-y-3">
                {notifications.length > 0 ? (
                  notifications.map((item) => (
                    <div key={item.id} className="rounded-2xl bg-sand-deep p-4 text-sm text-ink-soft">
                      <p className="font-semibold text-ink">{item.subject || item.event_type}</p>
                      <p className="mt-1 whitespace-pre-line">{item.body}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-ink-muted">No notifications found for this booking.</p>
                )}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </ProtectedRoute>
  );
}
