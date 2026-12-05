import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  Check,
  Copy,
  Download,
  Filter,
  Mail,
  MapPin,
  Search,
  Users,
  X,
} from 'lucide-react';
import {
  getAdminBookingDetails,
  getAdminBookings,
  getAdminPaymentProof,
  rejectAdminBookingPayment,
  updateAdminBookingNotes,
  updateAdminBookingStatus,
  verifyAdminBookingPayment,
} from '@/services/adminService';
import { useDialogA11y } from '@/hooks/useDialogA11y';
import { escapeCsvCell } from '@/utils/format';
import type { AdminBooking, AdminBookingDetails, AdminBookingStatus } from '@/admin/types';
import AdminStatusBadge from '@/components/ui/AdminStatusBadge';

const peso = (value: number) =>
  new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    maximumFractionDigits: 0,
  }).format(value);

const STATUSES: Array<'All' | AdminBookingStatus> = [
  'All',
  'Confirmed',
  'Pending Payment',
  'Payment Submitted',
  'Needs Review',
  'Cancellation Requested',
  'Date Change Requested',
  'Cancelled',
  'Completed',
];

export default function AdminBookings() {
  const [items, setItems] = useState<AdminBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<'All' | AdminBookingStatus>('All');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [selectedDetails, setSelectedDetails] = useState<AdminBookingDetails | null>(null);
  const [notes, setNotes] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);
  const [rejectingOpen, setRejectingOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState(
    'Receipt needs re-upload. Please provide a clearer image showing the transaction reference and amount.',
  );
  const [proofPreviewUrl, setProofPreviewUrl] = useState<string | null>(null);
  const [proofPreviewError, setProofPreviewError] = useState<string | null>(null);
  const drawerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    let active = true;
    void getAdminBookings()
      .then((data) => {
        if (active) setItems(data);
      })
      .catch((error: unknown) => {
        if (active) setLoadError(error instanceof Error ? error.message : 'Could not load bookings.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedBooking = useMemo(
    () => items.find((b) => b.id === selectedId) ?? null,
    [items, selectedId],
  );

  useDialogA11y(Boolean(selectedBooking), () => setSelectedId(null), drawerRef);

  useEffect(() => {
    setRejectingOpen(false);
    setMutationError(null);
  }, [selectedId]);

  useEffect(() => {
    if (!selectedId) {
      setSelectedDetails(null);
      return;
    }
    let active = true;
    setSelectedDetails(null);
    void getAdminBookingDetails(selectedId)
      .then((details) => {
        if (active) {
          setSelectedDetails(details);
          setNotes(details.booking.coordinatorNotes ?? '');
        }
      })
      .catch((error: unknown) => {
        if (active) setMutationError(error instanceof Error ? error.message : 'Could not load booking details.');
      });
    return () => {
      active = false;
    };
  }, [selectedId]);

  useEffect(() => {
    if (!selectedBooking?.paymentProofUrl) {
      setProofPreviewUrl(null);
      setProofPreviewError(null);
      return;
    }
    let active = true;
    let objectUrl: string | null = null;
    setProofPreviewUrl(null);
    setProofPreviewError(null);
    void getAdminPaymentProof(selectedBooking.id)
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob);
        if (active) setProofPreviewUrl(objectUrl);
        else URL.revokeObjectURL(objectUrl);
      })
      .catch((error: unknown) => {
        if (active) setProofPreviewError(error instanceof Error ? error.message : 'Could not load receipt.');
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [selectedBooking?.id, selectedBooking?.paymentProofUrl]);

  useEffect(() => {
    if (!selectedBooking) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedId(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedBooking]);

  const countsByStatus = useMemo(() => {
    const map: Record<string, number> = { All: items.length };
    for (const item of items) {
      map[item.status] = (map[item.status] ?? 0) + 1;
    }
    return map;
  }, [items]);

  const filtered = useMemo(
    () =>
      items.filter(
        (item) =>
          (status === 'All' || item.status === status) &&
          `${item.traveler} ${item.email} ${item.referenceCode} ${item.packageTitle} ${item.destination}`
            .toLowerCase()
            .includes(query.toLowerCase()),
      ),
    [items, query, status],
  );

  const updateBookingStatus = async (id: string, nextStatus: AdminBookingStatus) => {
    setMutationError(null);
    try {
      const updated = await updateAdminBookingStatus(id, nextStatus);
      setItems((prev) => prev.map((item) => (item.id === id ? updated : item)));
      setSelectedDetails((current) => current ? { ...current, booking: updated } : current);
    } catch (error) {
      setMutationError(error instanceof Error ? error.message : 'Could not update booking status.');
    }
  };

  const verifyPayment = async () => {
    if (!selectedBooking) return;
    setMutationError(null);
    try {
      const updated = await verifyAdminBookingPayment(selectedBooking.id);
      setItems((previous) => previous.map((item) => item.id === updated.id ? updated : item));
      setSelectedDetails((current) => current ? { ...current, booking: updated } : current);
    } catch (error) {
      setMutationError(error instanceof Error ? error.message : 'Could not verify payment.');
    }
  };

  const rejectPayment = async () => {
    if (!selectedBooking) return;
    const trimmedReason = rejectionReason.trim();
    if (!trimmedReason) {
      setMutationError('Provide a reason before rejecting payment proof.');
      return;
    }
    setMutationError(null);
    try {
      const updated = await rejectAdminBookingPayment(selectedBooking.id, trimmedReason);
      setItems((previous) => previous.map((item) => item.id === updated.id ? updated : item));
      setSelectedDetails((current) => current ? { ...current, booking: updated } : current);
      setRejectingOpen(false);
    } catch (error) {
      setMutationError(error instanceof Error ? error.message : 'Could not reject payment proof.');
    }
  };

  const saveNotes = async () => {
    if (!selectedBooking) return;
    setSavingNotes(true);
    setMutationError(null);
    try {
      const updated = await updateAdminBookingNotes(selectedBooking.id, notes);
      setItems((previous) => previous.map((item) => item.id === updated.id ? updated : item));
      setSelectedDetails((current) => current ? { ...current, booking: updated } : current);
    } catch (error) {
      setMutationError(error instanceof Error ? error.message : 'Could not save coordinator notes.');
    } finally {
      setSavingNotes(false);
    }
  };

  const handleExportCsv = () => {
    const headers = ['Reference', 'Traveler', 'Email', 'Package', 'Destination', 'Travel Date', 'Guests', 'Amount', 'Status'];
    const rows = filtered.map((b) => [
      escapeCsvCell(b.referenceCode),
      escapeCsvCell(b.traveler),
      escapeCsvCell(b.email),
      escapeCsvCell(b.packageTitle),
      escapeCsvCell(b.destination),
      escapeCsvCell(b.travelDate),
      escapeCsvCell(b.guests),
      escapeCsvCell(b.amount),
      escapeCsvCell(b.status),
    ]);
    const csv = [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `chaveler-bookings-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const copyReference = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedRef(true);
      setTimeout(() => setCopiedRef(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="text-xs font-extrabold uppercase tracking-[.18em] text-teal">
            Operations
          </div>
          <h1 className="mt-2 font-display text-3xl font-extrabold text-navy">Bookings</h1>
          <p className="mt-2 text-sm text-slate-500">
            Review payments, inspect guest manifests, and keep every trip moving.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filtered.length === 0}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-bold text-navy shadow-sm transition hover:border-teal hover:text-teal disabled:opacity-50"
        >
          <Download size={15} /> Export CSV ({filtered.length})
        </button>
      </div>

      {/* Filter Bar */}
      <div className="mt-8 rounded-2xl border border-slate-200/90 bg-white p-3 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="flex flex-1 items-center gap-2 rounded-xl bg-slate-50 px-3.5 ring-1 ring-slate-200/60 transition focus-within:bg-white focus-within:ring-2 focus-within:ring-teal">
            <Search size={16} className="shrink-0 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search traveler, reference code, or package..."
              className="w-full bg-transparent py-2.5 text-sm text-navy outline-none placeholder:text-slate-400"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="rounded-full p-1 text-slate-400 hover:text-navy"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-1 lg:pb-0" role="tablist">
            {STATUSES.map((item) => {
              const count = countsByStatus[item] ?? 0;
              return (
                <button
                  type="button"
                  role="tab"
                  aria-selected={status === item}
                  onClick={() => setStatus(item)}
                  key={item}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-bold transition ${
                    status === item
                      ? 'bg-navy text-white shadow-sm'
                      : 'bg-slate-50 text-slate-500 hover:bg-slate-100 hover:text-navy'
                  }`}
                >
                  <span>{item}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                      status === item ? 'bg-white/20 text-white' : 'bg-slate-200/70 text-slate-600'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between text-xs text-slate-400">
        <span>
          Showing <strong className="text-navy">{filtered.length}</strong> of {items.length} bookings
        </span>
        <span className="flex items-center gap-1">
          <Filter size={13} /> Click any row to inspect or update status
        </span>
      </div>

      {/* Table */}
      <div className="mt-3 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[940px] text-left">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                <th className="px-5 py-4">Traveler &amp; Ref</th>
                <th className="px-5 py-4">Trip</th>
                <th className="px-5 py-4">Travel date</th>
                <th className="px-5 py-4">Guests</th>
                <th className="px-5 py-4">Amount</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loadError ? (
                <tr><td colSpan={7} role="alert" className="px-5 py-12 text-center text-sm text-red-700">{loadError}</td></tr>
              ) : loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-xs text-slate-400">
                    Loading bookings...
                  </td>
                </tr>
              ) : filtered.length > 0 ? (
                filtered.map((booking) => (
                  <tr
                    onClick={() => setSelectedId(booking.id)}
                    className="cursor-pointer text-xs transition hover:bg-slate-50/90"
                    key={booking.id}
                  >
                    <td className="px-5 py-4">
                      <div className="font-bold text-navy">{booking.traveler}</div>
                      <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                        {booking.referenceCode}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="font-bold text-navy">{booking.packageTitle}</div>
                      <div className="mt-0.5 text-[11px] text-slate-400">{booking.destination}</div>
                    </td>
                    <td className="px-5 py-4 font-medium text-slate-600">{booking.travelDate}</td>
                    <td className="px-5 py-4 font-semibold text-slate-600">{booking.guests} pax</td>
                    <td className="px-5 py-4 font-extrabold tabular-nums text-navy">
                      {peso(booking.amount)}
                    </td>
                    <td className="px-5 py-4">
                      <AdminStatusBadge value={booking.status} />
                    </td>
                    <td className="px-5 py-4 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedId(booking.id);
                        }}
                        className="rounded-lg px-2.5 py-1.5 text-xs font-bold text-teal transition hover:bg-teal/10"
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="px-5 py-14 text-center text-xs text-slate-500">
                    No bookings match your current filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Booking Inspection & Status Drawer */}
      {selectedBooking && (
        <div
          onClick={() => setSelectedId(null)}
          className="overlay-reveal fixed inset-0 z-50 bg-navy/40 backdrop-blur-sm"
        >
          <aside
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="Booking details"
            onClick={(e) => e.stopPropagation()}
            className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
          >
            <div className="flex items-start justify-between border-b border-slate-100 px-6 py-5">
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-teal">
                  Booking record
                </div>
                <h2 className="mt-1 font-display text-xl font-extrabold text-navy">
                  {selectedBooking.traveler}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label="Close drawer"
                className="touch-target grid place-items-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-navy"
              >
                <X size={17} />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto p-6">
              {/* Reference & Status */}
              <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-slate-50 p-4">
                <div>
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Reference code
                  </span>
                  <button
                    type="button"
                    onClick={() => copyReference(selectedBooking.referenceCode)}
                    className="mt-1 inline-flex items-center gap-1.5 font-mono text-sm font-extrabold text-navy hover:text-teal"
                  >
                    {selectedBooking.referenceCode}
                    {copiedRef ? (
                      <Check size={13} className="text-teal" />
                    ) : (
                      <Copy size={13} className="text-slate-400" />
                    )}
                  </button>
                </div>
                <AdminStatusBadge value={selectedBooking.status} />
              </div>

              {/* Trip Breakdown */}
              <div className="space-y-3 text-xs">
                <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                  Trip summary
                </h3>
                <div className="rounded-2xl border border-slate-200/80 p-4 space-y-3">
                  <div className="font-display text-sm font-bold text-navy">
                    {selectedBooking.packageTitle}
                  </div>
                  <div className="flex items-center gap-2 text-slate-600">
                    <MapPin size={14} className="text-teal" />
                    <span>{selectedBooking.destination}</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-600">
                    <CalendarDays size={14} className="text-teal" />
                    <span>Travel date: {selectedBooking.travelDate}</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-600">
                    <Users size={14} className="text-teal" />
                    <span>{selectedBooking.guests} guests</span>
                  </div>
                  <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                    <span className="font-semibold text-slate-500">Total amount</span>
                    <span className="font-display text-base font-extrabold text-navy">
                      {peso(selectedBooking.amount)}
                    </span>
                  </div>
                </div>
              </div>

              {selectedDetails ? (
                <>
                  <div className="space-y-3 text-xs">
                    <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                      Traveler manifest
                    </h3>
                    <div className="rounded-2xl border border-slate-200/80 p-4">
                      <p className="font-bold text-navy">{selectedBooking.email}</p>
                      {selectedBooking.leadTravelerPhone && <p className="mt-1 text-slate-500">{selectedBooking.leadTravelerPhone}</p>}
                      <ul className="mt-2 space-y-1 text-slate-600">
                        {(selectedBooking.travelerManifest ?? []).map((guest, index) => (
                          <li key={`${guest.name}-${index}`}>{guest.name}{guest.age != null ? ` · age ${guest.age}` : ''}</li>
                        ))}
                        {(!selectedBooking.travelerManifest || selectedBooking.travelerManifest.length === 0)
                          && <li>Lead traveler only</li>}
                      </ul>
                    </div>
                  </div>

                  <div className="space-y-3 text-xs">
                    <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">Line items &amp; payment</h3>
                    <div className="rounded-2xl border border-slate-200/80 p-4">
                      {selectedDetails.items.map((line, index) => (
                        <div key={`${line.packageTitle}-${index}`} className="mb-3 border-b border-slate-100 pb-3 last:mb-0 last:border-0 last:pb-0">
                          <p className="font-bold text-navy">{line.packageTitle} · {line.travelDate}</p>
                          <p className="mt-1 text-slate-500">{line.adults} adults, {line.children} children</p>
                          <p className="mt-1 text-slate-500">Adult {peso(line.adultUnitPrice)} · Child {peso(line.childUnitPrice)}</p>
                        </div>
                      ))}
                      <div className="space-y-1.5 border-t border-slate-100 pt-3">
                        <div className="flex justify-between"><span>Total</span><strong>{peso(selectedBooking.amount)}</strong></div>
                        <div className="flex justify-between"><span>Paid</span><strong>{peso(selectedBooking.paidAmount)}</strong></div>
                        <div className="flex justify-between"><span>Balance</span><strong>{peso(selectedBooking.remainingBalance)}</strong></div>
                        {selectedBooking.voucherCode && <div className="flex justify-between"><span>E-voucher</span><strong className="font-mono">{selectedBooking.voucherCode}</strong></div>}
                        {selectedBooking.paymentMethod && <div className="flex justify-between"><span>Method</span><strong>{selectedBooking.paymentMethod}</strong></div>}
                      </div>
                    </div>
                  </div>

                  {selectedBooking.paymentProofUrl && (
                    <div className="space-y-2">
                      <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">Payment proof</h3>
                      {proofPreviewError && <p role="alert" className="text-xs text-red-700">{proofPreviewError}</p>}
                      {/\.pdf$/i.test(selectedBooking.paymentProofUrl) ? (
                        <a target="_blank" rel="noreferrer" href={proofPreviewUrl ?? undefined}
                          className="block rounded-xl border border-teal/20 bg-teal/5 p-3 text-xs font-bold text-teal">
                          {proofPreviewUrl ? `Open uploaded PDF · ${selectedBooking.transactionReference}` : 'Loading receipt…'}
                        </a>
                      ) : (
                        <a target="_blank" rel="noreferrer" href={proofPreviewUrl ?? undefined}>
                          <img src={proofPreviewUrl ?? ''} alt="Uploaded payment receipt"
                            className="max-h-64 w-full rounded-xl border border-slate-200 object-contain" />
                        </a>
                      )}
                    </div>
                  )}

                  {(selectedBooking.status === 'Cancellation Requested' || selectedBooking.status === 'Date Change Requested')
                    && <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                      <strong>{selectedBooking.status}: {selectedBooking.changeRequestType}</strong>
                      <p className="mt-1">{selectedBooking.cancellationReason}</p>
                      {selectedBooking.status === 'Cancellation Requested' && (
                        <p className="mt-1">Estimated refund: <strong>{peso(selectedBooking.refundableAmount)}</strong></p>
                      )}
                    </div>}

                  <div className="space-y-2">
                    <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">Coordinator notes</h3>
                    <textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={3} maxLength={4000}
                      className="w-full rounded-xl border border-slate-200 p-3 text-xs text-navy outline-none focus:border-teal" />
                    <button type="button" onClick={saveNotes} disabled={savingNotes}
                      className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-navy disabled:opacity-50">
                      {savingNotes ? 'Saving…' : 'Save notes'}
                    </button>
                  </div>
                </>
              ) : (
                <p className="text-xs text-slate-400">Loading full booking details…</p>
              )}

              {/* Quick Status Actions */}
              <div className="space-y-2.5">
                {mutationError && (
                  <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                    {mutationError}
                  </p>
                )}
                <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                  Update booking status
                </h3>
                {selectedBooking.status === 'Payment Submitted' && (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={verifyPayment}
                        className="rounded-xl bg-teal px-3 py-2.5 text-xs font-bold text-white transition hover:bg-teal-700"
                      >
                        Verify Payment &amp; Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setRejectingOpen((prev) => !prev)}
                        className="rounded-xl border border-coral px-3 py-2.5 text-xs font-bold text-coral transition hover:bg-coral/5"
                      >
                        Reject / Re-upload
                      </button>
                    </div>
                    {rejectingOpen && (
                      <div className="space-y-2 rounded-xl border border-coral/30 bg-orange-50/60 p-3">
                        <label className="block text-[11px] font-bold text-navy">
                          Reason shown to traveler
                          <textarea
                            rows={2}
                            value={rejectionReason}
                            onChange={(e) => setRejectionReason(e.target.value)}
                            className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white p-2 text-xs text-navy outline-none focus:border-coral"
                          />
                        </label>
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setRejectingOpen(false)}
                            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={rejectPayment}
                            className="rounded-lg bg-coral px-3 py-1.5 text-xs font-bold text-white"
                          >
                            Confirm rejection
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
                {selectedBooking.status === 'Confirmed' && (
                  <button type="button" onClick={() => updateBookingStatus(selectedBooking.id, 'Completed')}
                    className="w-full rounded-xl bg-navy px-3 py-2.5 text-xs font-bold text-white">
                    Mark Trip Completed
                  </button>
                )}
                {selectedBooking.status === 'Cancellation Requested' && (
                  <button type="button" onClick={() => updateBookingStatus(selectedBooking.id, 'Cancelled')}
                    className="w-full rounded-xl bg-coral px-3 py-2.5 text-xs font-bold text-white">
                    Process Cancellation
                  </button>
                )}
                {selectedBooking.status === 'Date Change Requested' && (
                  <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                    Coordinate the requested travel date with the traveler, then record the resolution in coordinator notes.
                  </p>
                )}
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      'Pending Payment',
                      'Needs Review',
                      'Cancelled',
                      'Completed',
                    ] as AdminBookingStatus[]
                  ).filter((st) => st !== 'Cancelled' || selectedBooking.status === 'Cancellation Requested').map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => updateBookingStatus(selectedBooking.id, st)}
                      className={`rounded-xl border px-3 py-2.5 text-left text-xs font-bold transition ${
                        selectedBooking.status === st
                          ? 'border-teal bg-teal/10 text-teal'
                          : 'border-slate-200 text-slate-600 hover:border-navy hover:text-navy'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="border-t border-slate-100 p-5">
              <a
                href={`mailto:${selectedBooking.email}?subject=Chaveler%20Booking%20${selectedBooking.referenceCode}`}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-navy py-3 text-xs font-bold text-white transition hover:bg-slate-800"
              >
                <Mail size={14} /> Email {selectedBooking.traveler.split(' ')[0]}
              </a>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}