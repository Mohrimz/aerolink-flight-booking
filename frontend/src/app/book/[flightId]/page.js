'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import ProtectedRoute from '@/components/ProtectedRoute';
import LoadingSpinner from '@/components/LoadingSpinner';
import { useAuth } from '@/contexts/AuthContext';
import { createBooking, getFlightById, getFlightSeats } from '@/lib/api';
import { formatCurrency, formatFlightTime, getApiErrorMessage } from '@/lib/utils';

function generateSeatOptions(totalSeats, availableSeats) {
  const seatRows = Math.max(1, Math.ceil(totalSeats / 6));
  const seatLetters = ['A', 'B', 'C', 'D', 'E', 'F'];
  const seats = [];

  for (let row = 1; row <= seatRows && seats.length < availableSeats; row += 1) {
    for (const seatLetter of seatLetters) {
      if (seats.length >= availableSeats) {
        break;
      }

      seats.push(`${row}${seatLetter}`);
    }
  }

  return seats;
}

const inputClass =
  'min-h-[52px] w-full rounded-2xl border border-sand-line bg-white px-4 py-3 text-base outline-none transition focus:border-brand-400 focus:ring-4 focus:ring-brand-100';

export default function BookFlightPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const flightId = params.flightId;

  const [flight, setFlight] = useState(null);
  const [seatInfo, setSeatInfo] = useState(null);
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
        const [flightResponse, seatsResponse] = await Promise.all([
          getFlightById(flightId),
          getFlightSeats(flightId),
        ]);

        setFlight(flightResponse);
        setSeatInfo(seatsResponse);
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
    if (user) {
      // The user object can be camelCase (from login) or snake_case (from /me),
      // so check both. Never fall back to email — it isn't a valid name.
      const fullName = [user.first_name || user.firstName, user.last_name || user.lastName]
        .filter(Boolean)
        .join(' ');
      setFormData({
        passengerName: fullName,
        passengerEmail: user.email || '',
        passengerPhone: user.phone || '',
      });
    }
  }, [user]);

  const seatOptions = useMemo(() => {
    const totalSeats = seatInfo?.totalSeats || seatInfo?.total_seats || flight?.total_seats || 0;
    const availableSeats = seatInfo?.availableSeats || seatInfo?.available_seats || flight?.available_seats || 0;
    return generateSeatOptions(totalSeats, availableSeats || 1);
  }, [flight, seatInfo]);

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
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink">{flight?.airline || 'AeroLink flight'}</h1>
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
                <input type="text" name="passengerName" value={formData.passengerName} onChange={handleChange} placeholder="e.g. Jane Doe" className={inputClass} />
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-ink">Email</label>
                <input type="email" name="passengerEmail" value={formData.passengerEmail} onChange={handleChange} className={inputClass} />
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-ink">Phone</label>
                <input type="text" name="passengerPhone" value={formData.passengerPhone} onChange={handleChange} className={inputClass} />
              </div>
            </div>

            <div className="mt-6">
              <h2 className="font-display text-xl font-semibold text-ink">Seat selection</h2>
              <div className="mt-4 grid max-h-[320px] grid-cols-4 gap-2 overflow-y-auto sm:grid-cols-6 lg:grid-cols-6">
                {seatOptions.map((seat) => {
                  const active = seat === selectedSeat;
                  return (
                    <button
                      key={seat}
                      type="button"
                      onClick={() => setSelectedSeat(seat)}
                      className={`min-h-[44px] rounded-xl border px-3 py-2 text-sm font-semibold transition ${
                        active
                          ? 'border-brand-600 bg-brand-600 text-white shadow-glow'
                          : 'border-sand-line bg-sand-deep text-ink-soft hover:border-brand-300 hover:bg-brand-50'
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
                <dd className="mt-1">{seatInfo?.availableSeats || seatInfo?.available_seats || flight?.available_seats}</dd>
              </div>
              <div>
                <dt className="font-semibold text-ink">Selected seat</dt>
                <dd className="mt-1">{selectedSeat || 'Choose a seat to continue'}</dd>
              </div>
            </dl>

            <div className="mt-6 flex items-center justify-between rounded-2xl bg-ink px-5 py-4 text-white">
              <span className="text-sm font-medium text-white/70">Total amount</span>
              <span className="font-display text-2xl font-semibold">{formatCurrency(flight?.price, flight?.currency)}</span>
            </div>
          </aside>
        </div>
      </div>
    </ProtectedRoute>
  );
}
