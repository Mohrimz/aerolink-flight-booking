'use client';

import { useEffect, useMemo, useState } from 'react';
import AdminRoute from '@/components/AdminRoute';
import LoadingSpinner from '@/components/LoadingSpinner';
import {
  getAllFlights,
  getBookings,
  getUsers,
  getAllPayments,
  createFlight,
  updateFlight,
  deleteFlight,
  refundPayment,
  checkInBaggage,
  getBookingBaggage,
  updateBaggageStatus,
} from '@/lib/api';
import { formatCurrency, formatFlightTime, formatStatus, getApiErrorMessage } from '@/lib/utils';
import toast from 'react-hot-toast';
import {
  Plane,
  Ticket,
  Users,
  TrendingUp,
  Plus,
  Edit2,
  Trash2,
  RefreshCcw,
  CreditCard,
  RotateCcw,
  Luggage,
} from 'lucide-react';

function toLocalDatetimeInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const tzOffset = d.getTimezoneOffset() * 60000;
  const local = new Date(d - tzOffset);
  return local.toISOString().slice(0, 16);
}

const modalInputClass =
  'w-full min-h-[48px] rounded-2xl border border-sand-line bg-white px-3 py-2 outline-none transition focus:border-brand-400 focus:ring-4 focus:ring-brand-100';

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-ink">{label}</span>
      {children}
    </label>
  );
}

const BAGGAGE_STATUSES = ['CHECKED_IN', 'SECURITY_SCAN', 'LOADED', 'IN_TRANSIT', 'ARRIVED', 'COLLECTED', 'LOST'];

function statusBadgeClass(status) {
  switch (status) {
    case 'CONFIRMED':
    case 'COMPLETED':
      return 'bg-emerald-50 text-emerald-700';
    case 'CANCELLED':
    case 'FAILED':
      return 'bg-red-50 text-red-700';
    case 'CHECKED_IN':
      return 'bg-brand-50 text-brand-700';
    case 'PARTIALLY_REFUNDED':
      return 'bg-amber-50 text-amber-700';
    case 'REFUNDED':
      return 'bg-ink/10 text-ink-soft';
    default:
      return 'bg-sand-deep text-ink-soft';
  }
}

export default function AdminPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [flights, setFlights] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [payments, setPayments] = useState([]);
  const [users, setUsers] = useState([]); // null when the list is not available
  const [activeTab, setActiveTab] = useState('overview');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingFlight, setEditingFlight] = useState(null);

  // Baggage registration (staff/check-in-agent operation, ADMIN-only).
  const [baggageBooking, setBaggageBooking] = useState(null);
  const [baggageList, setBaggageList] = useState([]);
  const [baggageLoading, setBaggageLoading] = useState(false);
  const [baggageSubmitting, setBaggageSubmitting] = useState(false);
  const [baggageForm, setBaggageForm] = useState({
    weightKg: '',
    baggageType: 'CHECKED',
    currentLocation: 'Check-in Counter',
  });
  const [statusDraft, setStatusDraft] = useState({});

  const [form, setForm] = useState({
    flightNumber: '',
    aircraft: '',
    origin: '',
    destination: '',
    departureTime: '',
    arrivalTime: '',
    totalSeats: '',
    price: '',
  });

  const reloadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [flightsRes, bookingsRes, paymentsRes, usersRes] = await Promise.allSettled([
        getAllFlights(),
        getBookings(),
        getAllPayments(),
        getUsers(),
      ]);

      if (flightsRes.status === 'fulfilled') setFlights(flightsRes.value || []);
      else throw flightsRes.reason;

      if (bookingsRes.status === 'fulfilled') setBookings(bookingsRes.value || []);
      else throw bookingsRes.reason;

      if (paymentsRes.status === 'fulfilled') setPayments(paymentsRes.value || []);
      else setPayments([]);

      if (usersRes.status === 'fulfilled') setUsers(usersRes.value || []);
      else setUsers(null);
    } catch (fetchError) {
      const message = getApiErrorMessage(fetchError);
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    reloadData();
  }, []);

  const stats = useMemo(() => {
    const flightsCount = flights.length;
    const bookingsCount = bookings.length;
    const usersCount = users ? users.length : '–';
    // Money actually received: completed payments minus refunds
    const revenue = payments
      .filter((p) => p.status !== 'FAILED')
      .reduce((sum, p) => sum + Number(p.amount || 0) - Number(p.refunded_amount || 0), 0);
    return { flightsCount, bookingsCount, usersCount, revenue };
  }, [flights, bookings, payments, users]);

  const openCreateModal = () => {
    setEditingFlight(null);
    setForm({
      flightNumber: '',
      aircraft: '',
      origin: '',
      destination: '',
      departureTime: '',
      arrivalTime: '',
      totalSeats: '',
      price: '',
    });
    setIsModalOpen(true);
  };

  const openEditModal = (flight) => {
    setEditingFlight(flight);
    setForm({
      flightNumber: flight.flight_number,
      aircraft: flight.aircraft || '',
      origin: flight.origin || '',
      destination: flight.destination || '',
      departureTime: toLocalDatetimeInput(flight.departure_time),
      arrivalTime: toLocalDatetimeInput(flight.arrival_time),
      totalSeats: flight.total_seats || 0,
      price: flight.price || 0,
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingFlight) {
        const payload = {
          aircraft: form.aircraft,
          departureTime: new Date(form.departureTime).toISOString(),
          arrivalTime: new Date(form.arrivalTime).toISOString(),
          price: Number(form.price),
        };
        await updateFlight(editingFlight.id || editingFlight._id || editingFlight.flight_number, payload);
        toast.success('Flight updated');
      } else {
        const payload = {
          flightNumber: form.flightNumber,
          aircraft: form.aircraft,
          origin: form.origin,
          destination: form.destination,
          departureTime: new Date(form.departureTime).toISOString(),
          arrivalTime: new Date(form.arrivalTime).toISOString(),
          totalSeats: Number(form.totalSeats),
          price: Number(form.price),
        };
        await createFlight(payload);
        toast.success('Flight created');
      }

      setIsModalOpen(false);
      reloadData();
    } catch (err) {
      const message = getApiErrorMessage(err);
      toast.error(message);
    }
  };

  const applyBaggageList = (list) => {
    const items = list || [];
    setBaggageList(items);
    const drafts = {};
    items.forEach((b) => {
      if (b.tag_id) drafts[b.tag_id] = { status: b.status, currentLocation: b.current_location || '' };
    });
    setStatusDraft(drafts);
  };

  const openBaggageModal = async (booking) => {
    const id = booking.id || booking._id;
    setBaggageBooking(booking);
    applyBaggageList([]);
    setBaggageForm({ weightKg: '', baggageType: 'CHECKED', currentLocation: 'Check-in Counter' });
    setBaggageLoading(true);
    try {
      const list = await getBookingBaggage(id);
      applyBaggageList(list);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setBaggageLoading(false);
    }
  };

  const handleBaggageSubmit = async (e) => {
    e.preventDefault();
    if (!baggageBooking) return;
    const id = baggageBooking.id || baggageBooking._id;
    setBaggageSubmitting(true);
    try {
      await checkInBaggage(id, {
        weightKg: Number(baggageForm.weightKg),
        baggageType: baggageForm.baggageType,
        currentLocation: baggageForm.currentLocation,
      });
      toast.success('Baggage registered');
      const list = await getBookingBaggage(id);
      applyBaggageList(list);
      setBaggageForm((f) => ({ ...f, weightKg: '' }));
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setBaggageSubmitting(false);
    }
  };

  const handleStatusUpdate = async (tagId) => {
    const draft = statusDraft[tagId];
    if (!draft || !baggageBooking) return;
    const id = baggageBooking.id || baggageBooking._id;
    try {
      await updateBaggageStatus(tagId, {
        status: draft.status,
        currentLocation: draft.currentLocation || undefined,
      });
      toast.success(`Baggage ${tagId} updated`);
      const list = await getBookingBaggage(id);
      applyBaggageList(list);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleRemove = async (flight) => {
    const ok = typeof window !== 'undefined' && window.confirm('Remove this flight?');
    if (!ok) return;
    try {
      await deleteFlight(flight.id || flight._id || flight.flight_number);
      toast.success('Flight removed');
      reloadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleRefund = async (payment) => {
    const id = payment.id || payment._id;
    const remaining = Number(payment.amount) - Number(payment.refunded_amount || 0);
    const ok =
      typeof window !== 'undefined' &&
      window.confirm(`Refund ${formatCurrency(remaining, payment.currency)} for payment ${id}?`);
    if (!ok) return;
    try {
      await refundPayment(id, { reason: 'Admin refund' });
      toast.success('Refund processed');
      reloadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  if (loading) {
    return (
      <AdminRoute>
        <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
          <LoadingSpinner label="Loading admin data" />
        </div>
      </AdminRoute>
    );
  }

  const statCards = [
    { label: 'Flights', value: stats.flightsCount, icon: Plane, tint: 'bg-brand-50 text-brand-600' },
    { label: 'Bookings', value: stats.bookingsCount, icon: Ticket, tint: 'bg-violet-50 text-violet-600' },
    { label: 'Users', value: stats.usersCount, icon: Users, tint: 'bg-emerald-50 text-emerald-600' },
    {
      label: 'Revenue',
      value: formatCurrency(stats.revenue, 'USD'),
      icon: TrendingUp,
      tint: 'bg-amber-50 text-amber-600',
    },
  ];

  return (
    <AdminRoute>
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-600">Control centre</p>
            <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink">Admin dashboard</h1>
            <p className="mt-1 text-sm text-ink-muted">Manage flights, bookings, payments and users from here.</p>
          </div>
          <button
            type="button"
            onClick={() => reloadData()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-sand-line bg-white px-4 py-2 text-sm font-medium text-ink-soft transition hover:bg-sand-deep"
          >
            <RefreshCcw className="h-4 w-4" />
            Refresh
          </button>
        </div>

        {error ? (
          <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 px-6 py-4 text-red-700">{error}</div>
        ) : null}

        <div className="mt-8">
          <div className="flex gap-2 overflow-x-auto pb-1">
            {['overview', 'flights', 'bookings', 'payments', 'users'].map((t) => (
              <button
                key={t}
                onClick={() => setActiveTab(t)}
                className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] transition ${
                  activeTab === t
                    ? 'bg-ink text-white'
                    : 'border border-sand-line bg-white text-ink-soft hover:bg-sand-deep'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="mt-6">
            {activeTab === 'overview' && (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {statCards.map((card) => (
                  <div key={card.label} className="rounded-3xl border border-sand-line bg-white p-6 shadow-card">
                    <div className="flex items-center gap-3">
                      <div className={`rounded-2xl p-3 ${card.tint}`}>
                        <card.icon className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-muted">{card.label}</p>
                        <p className="mt-1 text-2xl font-semibold text-ink">{card.value}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'flights' && (
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-semibold text-ink">Flights</h2>
                  <button
                    type="button"
                    onClick={openCreateModal}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-glow transition hover:bg-brand-700"
                  >
                    <Plus className="h-4 w-4" />
                    New flight
                  </button>
                </div>

                {/* Desktop / tablet: table with horizontal scroll */}
                <div className="mt-4 hidden overflow-x-auto rounded-2xl border border-sand-line bg-white sm:block">
                  <table className="min-w-full divide-y divide-sand-line">
                    <thead className="bg-sand-deep">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                          Flight
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                          Route
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                          Departure
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                          Seats
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                          Price
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-sand-line">
                      {flights.map((f) => (
                        <tr key={f.id || f._id || f.flight_number}>
                          <td className="whitespace-nowrap px-4 py-3 text-sm font-medium text-ink">
                            {f.flight_number}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-sm text-ink-soft">
                            {f.origin} → {f.destination}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-sm text-ink-soft">
                            {formatFlightTime(f.departure_time)}
                          </td>
                          <td className="px-4 py-3 text-sm text-ink-soft">
                            {f.available_seats}/{f.total_seats}
                          </td>
                          <td className="px-4 py-3 text-sm text-ink-soft">{formatCurrency(f.price, 'USD')}</td>
                          <td className="px-4 py-3 text-sm text-ink-soft">
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => openEditModal(f)}
                                className="inline-flex items-center gap-1.5 rounded-full border border-sand-line px-3 py-1.5 text-sm transition hover:bg-sand-deep"
                              >
                                <Edit2 className="h-4 w-4" />
                                Edit
                              </button>
                              <button
                                onClick={() => handleRemove(f)}
                                className="inline-flex items-center gap-1.5 rounded-full border border-red-200 px-3 py-1.5 text-sm text-red-700 transition hover:bg-red-50"
                              >
                                <Trash2 className="h-4 w-4" />
                                Remove
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile: stacked cards */}
                <div className="mt-4 grid gap-3 sm:hidden">
                  {flights.map((f) => (
                    <div
                      key={f.id || f._id || f.flight_number}
                      className="rounded-2xl border border-sand-line bg-white p-4 shadow-card"
                    >
                      <div className="flex items-center justify-between">
                        <p className="font-display font-semibold text-ink">{f.flight_number}</p>
                        <p className="text-sm font-semibold text-ink">{formatCurrency(f.price, 'USD')}</p>
                      </div>
                      <p className="mt-1 text-sm text-ink-soft">
                        {f.origin} → {f.destination}
                      </p>
                      <p className="mt-1 text-sm text-ink-muted">
                        {formatFlightTime(f.departure_time)} • {f.available_seats}/{f.total_seats} seats
                      </p>
                      <div className="mt-3 flex gap-2">
                        <button
                          onClick={() => openEditModal(f)}
                          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-sand-line px-3 py-2 text-sm transition hover:bg-sand-deep"
                        >
                          <Edit2 className="h-4 w-4" /> Edit
                        </button>
                        <button
                          onClick={() => handleRemove(f)}
                          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-red-200 px-3 py-2 text-sm text-red-700 transition hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" /> Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'bookings' && (
              <div>
                <h2 className="font-display text-lg font-semibold text-ink">Bookings</h2>
                <div className="mt-4 hidden overflow-x-auto rounded-2xl border border-sand-line bg-white sm:block">
                  <table className="min-w-full divide-y divide-sand-line">
                    <thead className="bg-sand-deep">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                          ID
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                          Passenger
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                          Flight
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                          Amount
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                          Status
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                          Baggage
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-sand-line">
                      {bookings.map((b) => (
                        <tr key={b.id || b._id}>
                          <td className="whitespace-nowrap px-4 py-3 font-mono text-sm text-ink-soft">
                            {b.id || b._id}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-sm text-ink-soft">{b.passenger_name}</td>
                          <td className="whitespace-nowrap px-4 py-3 text-sm text-ink-soft">{b.flight_number}</td>
                          <td className="whitespace-nowrap px-4 py-3 text-sm text-ink-soft">
                            {formatCurrency(b.total_amount, 'USD')}
                          </td>
                          <td className="px-4 py-3 text-sm">
                            <span
                              className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-semibold ${statusBadgeClass(b.status)}`}
                            >
                              {formatStatus(b.status)}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-sm">
                            <button
                              onClick={() => openBaggageModal(b)}
                              className="inline-flex items-center gap-1.5 rounded-full border border-sand-line px-3 py-1.5 text-sm transition hover:bg-sand-deep"
                            >
                              <Luggage className="h-4 w-4" />
                              Baggage
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="mt-4 grid gap-3 sm:hidden">
                  {bookings.map((b) => (
                    <div key={b.id || b._id} className="rounded-2xl border border-sand-line bg-white p-4 shadow-card">
                      <div className="flex items-center justify-between gap-3">
                        <p className="font-display font-semibold text-ink">{b.passenger_name}</p>
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-semibold ${statusBadgeClass(b.status)}`}
                        >
                          {formatStatus(b.status)}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-ink-soft">
                        {b.flight_number} • {formatCurrency(b.total_amount, 'USD')}
                      </p>
                      <p className="mt-1 break-all font-mono text-xs text-ink-muted">{b.id || b._id}</p>
                      <button
                        onClick={() => openBaggageModal(b)}
                        className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-sand-line px-3 py-2 text-sm transition hover:bg-sand-deep"
                      >
                        <Luggage className="h-4 w-4" /> Manage baggage
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'payments' && (
              <div>
                <h2 className="font-display text-lg font-semibold text-ink">Payments</h2>
                {payments.length === 0 ? (
                  <div className="mt-4 rounded-2xl border border-sand-line bg-white p-6 text-ink-soft">
                    No payments recorded yet.
                  </div>
                ) : (
                  <>
                    {/* Desktop / tablet: table with horizontal scroll */}
                    <div className="mt-4 hidden overflow-x-auto rounded-2xl border border-sand-line bg-white sm:block">
                      <table className="min-w-full divide-y divide-sand-line">
                        <thead className="bg-sand-deep">
                          <tr>
                            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                              Payment
                            </th>
                            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                              Booking
                            </th>
                            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                              Amount
                            </th>
                            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                              Card
                            </th>
                            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                              Status
                            </th>
                            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                              Refunded
                            </th>
                            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                              Action
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-sand-line">
                          {payments.map((p) => {
                            const refundable = ['COMPLETED', 'PARTIALLY_REFUNDED'].includes(p.status);
                            return (
                              <tr key={p.id || p._id}>
                                <td className="whitespace-nowrap px-4 py-3 font-mono text-sm text-ink-soft">
                                  {p.id || p._id}
                                </td>
                                <td className="whitespace-nowrap px-4 py-3 font-mono text-sm text-ink-soft">
                                  {p.booking_id}
                                </td>
                                <td className="whitespace-nowrap px-4 py-3 text-sm text-ink-soft">
                                  {formatCurrency(p.amount, p.currency)}
                                </td>
                                <td className="whitespace-nowrap px-4 py-3 text-sm text-ink-soft">
                                  {p.card_brand ? `${p.card_brand} ****${p.card_last_four}` : '—'}
                                </td>
                                <td className="px-4 py-3 text-sm">
                                  <span
                                    className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-semibold ${statusBadgeClass(p.status)}`}
                                  >
                                    {formatStatus(p.status)}
                                  </span>
                                </td>
                                <td className="whitespace-nowrap px-4 py-3 text-sm text-ink-soft">
                                  {formatCurrency(p.refunded_amount || 0, p.currency)}
                                </td>
                                <td className="px-4 py-3 text-sm">
                                  {refundable ? (
                                    <button
                                      onClick={() => handleRefund(p)}
                                      className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 px-3 py-1.5 text-sm text-amber-700 transition hover:bg-amber-50"
                                    >
                                      <RotateCcw className="h-4 w-4" />
                                      Refund
                                    </button>
                                  ) : (
                                    <span className="text-ink-muted">—</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobile: stacked cards */}
                    <div className="mt-4 grid gap-3 sm:hidden">
                      {payments.map((p) => {
                        const refundable = ['COMPLETED', 'PARTIALLY_REFUNDED'].includes(p.status);
                        return (
                          <div
                            key={p.id || p._id}
                            className="rounded-2xl border border-sand-line bg-white p-4 shadow-card"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <p className="inline-flex items-center gap-2 font-display font-semibold text-ink">
                                <CreditCard className="h-4 w-4 text-brand-600" />
                                {formatCurrency(p.amount, p.currency)}
                              </p>
                              <span
                                className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-semibold ${statusBadgeClass(p.status)}`}
                              >
                                {formatStatus(p.status)}
                              </span>
                            </div>
                            <p className="mt-1 text-sm text-ink-soft">
                              {p.card_brand ? `${p.card_brand} ****${p.card_last_four}` : '—'} • booking {p.booking_id}
                            </p>
                            <p className="mt-1 break-all font-mono text-xs text-ink-muted">{p.id || p._id}</p>
                            {Number(p.refunded_amount) > 0 ? (
                              <p className="mt-1 text-xs text-ink-muted">
                                Refunded {formatCurrency(p.refunded_amount, p.currency)}
                              </p>
                            ) : null}
                            {refundable ? (
                              <button
                                onClick={() => handleRefund(p)}
                                className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-amber-200 px-3 py-2 text-sm text-amber-700 transition hover:bg-amber-50"
                              >
                                <RotateCcw className="h-4 w-4" /> Refund
                              </button>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            )}

            {activeTab === 'users' && (
              <div>
                <h2 className="font-display text-lg font-semibold text-ink">Users</h2>
                {!users ? (
                  <div className="mt-4 rounded-2xl border border-sand-line bg-white p-6 text-ink-soft">
                    This list comes from the auth service, which only accepts its own sign-in tokens, so it is not
                    available in this session.
                  </div>
                ) : (
                  <>
                    <div className="mt-4 hidden overflow-x-auto rounded-2xl border border-sand-line bg-white sm:block">
                      <table className="min-w-full divide-y divide-sand-line">
                        <thead className="bg-sand-deep">
                          <tr>
                            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                              ID
                            </th>
                            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                              Email
                            </th>
                            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                              Name
                            </th>
                            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                              Role
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-sand-line">
                          {users.map((u) => (
                            <tr key={u.id || u._id}>
                              <td className="whitespace-nowrap px-4 py-3 font-mono text-sm text-ink-soft">
                                {u.id || u._id}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 text-sm text-ink-soft">{u.email}</td>
                              <td className="whitespace-nowrap px-4 py-3 text-sm text-ink-soft">
                                {`${u.first_name || u.firstName || ''} ${u.last_name || u.lastName || ''}`.trim()}
                              </td>
                              <td className="px-4 py-3 text-sm">
                                <span
                                  className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-semibold ${u.role === 'ADMIN' ? 'bg-brand-50 text-brand-700' : 'bg-sand-deep text-ink-soft'}`}
                                >
                                  {u.role}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="mt-4 grid gap-3 sm:hidden">
                      {users.map((u) => (
                        <div
                          key={u.id || u._id}
                          className="rounded-2xl border border-sand-line bg-white p-4 shadow-card"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <p className="font-display font-semibold text-ink">
                              {`${u.first_name || u.firstName || ''} ${u.last_name || u.lastName || ''}`.trim() ||
                                u.email}
                            </p>
                            <span
                              className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-semibold ${u.role === 'ADMIN' ? 'bg-brand-50 text-brand-700' : 'bg-sand-deep text-ink-soft'}`}
                            >
                              {u.role}
                            </span>
                          </div>
                          <p className="mt-1 break-all text-sm text-ink-soft">{u.email}</p>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 px-4">
            <div className="max-h-[90vh] w-full max-w-2xl overflow-auto rounded-3xl bg-white p-6 shadow-soft">
              <h3 className="font-display text-lg font-semibold text-ink">
                {editingFlight ? 'Edit flight' : 'Create flight'}
              </h3>
              <form onSubmit={handleSubmit} className="mt-4 grid gap-3">
                {!editingFlight && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Field label="Flight number">
                      <input
                        required
                        placeholder="AL120"
                        value={form.flightNumber}
                        onChange={(e) => setForm((f) => ({ ...f, flightNumber: e.target.value }))}
                        className={modalInputClass}
                      />
                    </Field>
                    <Field label="Aircraft">
                      <input
                        required
                        placeholder="Airbus A320neo"
                        value={form.aircraft}
                        onChange={(e) => setForm((f) => ({ ...f, aircraft: e.target.value }))}
                        className={modalInputClass}
                      />
                    </Field>
                    <Field label="From (airport code)">
                      <input
                        required
                        placeholder="CMB"
                        value={form.origin}
                        onChange={(e) => setForm((f) => ({ ...f, origin: e.target.value }))}
                        className={modalInputClass}
                      />
                    </Field>
                    <Field label="To (airport code)">
                      <input
                        required
                        placeholder="SIN"
                        value={form.destination}
                        onChange={(e) => setForm((f) => ({ ...f, destination: e.target.value }))}
                        className={modalInputClass}
                      />
                    </Field>
                    <Field label="Departure">
                      <input
                        required
                        type="datetime-local"
                        value={form.departureTime}
                        onChange={(e) => setForm((f) => ({ ...f, departureTime: e.target.value }))}
                        className={modalInputClass}
                      />
                    </Field>
                    <Field label="Arrival">
                      <input
                        required
                        type="datetime-local"
                        value={form.arrivalTime}
                        onChange={(e) => setForm((f) => ({ ...f, arrivalTime: e.target.value }))}
                        className={modalInputClass}
                      />
                    </Field>
                    <Field label="Total seats">
                      <input
                        required
                        min="1"
                        type="number"
                        value={form.totalSeats}
                        onChange={(e) => setForm((f) => ({ ...f, totalSeats: e.target.value }))}
                        className={modalInputClass}
                      />
                    </Field>
                    <Field label="Price (USD)">
                      <input
                        required
                        min="0"
                        step="0.01"
                        type="number"
                        value={form.price}
                        onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                        className={modalInputClass}
                      />
                    </Field>
                  </div>
                )}

                {editingFlight && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className="text-sm text-ink-muted">Flight</label>
                      <div className="mt-1 rounded-2xl border border-sand-line px-3 py-2 text-sm text-ink">
                        {form.flightNumber}
                      </div>
                    </div>
                    <Field label="Aircraft">
                      <input
                        required
                        placeholder="Airbus A320neo"
                        value={form.aircraft}
                        onChange={(e) => setForm((f) => ({ ...f, aircraft: e.target.value }))}
                        className={modalInputClass}
                      />
                    </Field>
                    <Field label="Departure">
                      <input
                        required
                        type="datetime-local"
                        value={form.departureTime}
                        onChange={(e) => setForm((f) => ({ ...f, departureTime: e.target.value }))}
                        className={modalInputClass}
                      />
                    </Field>
                    <Field label="Arrival">
                      <input
                        required
                        type="datetime-local"
                        value={form.arrivalTime}
                        onChange={(e) => setForm((f) => ({ ...f, arrivalTime: e.target.value }))}
                        className={modalInputClass}
                      />
                    </Field>
                    <Field label="Price (USD)">
                      <input
                        required
                        min="0"
                        step="0.01"
                        type="number"
                        value={form.price}
                        onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                        className={modalInputClass}
                      />
                    </Field>
                  </div>
                )}

                <div className="mt-4 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="min-h-[44px] rounded-full border border-sand-line px-4 py-2 text-sm font-medium text-ink-soft transition hover:bg-sand-deep"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="min-h-[44px] rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-glow transition hover:bg-brand-700"
                  >
                    Save
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {baggageBooking && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 px-4">
            <div className="max-h-[90vh] w-full max-w-lg overflow-auto rounded-3xl bg-white p-6 shadow-soft">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="font-display text-lg font-semibold text-ink">Baggage check-in</h3>
                  <p className="mt-1 text-sm text-ink-muted">
                    {baggageBooking.id || baggageBooking._id} • {baggageBooking.passenger_name} •{' '}
                    {baggageBooking.flight_number}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setBaggageBooking(null)}
                  className="rounded-full border border-sand-line px-3 py-1.5 text-sm font-medium text-ink-soft transition hover:bg-sand-deep"
                >
                  Close
                </button>
              </div>

              <div className="mt-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Recorded baggage</p>
                {baggageLoading ? (
                  <div className="mt-3">
                    <LoadingSpinner label="Loading baggage" />
                  </div>
                ) : baggageList.length > 0 ? (
                  <div className="mt-3 space-y-2">
                    {baggageList.map((item) => {
                      const draft = statusDraft[item.tag_id] || {
                        status: item.status,
                        currentLocation: item.current_location || '',
                      };
                      return (
                        <div
                          key={item.id || item.tag_id}
                          className="rounded-2xl bg-sand-deep p-3 text-sm text-ink-soft"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <p className="font-semibold text-ink">{item.tag_id}</p>
                            <span
                              className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-semibold ${statusBadgeClass(item.status)}`}
                            >
                              {formatStatus(item.status)}
                            </span>
                          </div>
                          <p className="mt-1">
                            {formatStatus(item.baggage_type)}
                            {item.weight_kg ? ` • ${item.weight_kg} kg` : ''}
                          </p>

                          <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                            <select
                              value={draft.status}
                              onChange={(e) =>
                                setStatusDraft((d) => ({ ...d, [item.tag_id]: { ...draft, status: e.target.value } }))
                              }
                              className="w-full min-w-0 min-h-[40px] rounded-xl border border-sand-line bg-white px-2 py-1.5 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
                            >
                              {BAGGAGE_STATUSES.map((s) => (
                                <option key={s} value={s}>
                                  {formatStatus(s)}
                                </option>
                              ))}
                            </select>
                            <input
                              type="text"
                              value={draft.currentLocation}
                              placeholder="Location"
                              onChange={(e) =>
                                setStatusDraft((d) => ({
                                  ...d,
                                  [item.tag_id]: { ...draft, currentLocation: e.target.value },
                                }))
                              }
                              className="w-full min-w-0 min-h-[40px] rounded-xl border border-sand-line bg-white px-2 py-1.5 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
                            />
                            <button
                              type="button"
                              onClick={() => handleStatusUpdate(item.tag_id)}
                              className="min-h-[40px] rounded-xl bg-ink px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-ink-soft"
                            >
                              Update
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-ink-muted">No baggage recorded yet.</p>
                )}
              </div>

              <form
                onSubmit={handleBaggageSubmit}
                className="mt-5 grid gap-3 border-t border-sand-line pt-5 sm:grid-cols-2"
              >
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-ink">Weight (kg)</label>
                  <input
                    required
                    type="number"
                    min="0"
                    step="0.1"
                    placeholder="23"
                    value={baggageForm.weightKg}
                    onChange={(e) => setBaggageForm((f) => ({ ...f, weightKg: e.target.value }))}
                    className={modalInputClass}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-ink">Baggage type</label>
                  <select
                    value={baggageForm.baggageType}
                    onChange={(e) => setBaggageForm((f) => ({ ...f, baggageType: e.target.value }))}
                    className={modalInputClass}
                  >
                    <option value="CHECKED">CHECKED</option>
                    <option value="CARRY_ON">CARRY ON</option>
                    <option value="OVERSIZED">OVERSIZED</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-sm font-semibold text-ink">Current location</label>
                  <input
                    required
                    type="text"
                    placeholder="Check-in Counter"
                    value={baggageForm.currentLocation}
                    onChange={(e) => setBaggageForm((f) => ({ ...f, currentLocation: e.target.value }))}
                    className={modalInputClass}
                  />
                </div>
                <div className="sm:col-span-2 mt-1 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setBaggageBooking(null)}
                    className="min-h-[44px] rounded-full border border-sand-line px-4 py-2 text-sm font-medium text-ink-soft transition hover:bg-sand-deep"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={baggageSubmitting}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-card transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {baggageSubmitting ? 'Registering…' : 'Register baggage'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AdminRoute>
  );
}
