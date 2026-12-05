import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Clock3,
  FileText,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useDialogA11y } from '@/hooks/useDialogA11y';
import { submitVisaInquiry } from '@/services/visaService';
import { getLocalYearMonth } from '@/utils/format';
import type { VisaCountryDto, VisaInquiryDto } from '@/types/travel';

const peso = (value: number) =>
  new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    maximumFractionDigits: 0,
  }).format(value);

export default function VisaModal({
  onClose,
  initialCountry,
  countries,
}: {
  onClose: () => void;
  initialCountry?: string;
  countries: VisaCountryDto[];
}) {
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const location = useLocation();
  const dialogRef = useRef<HTMLDivElement>(null);
  const [country, setCountry] = useState(initialCountry ?? countries[0]?.country ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submissionError, setSubmissionError] = useState<string | null>(null);

  useDialogA11y(true, onClose, dialogRef);

  useEffect(() => {
    if (initialCountry) setCountry(initialCountry);
  }, [initialCountry]);

  useEffect(() => {
    if (!country && countries.length > 0) setCountry(countries[0].country);
  }, [country, countries]);

  const activeCountry = countries.find((item) => item.country === country);
  const currentMonth = getLocalYearMonth();

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setSubmissionError(null);
    const form = new FormData(event.currentTarget);

    try {
      await submitVisaInquiry({
        country,
        purpose: String(form.get('purpose') ?? 'Tourism') as VisaInquiryDto['purpose'],
        name: String(form.get('name') ?? '').trim(),
        email: String(form.get('email') ?? '').trim(),
        travelDate: String(form.get('travelDate') ?? currentMonth),
      });
      setSubmitted(true);
    } catch (error) {
      setSubmissionError(error instanceof Error ? error.message : 'Could not submit your inquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div
      onClick={onClose}
      className="overlay-reveal fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-navy/50 p-0 backdrop-blur-sm sm:items-center sm:p-5"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="visa-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-100 px-6 pb-4 pt-6 sm:px-8 sm:pt-7">
          <div>
            <div className="text-xs font-extrabold uppercase tracking-[.16em] text-teal">
              Visa concierge
            </div>
            <h2
              id="visa-modal-title"
              className="mt-1.5 font-display text-2xl font-extrabold text-navy"
            >
              Let’s make it simple.
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close visa modal"
            className="touch-target grid place-items-center rounded-full bg-slate-100 text-slate-500 transition hover:bg-slate-200 hover:text-navy"
          >
            <X size={18} />
          </button>
        </div>

        <div className="scroll-boundary min-h-0 flex-1 overflow-y-auto px-6 pb-6 pt-5 sm:px-8 sm:pb-8">
        {submitted ? (
          <div className="py-10 text-center">
            <div className="confirmation-pulse mx-auto grid h-14 w-14 place-items-center rounded-full bg-teal/10 text-teal ring-8 ring-teal/5">
              <Check size={24} strokeWidth={2.5} />
            </div>
            <h3 className="mt-5 font-display text-xl font-extrabold text-navy">
              Inquiry received
            </h3>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-slate-500">
              Your <span className="font-bold text-navy">{country}</span> visa inquiry is recorded.
              Our team will guide you through the application and documents. Pay the handling fee in
              cash at any Chaveler office or branch; no online checkout is required.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="touch-target mt-6 rounded-xl bg-navy px-6 py-3 text-sm font-bold text-white transition hover:bg-slate-800"
            >
              Done
            </button>
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            <label className="block text-xs font-bold text-slate-600">
              Destination
              <div className="relative mt-2">
                <select
                  required
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full cursor-pointer appearance-none rounded-xl border border-slate-200 bg-slate-50/60 py-3 pl-4 pr-10 text-sm font-semibold text-navy outline-none transition focus:border-teal focus:bg-white focus:ring-2 focus:ring-teal/15"
                >
                  {countries.map((item) => (
                    <option key={item.id} value={item.country}>
                      {item.flag} {item.country}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={16}
                  className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
              </div>
            </label>
            {countries.length === 0 && (
              <p role="alert" className="rounded-xl bg-red-50 p-3 text-xs text-red-800">
                Visa destinations could not be loaded. Please try again later.
              </p>
            )}

            {/* Instant Country Snapshot & Requirements */}
            {activeCountry && (
              <div className="space-y-3 rounded-2xl border border-teal/20 bg-teal/[0.04] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-600">
                    <Clock3 size={14} className="text-teal" />
                    {activeCountry.processingDays}
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-600">
                    <FileText size={14} className="text-teal" />
                    {activeCountry.documents.length} key docs
                  </span>
                  <span className="font-extrabold text-navy">
                    From {peso(activeCountry.fee)}
                  </span>
                </div>

                {activeCountry.documents.length > 0 && (
                  <div className="border-t border-teal/15 pt-3">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-teal">
                      Key requirements
                    </p>
                    <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
                      {activeCountry.documents.map((doc) => (
                        <li key={doc} className="flex items-start gap-1.5 text-xs text-slate-700">
                          <Check size={13} className="mt-0.5 shrink-0 text-teal" />
                          <span>{doc}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {authLoading ? (
              <div className="flex items-center justify-center gap-3 py-8 text-sm font-semibold text-slate-500">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-teal border-t-transparent" />
                Checking your account…
              </div>
            ) : !isAuthenticated ? (
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 text-center">
                <ShieldCheck className="mx-auto text-teal" size={24} />
                <h3 className="mt-2.5 font-display text-lg font-extrabold text-navy">
                  Sign in to apply for visa assistance
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                  Review the requirements above anytime. When you’re ready to submit an application,
                  sign in or create a Chaveler account.
                </p>
                <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-center">
                  <Link
                    to="/sign-in"
                    state={{
                      from: activeCountry
                        ? {
                            pathname: '/visa-assistance',
                            search: `?country=${encodeURIComponent(activeCountry.country)}&apply=1`,
                          }
                        : location,
                    }}
                    className="rounded-xl bg-coral px-5 py-2.5 text-xs font-bold text-white transition hover:bg-orange-600"
                  >
                    Sign in to apply
                  </Link>
                  <Link
                    to="/sign-up"
                    state={{
                      from: activeCountry
                        ? {
                            pathname: '/visa-assistance',
                            search: `?country=${encodeURIComponent(activeCountry.country)}&apply=1`,
                          }
                        : location,
                    }}
                    className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-xs font-bold text-navy transition hover:border-teal hover:text-teal"
                  >
                    Create account
                  </Link>
                </div>
                <Link
                  to={
                    activeCountry
                      ? `/visa-assistance?country=${encodeURIComponent(activeCountry.country)}`
                      : '/visa-assistance'
                  }
                  onClick={onClose}
                  className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-teal hover:underline"
                >
                  View full step-by-step process <ArrowRight size={13} />
                </Link>
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-4">
                <label className="block text-xs font-bold text-slate-600">
                  Visa purpose
                  <select
                    name="purpose"
                    defaultValue="Tourism"
                    required
                    className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-sm font-medium text-navy outline-none transition focus:border-teal focus:bg-white focus:ring-2 focus:ring-teal/15"
                  >
                    <option value="Tourism">Tourism</option>
                    <option value="Business">Business</option>
                    <option value="Visiting relatives">Visiting relatives</option>
                    <option value="Other">Other</option>
                  </select>
                </label>

                <label className="block text-xs font-bold text-slate-600">
                  Full name
                  <input
                    key={`visa-name-${user?.id ?? 'guest'}`}
                    name="name"
                    defaultValue={user?.name ?? ''}
                    autoComplete="name"
                    required
                    className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-sm font-medium text-navy outline-none transition focus:border-teal focus:bg-white focus:ring-2 focus:ring-teal/15"
                    placeholder="Juan Dela Cruz"
                  />
                </label>

                <div className="grid gap-3.5 sm:grid-cols-2">
                  <label className="block text-xs font-bold text-slate-600">
                    Email address
                    <input
                      key={`visa-email-${user?.id ?? 'guest'}`}
                      name="email"
                      type="email"
                      defaultValue={user?.email ?? ''}
                      autoComplete="email"
                      required
                      className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-sm font-medium text-navy outline-none transition focus:border-teal focus:bg-white focus:ring-2 focus:ring-teal/15"
                      placeholder="you@example.com"
                    />
                  </label>

                  <label className="block text-xs font-bold text-slate-600">
                    Target travel month
                    <div className="relative mt-2">
                      <input
                        name="travelDate"
                        type="month"
                        min={currentMonth}
                        defaultValue={currentMonth}
                        required
                        className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-3 text-sm font-medium text-navy outline-none transition focus:border-teal focus:bg-white focus:ring-2 focus:ring-teal/15"
                      />
                    </div>
                  </label>
                </div>

                {submissionError && (
                  <p role="alert" className="rounded-xl bg-red-50 p-3 text-xs text-red-800">
                    {submissionError}
                  </p>
                )}
                <p className="text-center text-[11px] font-medium text-slate-400">
                  Handling fees are paid in cash at a Chaveler office or branch. No online checkout.
                </p>
                <button
                  type="submit"
                  disabled={submitting || countries.length === 0}
                  className="touch-target mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-coral py-3.5 text-sm font-bold text-white shadow-lg shadow-coral/25 transition hover:bg-orange-600 active:scale-[0.99] disabled:opacity-60"
                >
                  {submitting ? (
                    'Sending request...'
                  ) : (
                    <>
                      Apply for visa assistance <ArrowRight size={16} />
                    </>
                  )}
                </button>

                <p className="text-center text-[11px] font-medium text-slate-400">
                  <ShieldCheck size={13} className="mr-1 inline text-teal" />
                  Free initial profile assessment · No commitment required
                </p>
              </form>
            )}
          </div>
        )}
        </div>
      </div>
    </div>,
    document.body,
  );
}