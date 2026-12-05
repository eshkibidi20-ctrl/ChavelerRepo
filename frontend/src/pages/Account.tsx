import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  CalendarDays,
  Check,
  Copy,
  FileText,
  MapPin,
  Pencil,
  ShieldCheck,
  Ticket,
  UserRound,
  X,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  createHitPayCheckout,
  getMyBookings,
  requestBookingCancellation,
  uploadPaymentProof,
} from '@/services/bookingService';
import { useAuth } from '@/context/AuthContext';
import { useDialogA11y } from '@/hooks/useDialogA11y';
import type { BookingDto } from '@/types/travel';
import VoucherView from '@/components/ui/VoucherView';

const peso = (value: number) =>
  new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    maximumFractionDigits: 0,
  }).format(value);

interface TravelerProfile {
  name: string;
  email: string;
  phone: string;
}

const STATUS_FILTERS = [
  'All',
  'Confirmed',
  'Pending Payment',
  'Payment Submitted',
  'Needs Review',
  'Cancellation Requested',
  'Date Change Requested',
  'Cancelled',
  'Completed',
] as const;

export default function Account() {
  const { user, updateProfile } = useAuth();
  const [bookings, setBookings] = useState<BookingDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [bookingsError, setBookingsError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_FILTERS)[number]>('All');
  const [selectedBooking, setSelectedBooking] = useState<BookingDto | null>(null);
  const [copiedRef, setCopiedRef] = useState<string | null>(null);
  const [editingProfile, setEditingProfile] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [proofError, setProofError] = useState<string | null>(null);
  const [proofSubmitting, setProofSubmitting] = useState(false);
  const [cancellationSubmitting, setCancellationSubmitting] = useState(false);
  const [cancellationConfirmOpen, setCancellationConfirmOpen] = useState(false);
  const [cancellationError, setCancellationError] = useState<string | null>(null);
  const [hitPayLoading, setHitPayLoading] = useState(false);
  const [hitPayError, setHitPayError] = useState<string | null>(null);
  const [voucherBooking, setVoucherBooking] = useState<BookingDto | null>(null);
  const bookingDialogRef = useRef<HTMLDivElement>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const returnStatus = searchParams.get('status')?.toLowerCase() ?? null;
  const returnRef = searchParams.get('reference');

  useDialogA11y(
    Boolean(selectedBooking) && !voucherBooking,
    () => setSelectedBooking(null),
    bookingDialogRef,
  );

  const profile: TravelerProfile = {
    name: user?.name ?? '',
    email: user?.email ?? '',
    phone: user?.phone ?? '',
  };

  useEffect(() => {
    let active = true;
    void getMyBookings()
      .then((data) => {
        if (active) setBookings(data);
      })
      .catch((error: unknown) => {
        if (active) {
          setBookingsError(error instanceof Error ? error.message : 'Could not load your bookings.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    let retryTimer: number | undefined;
    if (returnStatus === 'completed') {
      retryTimer = window.setTimeout(() => {
        void getMyBookings().then((data) => {
          if (active) setBookings(data);
        }).catch(() => {});
      }, 2500);
    }

    return () => {
      active = false;
      if (retryTimer !== undefined) window.clearTimeout(retryTimer);
    };
  }, [returnStatus]);

  useEffect(() => {
    setCancellationConfirmOpen(false);
    setCancellationError(null);
    setProofError(null);
    setHitPayError(null);
  }, [selectedBooking?.id]);

  const handlePayWithHitPay = async (referenceCode: string) => {
    if (hitPayLoading) return;
    try {
      setHitPayLoading(true);
      setHitPayError(null);
      const { checkoutUrl } = await createHitPayCheckout(referenceCode);
      window.location.assign(checkoutUrl);
    } catch (error) {
      setHitPayError(
        error instanceof Error ? error.message : 'Could not start online checkout right now.',
      );
      setHitPayLoading(false);
    }
  };

  const dismissReturnBanner = () => {
    const next = new URLSearchParams(searchParams);
    next.delete('reference');
    next.delete('status');
    setSearchParams(next, { replace: true });
  };

  const filteredBookings = useMemo(() => {
    if (statusFilter === 'All') return bookings;
    return bookings.filter((b) => b.status === statusFilter);
  }, [bookings, statusFilter]);

  const handleCopyRef = async (code: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    try {
      await navigator.clipboard.writeText(code);
      setCopiedRef(code);
      setTimeout(() => setCopiedRef(null), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleSaveProfile = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    try {
      setSavingProfile(true);
      setProfileError(null);
      await updateProfile(
        String(form.get('name') ?? profile.name).trim(),
        String(form.get('phone') ?? profile.phone).trim(),
      );
      setEditingProfile(false);
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : 'Could not save your profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const syncBooking = (updated: BookingDto) => {
    setBookings((previous) =>
      previous.map((booking) => (booking.id === updated.id ? updated : booking)),
    );
    setSelectedBooking(updated);
  };

  const handleSubmitProof = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedBooking) return;
    const form = new FormData(e.currentTarget);
    const file = form.get('proof');
    const transactionReference = String(form.get('transactionReference') ?? '').trim();
    if (!(file instanceof File) || file.size === 0) {
      setProofError('Choose a payment receipt file.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setProofError('Payment proof must be 10 MB or smaller.');
      return;
    }
    try {
      setProofSubmitting(true);
      setProofError(null);
      const updated = await uploadPaymentProof(
        selectedBooking.referenceCode,
        file,
        transactionReference,
      );
      syncBooking(updated);
    } catch (error) {
      setProofError(error instanceof Error ? error.message : 'Could not submit payment proof.');
    } finally {
      setProofSubmitting(false);
    }
  };

  const handleCancellation = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedBooking || cancellationSubmitting) return;
    const form = new FormData(e.currentTarget);
    const reason = String(form.get('reason') ?? '').trim();
    const requestType = String(form.get('requestType') ?? 'Cancellation') as
      | 'Cancellation'
      | 'Date Change';
    if (!cancellationConfirmOpen) {
      setCancellationConfirmOpen(true);
      return;
    }
    try {
      setCancellationSubmitting(true);
      setCancellationError(null);
      const updated = await requestBookingCancellation(
        selectedBooking.referenceCode,
        reason,
        requestType,
      );
      setCancellationConfirmOpen(false);
      syncBooking(updated);
    } catch (error) {
      setCancellationError(error instanceof Error ? error.message : 'Could not submit your request.');
    } finally {
      setCancellationSubmitting(false);
    }
  };

  const firstName = profile.name.split(' ')[0] || 'Traveler';

  const getStatusBadgeStyle = (status: BookingDto['status']) => {
    if (status === 'Confirmed') return 'bg-teal/10 text-teal border-teal/20';
    if (status === 'Payment Submitted') return 'bg-sky-50 text-sky-700 border-sky-200/80';
    if (status === 'Cancelled' || status === 'Needs Review') {
      return 'bg-rose-50 text-rose-700 border-rose-200/80';
    }
    if (status === 'Completed') return 'bg-slate-100 text-slate-600 border-slate-200';
    return 'bg-amber-50 text-amber-700 border-amber-200/80';
  };

  return (
    <div className="mx-auto w-full max-w-7xl overflow-x-clip px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[.18em] text-teal">
            <span className="h-px w-6 bg-teal" />
            <span>Your travel desk</span>
          </div>
          <h1 className="mt-2.5 font-display text-2xl font-extrabold tracking-tight text-navy sm:text-4xl">
            Welcome back, {firstName}.
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Everything for your upcoming trips, vouchers, and visa status in one place.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setEditingProfile((prev) => !prev)}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-navy shadow-sm transition hover:border-teal hover:text-teal sm:w-auto sm:self-end"
        >
          <UserRound size={15} className="text-teal" />
          {editingProfile ? 'Close profile editor' : 'Edit traveler profile'}
        </button>
      </div>

      {returnStatus && (
        <div
          role="status"
          className={`mt-6 flex items-start justify-between gap-3 rounded-2xl border p-4 text-xs leading-relaxed ${
            returnStatus === 'completed'
              ? 'border-teal/30 bg-teal/5 text-teal-900'
              : 'border-amber-200 bg-amber-50 text-amber-900'
          }`}
        >
          <div>
            <strong className="block font-bold">
              {returnStatus === 'completed'
                ? 'Payment submitted via HitPay'
                : 'HitPay checkout was not completed'}
            </strong>
            <p className="mt-1">
              {returnStatus === 'completed'
                ? `Payment request ${returnRef ?? ''} finished. Your booking updates to Confirmed automatically once HitPay's webhook completes.`
                : 'No charge was confirmed. You can open your booking below to retry online payment or upload a receipt.'}
            </p>
          </div>
          <button
            type="button"
            onClick={dismissReturnBanner}
            aria-label="Dismiss payment notice"
            className="rounded-lg p-1 text-slate-500 hover:bg-white/60 hover:text-navy"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Main Responsive 2-Column Grid (min-w-0 prevents child overflow from blowing out mobile width) */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:mt-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)]">
        {/* Left Column: Bookings List */}
        <section className="min-w-0 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold text-navy">My bookings</h2>
            <span className="rounded-full bg-teal/10 px-2.5 py-0.5 text-[11px] font-extrabold text-teal">
              {bookings.length} total
            </span>
          </div>

          {/* Horizontally Scrollable Status Filter Pills */}
          <div
            role="tablist"
            aria-label="Filter bookings by status"
            className="-mx-4 mt-4 flex gap-1.5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0"
          >
            {STATUS_FILTERS.map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={statusFilter === tab}
                onClick={() => setStatusFilter(tab)}
                className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-[11px] font-bold transition ${
                  statusFilter === tab
                    ? 'bg-navy text-white shadow-sm'
                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-navy'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="mt-4 space-y-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-24 animate-pulse rounded-2xl border border-slate-100 bg-slate-50"
                />
              ))}
            </div>
          ) : bookingsError ? (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
            >
              {bookingsError}
            </div>
          ) : filteredBookings.length > 0 ? (
            <div className="mt-4 space-y-3">
              {filteredBookings.map((booking) => (
                <article
                  key={booking.id}
                  className="group flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 transition hover:border-teal/40 hover:shadow-md hover:shadow-navy/5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3.5 sm:items-center">
                    <img
                      src={booking.imageUrl}
                      alt={booking.title}
                      className="h-16 w-16 shrink-0 rounded-xl object-cover sm:h-20 sm:w-20"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedBooking(booking)}
                          className="line-clamp-1 text-left font-display text-sm font-bold text-navy transition hover:text-teal sm:text-base"
                        >
                          {booking.title}
                        </button>
                        <span
                          className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${getStatusBadgeStyle(
                            booking.status,
                          )}`}
                        >
                          {booking.status}
                        </span>
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <MapPin size={12} className="shrink-0 text-teal" />
                          <span className="truncate">{booking.destination}</span>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays size={12} className="shrink-0 text-teal" />
                          {booking.date}
                        </span>
                      </div>

                      <div className="mt-2 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => handleCopyRef(booking.referenceCode, e)}
                          title="Copy reference code"
                          className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-600 transition hover:bg-teal/10 hover:text-teal"
                        >
                          <span>{booking.referenceCode}</span>
                          {copiedRef === booking.referenceCode ? (
                            <Check size={11} className="text-teal" />
                          ) : (
                            <Copy size={11} className="text-slate-400" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center justify-between border-t border-slate-100 pt-2.5 sm:flex-col sm:items-end sm:border-none sm:pt-0">
                    <span className="font-display text-base font-extrabold text-navy">
                      {peso(booking.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedBooking(booking)}
                      className="text-[11px] font-bold text-teal hover:underline"
                    >
                      View details →
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="mt-5 rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-12 text-center sm:py-14">
              <Ticket className="mx-auto text-slate-300" size={34} />
              <p className="mt-3 font-display text-base font-bold text-navy">
                No {statusFilter !== 'All' ? statusFilter.toLowerCase() : ''} bookings found
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {statusFilter !== 'All'
                  ? 'Try switching to another status tab above.'
                  : 'Ready to plan your next getaway?'}
              </p>
              {statusFilter !== 'All' ? (
                <button
                  type="button"
                  onClick={() => setStatusFilter('All')}
                  className="mt-4 rounded-xl bg-navy px-4 py-2 text-xs font-bold text-white"
                >
                  Show all bookings
                </button>
              ) : (
                <Link
                  to="/packages"
                  className="mt-4 inline-block rounded-xl bg-coral px-4 py-2.5 text-xs font-bold text-white"
                >
                  Explore trips
                </Link>
              )}
            </div>
          )}
        </section>

        {/* Right Column: Member Banner & Traveler Profile */}
        <aside className="min-w-0 space-y-5">
          <div className="rounded-2xl bg-navy p-5 text-white shadow-lg shadow-navy/10 sm:p-6">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-bold text-teal-200">
              <ShieldCheck size={14} /> Chaveler member
            </div>
            <h2 className="mt-4 font-display text-xl font-extrabold">
              Ready for your next stamp?
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              Save your traveler details and make every future booking or visa request effortless.
            </p>
            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
              <Link
                to="/packages"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-coral px-4 py-3 text-xs font-bold text-white shadow-md shadow-coral/25 transition hover:bg-orange-600"
              >
                Explore trips <ArrowRight size={14} />
              </Link>
              <Link
                to="/visa-assistance"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/5 px-4 py-3 text-xs font-bold text-white transition hover:bg-white/15"
              >
                Visa help
              </Link>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-navy">Traveler profile</h2>
              {!editingProfile && (
                <button
                  type="button"
                  onClick={() => setEditingProfile(true)}
                  aria-label="Edit profile details"
                  className="inline-flex items-center gap-1 text-xs font-bold text-teal hover:underline"
                >
                  <Pencil size={12} /> Edit
                </button>
              )}
            </div>

            {editingProfile ? (
              <form onSubmit={handleSaveProfile} className="mt-4 space-y-3.5">
                <label className="block text-xs font-bold text-slate-600">
                  Full name
                  <input
                    name="name"
                    defaultValue={profile.name}
                    required
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-navy outline-none focus:border-teal focus:bg-white"
                  />
                </label>
                <label className="block text-xs font-bold text-slate-600">
                  Email address
                  <input
                    type="email"
                    defaultValue={profile.email}
                    readOnly
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm text-slate-500 outline-none"
                  />
                </label>
                <label className="block text-xs font-bold text-slate-600">
                  Mobile number
                  <input
                    name="phone"
                    type="tel"
                    defaultValue={profile.phone}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-navy outline-none focus:border-teal focus:bg-white"
                  />
                </label>
                {profileError && (
                  <p role="alert" className="text-xs text-red-700">
                    {profileError}
                  </p>
                )}
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setEditingProfile(false)}
                    className="touch-target rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-600 hover:border-navy hover:text-navy"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="touch-target flex-1 rounded-xl bg-teal py-2 text-xs font-bold text-white transition hover:bg-teal-700"
                  >
                    {savingProfile ? 'Saving…' : 'Save changes'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="mt-5 space-y-4 text-xs">
                <div>
                  <span className="block text-slate-400">Name</span>
                  <span className="mt-1 block break-words font-bold text-navy">
                    {profile.name || '—'}
                  </span>
                </div>
                <div>
                  <span className="block text-slate-400">Email</span>
                  <span className="mt-1 block break-all font-bold text-navy">
                    {profile.email || '—'}
                  </span>
                </div>
                <div>
                  <span className="block text-slate-400">Mobile</span>
                  <span className="mt-1 block font-bold text-navy">
                    {profile.phone || 'Not added yet'}
                  </span>
                </div>
                <div className="border-t border-slate-100 pt-3.5">
                  <span className="block text-slate-400">Visa assistance</span>
                  <Link
                    to="/visa-assistance"
                    className="mt-1.5 inline-block font-bold text-teal hover:underline"
                  >
                    Start a visa inquiry
                  </Link>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Booking Voucher & Summary Modal */}
      {selectedBooking && (
        <div
          onClick={() => setSelectedBooking(null)}
          className="overlay-reveal fixed inset-0 z-50 flex items-end justify-center bg-navy/50 p-0 backdrop-blur-sm sm:items-center sm:p-5"
        >
          <div
            ref={bookingDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="booking-voucher-title"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-7"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-teal">
                <FileText size={14} /> Booking summary
              </div>
              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                aria-label="Close booking details"
                className="touch-target grid place-items-center rounded-full bg-slate-100 text-slate-500 transition hover:bg-slate-200 hover:text-navy"
              >
                <X size={16} />
              </button>
            </div>

            <img
              src={selectedBooking.imageUrl}
              alt={selectedBooking.title}
              className="mt-4 h-36 w-full rounded-2xl object-cover sm:h-44"
            />

            <div className="mt-4 flex flex-wrap items-start justify-between gap-2">
              <h2
                id="booking-voucher-title"
                className="font-display text-lg font-extrabold text-navy sm:text-xl"
              >
                {selectedBooking.title}
              </h2>
              <span
                className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-extrabold ${getStatusBadgeStyle(
                  selectedBooking.status,
                )}`}
              >
                {selectedBooking.status}
              </span>
            </div>

            <div className="mt-4 space-y-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Reference code</span>
                <button
                  type="button"
                  onClick={() => handleCopyRef(selectedBooking.referenceCode)}
                  className="touch-target inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 font-mono font-extrabold text-navy shadow-sm transition hover:text-teal"
                >
                  <span>{selectedBooking.referenceCode}</span>
                  {copiedRef === selectedBooking.referenceCode ? (
                    <Check size={12} className="text-teal" />
                  ) : (
                    <Copy size={12} className="text-slate-400" />
                  )}
                </button>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500">Destination</span>
                <span className="text-right font-bold text-navy">{selectedBooking.destination}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500">Travel date</span>
                <span className="text-right font-bold text-navy">{selectedBooking.date}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200/70 pt-2.5">
                <span className="text-slate-500">Total amount</span>
                <span className="font-display text-base font-extrabold text-navy">
                  {peso(selectedBooking.amount)}
                </span>
              </div>
            </div>

            {selectedBooking.status === 'Pending Payment' && (
              <div className="mt-4 space-y-4">
                <div className="rounded-xl border border-teal/25 bg-teal/[0.04] p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-navy">Pay online via HitPay</span>
                    <span className="font-display text-sm font-extrabold text-navy">
                      {peso(selectedBooking.amountDueNow)}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-600">
                    Complete payment securely via GCash, Maya, Card, or QRPh for instant confirmation.
                  </p>
                  {hitPayError && (
                    <p role="alert" className="mt-2 rounded-lg bg-red-50 p-2 text-red-700">
                      {hitPayError}
                    </p>
                  )}
                  <button
                    type="button"
                    disabled={hitPayLoading}
                    onClick={() => void handlePayWithHitPay(selectedBooking.referenceCode)}
                    className="touch-target mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-coral px-4 py-3 text-xs font-bold text-white shadow-md shadow-coral/20 transition hover:bg-orange-600 disabled:opacity-60"
                  >
                    {hitPayLoading ? 'Opening HitPay checkout…' : 'Pay now with HitPay'}
                    {!hitPayLoading && <ArrowRight size={14} />}
                  </button>
                </div>

                <div className="rounded-xl border border-amber-200/80 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900">
                  <strong className="font-bold">Or pay manually &amp; upload receipt</strong>
                  <p className="mt-1">
                    Pay via {selectedBooking.paymentMethod ?? 'your selected method'} using the
                    official Chaveler payment QR/details sent by your coordinator. Include
                    reference {selectedBooking.referenceCode} and contact{' '}
                    <a href="mailto:hello@chaveler.ph" className="underline">
                      hello@chaveler.ph
                    </a>{' '}
                    if you need the secure QR or bank details.
                  </p>
                  <p className="mt-2">
                    Due now: <strong>{peso(selectedBooking.amountDueNow)}</strong>
                    {selectedBooking.remainingBalance > 0 &&
                      ` · Balance due: ${peso(selectedBooking.remainingBalance)}`}
                  </p>
                </div>
                <form
                  onSubmit={handleSubmitProof}
                  className="space-y-3 rounded-xl border border-slate-200 p-4"
                >
                  <label className="block text-xs font-bold text-slate-600">
                    Transaction reference
                    <input
                      name="transactionReference"
                      required
                      maxLength={120}
                      className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-teal"
                    />
                  </label>
                  <label className="block text-xs font-bold text-slate-600">
                    Payment receipt (JPG, PNG, WebP, or PDF · max 10 MB)
                    <input
                      name="proof"
                      type="file"
                      required
                      accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                      className="mt-1.5 block w-full max-w-full overflow-hidden text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-teal/10 file:px-3 file:py-2 file:font-bold file:text-teal"
                    />
                  </label>
                  {proofError && (
                    <p role="alert" className="text-xs text-red-700">
                      {proofError}
                    </p>
                  )}
                  <button
                    disabled={proofSubmitting}
                    className="w-full rounded-lg bg-teal px-3 py-2.5 text-xs font-bold text-white disabled:opacity-50"
                  >
                    {proofSubmitting ? 'Submitting…' : 'Submit payment proof'}
                  </button>
                </form>
              </div>
            )}

            {selectedBooking.status === 'Payment Submitted' && (
              <p className="mt-4 rounded-xl border border-teal/20 bg-teal/5 p-3.5 text-xs leading-relaxed text-teal">
                Receipt submitted
                {selectedBooking.transactionReference
                  ? ` · Ref ${selectedBooking.transactionReference}`
                  : ''}
                . Our coordinator will verify it shortly.
              </p>
            )}

            {selectedBooking.status === 'Confirmed' && (
              <div className="mt-4 rounded-xl border border-teal/20 bg-teal/5 p-3.5 text-xs text-teal">
                <p className="font-bold">
                  Booking confirmed · Balance {peso(selectedBooking.remainingBalance)}
                </p>
                {hitPayError && (
                  <p role="alert" className="mt-2 rounded-lg bg-red-50 p-2 text-red-700">
                    {hitPayError}
                  </p>
                )}
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setVoucherBooking(selectedBooking)}
                    className="w-full rounded-lg bg-teal px-4 py-2.5 font-bold text-white sm:w-auto"
                  >
                    View / Print E-Voucher
                  </button>
                  {selectedBooking.remainingBalance > 0 && (
                    <button
                      type="button"
                      disabled={hitPayLoading}
                      onClick={() => void handlePayWithHitPay(selectedBooking.referenceCode)}
                      className="w-full rounded-lg bg-coral px-4 py-2.5 font-bold text-white transition hover:bg-orange-600 disabled:opacity-60 sm:w-auto"
                    >
                      {hitPayLoading
                        ? 'Opening HitPay…'
                        : `Pay balance (${peso(selectedBooking.remainingBalance)})`}
                    </button>
                  )}
                </div>
              </div>
            )}

            {![
              'Completed',
              'Cancelled',
              'Cancellation Requested',
              'Date Change Requested',
            ].includes(selectedBooking.status) && (
              <form
                onSubmit={handleCancellation}
                className="mt-4 space-y-2.5 rounded-xl border border-slate-200 p-4"
              >
                <label className="block text-xs font-bold text-slate-600">
                  Request type
                  <select
                    name="requestType"
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal"
                  >
                    <option value="Cancellation">Cancellation</option>
                    <option value="Date Change">Date change</option>
                  </select>
                </label>
                <label className="block text-xs font-bold text-slate-600">
                  Request cancellation or date change
                  <textarea
                    name="reason"
                    required
                    minLength={5}
                    maxLength={1000}
                    rows={2}
                    placeholder="Tell us whether you need to cancel or reschedule and why."
                    className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-teal"
                  />
                </label>
                {cancellationError && (
                  <p role="alert" className="text-xs text-red-700">
                    {cancellationError}
                  </p>
                )}
                {cancellationConfirmOpen ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                    <span className="font-semibold">Submit this request to Chaveler?</span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={cancellationSubmitting}
                        onClick={() => setCancellationConfirmOpen(false)}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-bold text-slate-600"
                      >
                        Keep booking
                      </button>
                      <button
                        type="submit"
                        disabled={cancellationSubmitting}
                        className="rounded-lg bg-coral px-3 py-1.5 font-bold text-white disabled:opacity-50"
                      >
                        {cancellationSubmitting ? 'Sending…' : 'Confirm request'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="submit"
                    disabled={cancellationSubmitting}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-xs font-bold text-navy hover:border-teal sm:w-auto"
                  >
                    Send request to Chaveler
                  </button>
                )}
              </form>
            )}

            {['Cancellation Requested', 'Date Change Requested'].includes(
              selectedBooking.status,
            ) && (
              <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
                {selectedBooking.changeRequestType ?? 'Change'} request received.
                {selectedBooking.status === 'Cancellation Requested' && (
                  <>
                    {' '}
                    Estimated refundable amount:{' '}
                    <strong>{peso(selectedBooking.refundableAmount)}</strong>. Final amount is
                    subject to the package policy and coordinator review.
                  </>
                )}
              </p>
            )}

            <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                className="flex-1 rounded-xl border border-slate-200 py-3 text-xs font-bold text-navy transition hover:border-navy"
              >
                Close
              </button>
              <Link
                to="/packages"
                onClick={() => setSelectedBooking(null)}
                className="flex-1 rounded-xl bg-navy py-3 text-center text-xs font-bold text-white transition hover:bg-slate-800"
              >
                Book another trip
              </Link>
            </div>
          </div>
        </div>
      )}

      {voucherBooking && (
        <VoucherView booking={voucherBooking} onClose={() => setVoucherBooking(null)} />
      )}
    </div>
  );
}