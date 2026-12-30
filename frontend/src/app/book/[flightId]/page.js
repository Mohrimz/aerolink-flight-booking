'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import ProtectedRoute from '@/components/ProtectedRoute';
import LoadingSpinner from '@/components/LoadingSpinner';
import { useAuth } from 'react-oidc-context';
import { createBooking, getBookings, getFlightById, getFlightSeats } from '@/lib/api';
import { formatCurrency, formatFlightTime, getApiErrorMessage } from '@/lib/utils';

// Build the full cabin and flag which seats are reserved (taken) vs open.
// Actually-booked seat numbers (from existing bookings) are always reserved.
// The API's available count is then used to pad remaining occupancy with a
// deterministic spread, so the map reflects how full the flight is.
function generateSeatMap(totalSeats, availableSeats, takenSeats = []) {
  const seatLetters = ['A', 'B', 'C', 'D', 'E', 'F'];
  const total = Math.max(0, Number(totalSeats) || 0);
  const available = Math.max(0, Math.min(total, Number(availableSeats) || 0));
  const occupied = total - available;

  const seats = [];
  const rows = Math.max(1, Math.ceil(total / seatLetters.length));
  for (let row = 1; row <= rows && seats.length < total; row += 1) {
    for (const letter of seatLetters) {
      if (seats.length >= total) break;
      seats.push(`${row}${letter}`);
    }
  }

  // Real booked seats are ALWAYS reserved.
  const reserved = new Set(takenSeats.filter(Boolean));

  // Pad with deterministically spread seats so the map reflects total occupancy.
  if (occupied > reserved.size && total > 0) {
    const stride = Math.max(1, Math.floor(total / occupied));
    for (let i = 0; i < total && reserved.size < occupied; i += 1) {
      reserved.add(seats[(i * stride) % total]);
    }
    // Guarantee the occupied count is reached even if the stride pattern repeats.
    for (let i = 0; i < total && reserved.size < occupied; i += 1) {
      reserved.add(seats[i]);
    }
  }

  return seats.map((seat) => ({ seat, reserved: reserved.has(seat) }));
}

const inputClass =
  'min-h-[52px] w-full rounded-2xl border border-sand-line bg-white px-4 py-3 text-base outline-none transition focus:border-brand-400 focus:ring-4 focus:ring-brand-100';

export default function BookFlightPage() {
  const params = useParams();
  const router = useRouter();
  const auth = useAuth();
  const flightId = params.flightId;

  const [flight, setFlight] = useState(null);
  const [seatInfo, setSeatInfo] = useState(null);
  const [flightBookings, setFlightBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [selectedSeat, setSelectedSeat] = useState('');
  const [formData, setFormData] = useState({
    passengerName: '',
    passengerEmail: '',
    passengerPhone: '',
  });

  useEffect(() => {
    const fetchFlight = async () => {
      try {
        const [flightRes, seatsRes, bookingsRes] = await Promise.allSettled([
          getFlightById(flightId),
          getFlightSeats(flightId),
          getBookings({ flightId }),
        ]);

        if (flightRes.status === 'fulfilled') setFlight(flightRes.value);
        else throw flightRes.reason;

        if (seatsRes.status === 'fulfilled') setSeatInfo(seatsRes.value);
        // Booked seats are a best-effort enhancement; ignore if unavailable.
        if (bookingsRes.status === 'fulfilled') setFlightBookings(bookingsRes.value || []);
      } catch (fetchError) {
        const message = getApiErrorMessage(fetchError);
        setError(message);
        toast.error(message);
      } finally {
        setLoading(false);
      }
    };

    fetchFlight();
  }, [flightId]);

  useEffect(() => {
    const profile = auth.user?.profile;
    if (profile) {
      // Cognito ID-token claims (openid/profile scope). Never fall back to email
      // for the name — the backend rejects non-letter passenger names.
      const fullName = [profile.given_name, profile.family_name].filter(Boolean).join(' ') || profile.name || '';
      setFormData({
        passengerName: fullName,
        passengerEmail: profile.email || '',
        passengerPhone: profile.phone_number || '',
      });
    }
  }, [auth.user]);

  const takenSeats = useMemo(
    () =>
      (flightBookings || [])
        .filter((b) => (b.status || '').toUpperCase() !== 'CANCELLED')
        .map((b) => b.seat_number || b.seatNumber)
        .filter(Boolean),
    [flightBookings]
  );

  const seatMap = useMemo(() => {
    const totalSeats = seatInfo?.totalSeats || seatInfo?.total_seats || flight?.total_seats || 0;
    const availableSeats = seatInfo?.availableSeats || seatInfo?.available_seats || flight?.available_seats || 0;
    return generateSeatMap(totalSeats, availableSeats, takenSeats);
  }, [flight, seatInfo, takenSeats]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    // Mirror the booking-service validation rules so users get clear feedback.
    if (!/^[a-zA-Z\s\-'.]{2,200}$/.test(formData.passengerName.trim())) {
      toast.error('Passenger name can only contain letters, spaces, hyphens, apostrophes and periods.');
      return;
    }

    if (!/[^\s@]+@[^\s@]+\.[^\s@]+/.test(formData.passengerEmail.trim())) {
      toast.error('Enter a valid passenger email address.');
      return;
    }

    if (!selectedSeat) {
      toast.error('Please choose a seat');
      return;
    }

    setSubmitting(true);

    try {
      const response = await createBooking({
        flightId,
        passengerName: formData.passengerName.trim(),
        passengerEmail: formData.passengerEmail.trim(),
        passengerPhone: formData.passengerPhone.trim() || undefined,
        seatNumber: selectedSeat,
      });

      const bookingId = response.booking?.id || response.bookingId || response.id;
      toast.success('Booking confirmed');
      router.push(`/payment/${bookingId}`);
    } catch (submitError) {
      toast.error(getApiErrorMessage(submitError));

      // Someone else took the seat in the meantime: show it as reserved and ask again.
      if (submitError.response?.status === 409) {
        setSelectedSeat('');
        setFlightBookings(await getBookings({ flightId }).catch(() => flightBookings));
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4 py-10">
        <LoadingSpinner label="Loading flight details" />
      </div>
    );
  }

  if (error) {
    return <div className="mx-auto max-w-3xl px-4 py-12 text-red-700">{error}</div>;
  }

  return (
    <ProtectedRoute>
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <div className="mb-8 rounded-3xl border border-sand-line bg-white p-6 shadow-card">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-brand-600">Book flight</p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink">
            {flight?.airline || 'AeroLink flight'}
          </h1>
          <p className="mt-2 text-ink-soft">
            {flight?.origin_city || flight?.origin} → {flight?.destination_city || flight?.destination}
          </p>
          <p className="mt-2 text-sm text-ink-muted">
            Departure {formatFlightTime(flight?.departure_time)} • {formatCurrency(flight?.price, flight?.currency)}
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          <form onSubmit={handleSubmit} className="rounded-3xl border border-sand-line bg-white p-6 shadow-card">
            <h2 className="font-display text-xl font-semibold text-ink">Passenger details</h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-2 block text-sm font-semibold text-ink">Passenger name</label>
                <input
                  type="text"
                  name="passengerName"
                  value={formData.passengerName}
                  onChange={handleChange}
                  placeholder="e.g. Jane Doe"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-ink">Email</label>
                <input
                  type="email"
                  name="passengerEmail"
                  value={formData.passengerEmail}
                  onChange={handleChange}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-ink">Phone</label>
                <input
                  type="text"
                  name="passengerPhone"
                  value={formData.passengerPhone}
                  onChange={handleChange}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="mt-6">
              <h2 className="font-display text-xl font-semibold text-ink">Seat selection</h2>

              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-ink-muted">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3.5 w-3.5 rounded border border-emerald-300 bg-emerald-50" /> Available
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3.5 w-3.5 rounded bg-brand-600" /> Selected
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3.5 w-3.5 rounded bg-ink/15" /> Reserved
                </span>
              </div>

              <div className="mt-4 grid max-h-[320px] grid-cols-4 gap-2 overflow-y-auto sm:grid-cols-6 lg:grid-cols-6">
                {seatMap.map(({ seat, reserved }) => {
                  const active = seat === selectedSeat;
                  return (
                    <button
                      key={seat}
                      type="button"
                      disabled={reserved}
                      aria-disabled={reserved}
                      title={reserved ? 'Reserved' : 'Available'}
                      onClick={() => !reserved && setSelectedSeat(seat)}
                      className={`min-h-[44px] rounded-xl border px-3 py-2 text-sm font-semibold transition ${
                        reserved
                          ? 'cursor-not-allowed border-sand-line bg-ink/10 text-ink-muted line-through'
                          : active
                            ? 'border-brand-600 bg-brand-600 text-white shadow-glow'
                            : 'border-emerald-300 bg-emerald-50 text-emerald-700 hover:border-emerald-400 hover:bg-emerald-100'
                      }`}
                    >
                      {seat}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-6 inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-brand-600 px-4 py-3 font-semibold text-white shadow-glow transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  Creating booking…
                </>
              ) : (
                'Confirm booking'
              )}
            </button>
          </form>

          <aside className="rounded-3xl border border-sand-line bg-white p-6 shadow-card">
            <h2 className="font-display text-xl font-semibold text-ink">Flight summary</h2>
            <dl className="mt-6 space-y-4 text-sm text-ink-soft">
              <div>
                <dt className="font-semibold text-ink">Flight number</dt>
                <dd className="mt-1">{flight?.flight_number}</dd>
              </div>
              <div>
                <dt className="font-semibold text-ink">Aircraft</dt>
                <dd className="mt-1">{flight?.aircraft}</dd>
              </div>
              <div>
                <dt className="font-semibold text-ink">Available seats</dt>
                <dd className="mt-1">
                  {seatInfo?.availableSeats || seatInfo?.available_seats || flight?.available_seats}
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-ink">Selected seat</dt>
                <dd className="mt-1">{selectedSeat || 'Choose a seat to continue'}</dd>
              </div>
            </dl>

            <div className="mt-6 flex items-center justify-between rounded-2xl bg-ink px-5 py-4 text-white">
              <span className="text-sm font-medium text-white/70">Total amount</span>
              <span className="font-display text-2xl font-semibold">
                {formatCurrency(flight?.price, flight?.currency)}
              </span>
            </div>
          </aside>
        </div>
      </div>
    </ProtectedRoute>
  );
}
