import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  Check,
  Copy,
  ShieldCheck,
  Tag,
  Ticket,
  Trash2,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { getLineSubtotal, MAX_ADULTS, MAX_CHILDREN, useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { ApiRequestError } from '@/services/apiClient';
import { createBooking, createHitPayCheckout } from '@/services/bookingService';
import Stepper from '@/components/ui/Stepper';
import type { BookingConfirmationDto } from '@/types/travel';

const peso = (value: number) =>
  new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    maximumFractionDigits: 0,
  }).format(value);

const formatDate = (isoDate: string) => {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

const PAYMENT_OPTIONS = [
  { id: 'GCash', subtitle: 'Instant e-wallet transfer' },
  { id: 'Maya', subtitle: 'QR / mobile wallet' },
  { id: 'BDO / BPI Bank Transfer', subtitle: 'Online bank deposit' },
  { id: 'Credit / Debit Card', subtitle: 'Visa, Mastercard, JCB' },
] as const;

export default function Checkout() {
  const { user } = useAuth();
  const {
    items,
    subtotal,
    discount,
    total,
    promoCode,
    promoLabel,
    applyPromo,
    clearPromo,
    updateItem,
    removeItem,
    clear,
  } = useCart();

  const [confirmation, setConfirmation] = useState<BookingConfirmationDto | null>(null);
  const [payment, setPayment] = useState<string>('GCash');
  const [paymentPlan, setPaymentPlan] = useState<'Full Payment' | 'Reservation Deposit'>('Full Payment');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [promoInput, setPromoInput] = useState('');
  const [promoFeedback, setPromoFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const depositAvailable = items.length > 0 && items.every((item) => item.package.allowDepositOption);
  const depositPercent = items[0]?.package.depositPercent ?? 30;
  const packageSubtotal = items.reduce((sum, item) => sum + getLineSubtotal(item), 0);
  const depositBeforeDiscount = items.reduce((sum, item) =>
    sum + getLineSubtotal(item) * item.package.depositPercent / 100, 0);
  const estimatedAmountDueNow = paymentPlan === 'Reservation Deposit'
    ? Math.round((depositBeforeDiscount
      - (packageSubtotal > 0 ? discount * depositBeforeDiscount / packageSubtotal : 0)) * 100) / 100
    : total;
  const companionCount = Math.max(0, items.reduce((count, item) =>
    count + item.adults + item.children, 0) - 1);
  const minPaxViolations = items.filter(
    (item) => item.adults + item.children < (item.package.minPax ?? 1),
  );
  const canSubmitBooking = items.length > 0 && minPaxViolations.length === 0 && !submitting;

  useEffect(() => {
    if (!depositAvailable && paymentPlan === 'Reservation Deposit') setPaymentPlan('Full Payment');
  }, [depositAvailable, paymentPlan]);

  const handleApplyPromo = () => {
    const res = applyPromo(promoInput);
    setPromoFeedback(res);
    if (res.ok) setPromoInput('');
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSubmitBooking) return;

    setSubmitting(true);
    setSubmitError(null);

    try {
      const form = new FormData(event.currentTarget);
      const specialRequests = String(form.get('notes') ?? '').trim();
      const result = await createBooking({
        leadTraveler: {
          name: String(form.get('name') ?? '').trim(),
          email: String(form.get('email') ?? '').trim(),
          phone: String(form.get('phone') ?? '').trim(),
        },
        paymentMethod: payment,
        promoCode: promoCode || undefined,
        ...(specialRequests ? { specialRequests } : {}),
        items: items.map((item) => ({
          package: { id: item.package.id },
          travelDate: item.travelDate,
          adults: item.adults,
          children: item.children,
        })),
        paymentPlan,
        travelerManifest: Array.from({ length: companionCount }, (_, index) => {
          const ageValue = String(form.get(`guestAge-${index}`) ?? '').trim();
          return {
            name: String(form.get(`guestName-${index}`) ?? '').trim(),
            ...(ageValue ? { age: Number(ageValue) } : {}),
          };
        }),
      });

      setConfirmation(result);
      clear();

      try {
        const hitPay = await createHitPayCheckout(result.referenceCode);
        window.location.assign(hitPay.checkoutUrl);
        return;
      } catch (gatewayError) {
        if (!(gatewayError instanceof ApiRequestError && gatewayError.status === 503)) {
          setSubmitError(
            gatewayError instanceof Error
              ? `${gatewayError.message} You can retry online payment from My bookings.`
              : 'Online checkout could not start right now. You can retry payment from My bookings.',
          );
        }
      }
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : 'We could not process your reservation right now. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  if (confirmation) {
    return (
      <div className="mx-auto max-w-xl px-5 py-16 text-center sm:py-20">
        <div className="confirmation-pulse mx-auto grid h-16 w-16 place-items-center rounded-full bg-teal/10 text-teal ring-8 ring-teal/5">
          <Check size={28} strokeWidth={2.5} />
        </div>
        <div className="mt-6 text-xs font-extrabold uppercase tracking-[.18em] text-teal">
          Booking received
        </div>
        <h1 className="mt-2 font-display text-3xl font-extrabold text-navy sm:text-4xl">
          You’re going places.
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-500">
          Your trip is reserved. We’ve sent your itinerary voucher and payment instructions to your
          email.
        </p>

        <div className="mt-8 space-y-3.5 rounded-2xl border border-slate-200 bg-white p-6 text-left shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Reference code</span>
            <button
              type="button"
              onClick={() => handleCopyCode(confirmation.referenceCode)}
              className="touch-target inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 font-mono font-extrabold text-navy transition hover:bg-teal/10 hover:text-teal"
              title="Copy reference code"
            >
              <span>{confirmation.referenceCode}</span>
              {copiedCode ? (
                <Check size={13} className="text-teal" />
              ) : (
                <Copy size={13} className="text-slate-400" />
              )}
            </button>
          </div>
          <div className="flex justify-between text-xs text-slate-500">
            <span>Payment method</span>
            <span className="font-bold text-navy">{payment}</span>
          </div>
          <div className="flex justify-between text-xs text-slate-500">
            <span>{confirmation.remainingBalance > 0 ? 'Deposit due now' : 'Amount due now'}</span>
            <span className="font-display text-sm font-extrabold text-navy">
              {peso(confirmation.amountDueNow)}
            </span>
          </div>
          {confirmation.remainingBalance > 0 && (
            <div className="flex justify-between text-xs text-slate-500">
              <span>Trip total</span>
              <span className="font-bold text-navy">{peso(confirmation.total)}</span>
            </div>
          )}
          <div className="flex justify-between text-xs text-slate-500">
            <span>Remaining balance</span>
            <span className="font-bold text-navy">{peso(confirmation.remainingBalance)}</span>
          </div>
          <div className="rounded-xl border border-amber-200/70 bg-amber-50 p-3.5 text-xs font-medium leading-relaxed text-amber-900">
            <strong className="font-bold">Status: {confirmation.status}.</strong> A Chaveler
            coordinator will verify your {payment} payment and issue your e-voucher shortly.
          </div>
        </div>

        <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            to="/account"
            className="inline-flex items-center justify-center rounded-xl bg-navy px-6 py-3.5 text-sm font-bold text-white transition hover:bg-slate-800"
          >
            View my bookings
          </Link>
          <Link
            to="/packages"
            className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-bold text-navy transition hover:border-navy"
          >
            Explore more trips
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-5 py-12 lg:px-8">
      <Link
        to="/packages"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 transition hover:text-teal"
      >
        <ArrowLeft size={14} /> Continue browsing trips
      </Link>

      <div className="mt-5 max-w-2xl">
        <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[.18em] text-teal">
          <span className="h-px w-6 bg-teal" />
          <span>Secure checkout</span>
        </div>
        <h1 className="mt-2.5 font-display text-3xl font-extrabold tracking-tight text-navy sm:text-4xl">
          Make it official.
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Review your selected dates and guests, then complete your lead traveler details.
        </p>
      </div>

      {items.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 py-20 text-center">
          <Ticket className="mx-auto text-slate-300" size={38} />
          <p className="mt-4 font-display text-lg font-bold text-navy">Nothing to check out yet</p>
          <p className="mt-1 text-sm text-slate-500">
            Add a tour package or day activity to your trip cart first.
          </p>
          <Link
            to="/packages"
            className="mt-5 inline-block rounded-xl bg-navy px-5 py-3 text-xs font-bold text-white transition hover:bg-slate-800"
          >
            Find a trip
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-10 grid gap-10 lg:grid-cols-[1fr_410px]">
          <div className="space-y-6">
            {/* Step 1: Lead Traveler Details */}
            <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-3">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-teal/10 text-xs font-extrabold text-teal">
                  1
                </span>
                <h2 className="font-display text-lg font-bold text-navy">Lead traveler details</h2>
              </div>
              <p className="mt-1.5 text-xs text-slate-500">
                We’ll send your booking confirmation and e-vouchers to these contact details.
              </p>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="text-xs font-bold text-slate-600 sm:col-span-2">
                  Full name
                  <input
                    key={`checkout-name-${user?.id ?? 'guest'}`}
                    name="name"
                    defaultValue={user?.name ?? ''}
                    autoComplete="name"
                    required
                    minLength={2}
                    className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-sm font-medium text-navy outline-none transition focus:border-teal focus:bg-white focus:ring-2 focus:ring-teal/15"
                    placeholder="Juan Dela Cruz"
                  />
                </label>
                <label className="text-xs font-bold text-slate-600">
                  Email address
                  <input
                    key={`checkout-email-${user?.id ?? 'guest'}`}
                    name="email"
                    type="email"
                    defaultValue={user?.email ?? ''}
                    autoComplete="email"
                    required
                    className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-sm font-medium text-navy outline-none transition focus:border-teal focus:bg-white focus:ring-2 focus:ring-teal/15"
                    placeholder="juan@email.com"
                  />
                </label>
                <label className="text-xs font-bold text-slate-600">
                  Mobile number
                  <input
                    key={`checkout-phone-${user?.id ?? 'guest'}`}
                    name="phone"
                    type="tel"
                    defaultValue={user?.phone ?? ''}
                    autoComplete="tel"
                    required
                    minLength={7}
                    className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-sm font-medium text-navy outline-none transition focus:border-teal focus:bg-white focus:ring-2 focus:ring-teal/15"
                    placeholder="+63 917 000 0000"
                  />
                </label>
                <label className="text-xs font-bold text-slate-600 sm:col-span-2">
                  Special requests <span className="font-normal text-slate-400">(optional)</span>
                  <textarea
                    name="notes"
                    rows={2}
                    className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 text-sm font-medium text-navy outline-none transition focus:border-teal focus:bg-white focus:ring-2 focus:ring-teal/15"
                    placeholder="Dietary needs, flight arrival time, or room preferences..."
                  />
                </label>
              </div>
              {companionCount > 0 && (
                <div className="mt-5 border-t border-slate-100 pt-4">
                  <h3 className="text-xs font-bold text-navy">Companion manifest</h3>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Add each accompanying traveler for your tour and insurance records.
                  </p>
                  <div className="mt-3 space-y-3">
                    {Array.from({ length: companionCount }, (_, index) => (
                      <div key={index} className="grid gap-3 sm:grid-cols-[1fr_120px]">
                        <label className="text-xs font-semibold text-slate-600">
                          Traveler {index + 2} name
                          <input name={`guestName-${index}`} required maxLength={160}
                            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2.5 text-sm text-navy outline-none focus:border-teal" />
                        </label>
                        <label className="text-xs font-semibold text-slate-600">
                          Age
                          <input name={`guestAge-${index}`} type="number" min={0} max={120}
                            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2.5 text-sm text-navy outline-none focus:border-teal" />
                        </label>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Step 2: Payment Option */}
            <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-3">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-teal/10 text-xs font-extrabold text-teal">
                  2
                </span>
                <h2 className="font-display text-lg font-bold text-navy">Choose payment option</h2>
              </div>
              <p className="mt-1.5 text-xs text-slate-500">
                Select how you’d like to settle your reservation once confirmed.
              </p>

              <div className="mt-5 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Payment plan">
                {([
                  { id: 'Full Payment' as const, description: `Pay ${peso(total)} now` },
                  {
                    id: 'Reservation Deposit' as const,
                    description: depositAvailable
                      ? `${depositPercent}% now; balance due 7 days before travel`
                      : 'Unavailable: one or more selected trips require full payment',
                  },
                ]).map((plan) => {
                  const disabled = plan.id === 'Reservation Deposit' && !depositAvailable;
                  return (
                    <button key={plan.id} type="button" role="radio" aria-checked={paymentPlan === plan.id}
                      disabled={disabled} onClick={() => setPaymentPlan(plan.id)}
                      className={`rounded-xl border p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-40 ${
                        paymentPlan === plan.id ? 'border-teal bg-teal/5 text-teal ring-1 ring-teal'
                          : 'border-slate-200 text-slate-700 hover:border-slate-300'
                      }`}>
                      <span className="block text-sm font-bold">{plan.id}</span>
                      <span className="mt-1 block text-[11px] font-normal text-slate-500">{plan.description}</span>
                    </button>
                  );
                })}
              </div>

              <div
                role="radiogroup"
                aria-label="Payment method"
                className="mt-5 grid gap-3 sm:grid-cols-2"
              >
                {PAYMENT_OPTIONS.map((option) => {
                  const selected = payment === option.id;
                  return (
                    <button
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setPayment(option.id)}
                      key={option.id}
                      className={`rounded-xl border p-4 text-left text-sm font-bold transition ${
                        selected
                          ? 'border-teal bg-teal/5 text-teal ring-1 ring-teal'
                          : 'border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50/50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span>{option.id}</span>
                        {selected && <Check size={16} strokeWidth={2.5} />}
                      </div>
                      <span className="mt-1 block text-[11px] font-normal text-slate-500">
                        {option.subtitle}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Sticky Trip Summary with Inline Guest Editing & Promo Voucher */}
          <aside className="h-fit rounded-2xl border border-slate-200/90 bg-white p-6 shadow-lg shadow-navy/5 lg:sticky lg:top-24">
            <h2 className="font-display text-lg font-bold text-navy">Your trip summary</h2>

            <div className="mt-5 space-y-4 divide-y divide-slate-100">
              {items.map((item) => {
                const lineSubtotal = getLineSubtotal(item);

                return (
                  <div className="pt-4 first:pt-0" key={item.id}>
                    <div className="flex gap-3">
                      <img
                        src={item.package.imageUrl}
                        alt={item.package.title}
                        className="h-16 w-16 shrink-0 rounded-xl object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="line-clamp-2 text-sm font-bold leading-snug text-navy">
                            {item.package.title}
                          </p>
                          <button
                            type="button"
                            onClick={() => removeItem(item.id)}
                            aria-label={`Remove ${item.package.title}`}
                            className="rounded-lg p-1 text-slate-400 transition hover:bg-coral/10 hover:text-coral"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                        <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                          <CalendarDays size={12} className="text-teal" />
                          {formatDate(item.travelDate)}
                        </p>
                      </div>
                    </div>

                    {/* Inline Guest Count Controls */}
                    <div className="mt-3 space-y-2 rounded-xl bg-slate-50/90 p-3">
                      <Stepper
                        label="Adults"
                        value={item.adults}
                        min={1}
                        max={Math.min(MAX_ADULTS, Math.max(1, (item.package.maxSlotsPerDate || MAX_ADULTS) - item.children))}
                        onChange={(adults) => updateItem(item.id, { adults })}
                      />
                      <Stepper
                        label="Children (50% off)"
                        value={item.children}
                        min={0}
                        max={Math.min(MAX_CHILDREN, Math.max(0, (item.package.maxSlotsPerDate || MAX_CHILDREN) - item.adults))}
                        onChange={(children) => updateItem(item.id, { children })}
                      />
                      {item.adults + item.children < (item.package.minPax ?? 1) && (
                        <p role="alert" className="text-[11px] font-semibold text-coral">
                          Minimum {item.package.minPax} travelers required for this package.
                        </p>
                      )}
                    </div>

                    <div className="mt-2.5 flex items-center justify-between text-xs">
                      <span className="text-slate-400">Trip subtotal</span>
                      <span className="font-bold text-navy">{peso(lineSubtotal)}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Promo Code Input */}
            <div className="mt-5 border-t border-slate-100 pt-4">
              {promoCode ? (
                <div className="flex items-center justify-between rounded-xl border border-teal/25 bg-teal/5 px-3 py-2.5 text-xs">
                  <div className="flex items-center gap-2 font-bold text-teal">
                    <Tag size={13} />
                    <span>
                      {promoCode} <span className="font-normal text-slate-600">({promoLabel})</span>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      clearPromo();
                      setPromoFeedback(null);
                    }}
                    aria-label="Remove promo code"
                    className="rounded-md p-1 text-slate-400 hover:text-navy"
                  >
                    <X size={13} />
                  </button>
                </div>
              ) : (
                <div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleApplyPromo();
                        }
                      }}
                      placeholder="Voucher code (e.g. CHAVELER5)"
                      className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2 text-xs font-semibold uppercase text-navy outline-none placeholder:normal-case placeholder:font-normal focus:border-teal focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={handleApplyPromo}
                      className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-navy transition hover:border-teal hover:text-teal"
                    >
                      Apply
                    </button>
                  </div>
                  {promoFeedback && (
                    <p
                      className={`mt-1.5 text-[11px] font-semibold ${
                        promoFeedback.ok ? 'text-teal' : 'text-coral'
                      }`}
                    >
                      {promoFeedback.message}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Totals Breakdown */}
            <div className="mt-4 space-y-2 border-t border-slate-200 pt-4">
              {discount > 0 && (
                <>
                  <div className="flex justify-between text-xs text-slate-500">
                    <span>Subtotal</span>
                    <span className="font-semibold text-navy">{peso(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-xs font-bold text-teal">
                    <span>Voucher discount</span>
                    <span>-{peso(discount)}</span>
                  </div>
                </>
              )}
              <div className="flex items-baseline justify-between pt-1">
                <span className="text-sm font-semibold text-slate-500">Due today</span>
                <span className="font-display text-2xl font-extrabold text-navy">{peso(estimatedAmountDueNow)}</span>
              </div>
              <div className="flex justify-between text-xs text-slate-500">
                <span>Trip total</span><span>{peso(total)}</span>
              </div>
              {paymentPlan === 'Reservation Deposit' && (
                <div className="flex justify-between text-xs text-slate-500">
                  <span>Balance due 7 days before travel</span>
                  <span>{peso(total - estimatedAmountDueNow)}</span>
                </div>
              )}
            </div>

            {submitError && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700"
              >
                <AlertCircle size={15} className="mt-0.5 shrink-0" />
                <span>{submitError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={!canSubmitBooking}
              className="touch-target mt-5 w-full rounded-xl bg-coral py-3.5 text-sm font-bold text-white shadow-lg shadow-coral/25 transition hover:bg-orange-600 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Starting checkout...' : `Reserve & pay · ${peso(estimatedAmountDueNow)}`}
            </button>

            <p className="mt-4 text-center text-[11px] font-medium text-slate-400">
              <ShieldCheck size={13} className="mr-1 inline text-teal" />
              Secure checkout via HitPay · Instant confirmation on completion
            </p>
          </aside>
        </form>
      )}
    </div>
  );
} 