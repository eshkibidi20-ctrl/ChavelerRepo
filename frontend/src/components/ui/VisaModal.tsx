import { useEffect, useState, type FormEvent } from 'react';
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
import { submitVisaInquiry } from '@/services/visaService';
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
  const { isAuthenticated, loading: authLoading } = useAuth();
  const location = useLocation();
  const [country, setCountry] = useState(initialCountry ?? countries[0]?.country ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submissionError, setSubmissionError] = useState<string | null>(null);

  useEffect(() => {
    if (initialCountry) setCountry(initialCountry);
  }, [initialCountry]);

  useEffect(() => {
    if (!country && countries.length > 0) setCountry(countries[0].country);
  }, [country, countries]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const activeCountry = countries.find((item) => item.country === country);
  const currentMonth = new Date().toISOString().slice(0, 7);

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

  return (
    <div
      onClick={onClose}
      className="overlay-reveal fixed inset-0 z-50 flex items-end justify-center bg-navy/50 p-0 backdrop-blur-xs sm:items-center sm:p-5"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="visa-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl sm:p-8"
      >
        <div className="flex items-start justify-between gap-4">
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

        {authLoading ? (
          <div className="mt-6 flex items-center justify-center gap-3 py-12 text-sm font-semibold text-slate-500">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-teal border-t-transparent" />
            Checking your account…
          </div>
        ) : !isAuthenticated ? (
          <div className="mt-6 rounded-2xl border border-teal/20 bg-teal/[0.04] p-5 text-center">
            <ShieldCheck className="mx-auto text-teal" size={24} />
            <h3 className="mt-3 font-display text-lg font-extrabold text-navy">
              Sign in to submit a visa inquiry
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">
              A Chaveler account is required to send and track your visa request.
            </p>
            <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
              <Link
                to="/sign-in"
                state={{ from: location }}
                className="rounded-xl bg-coral px-5 py-3 text-sm font-bold text-white transition hover:bg-orange-600"
              >
                Sign in
              </Link>
              <Link
                to="/sign-up"
                state={{ from: location }}
                className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-navy transition hover:border-teal hover:text-teal"
              >
                Create account
              </Link>
            </div>
          </div>
        ) : submitted ? (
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
          <form onSubmit={submit} className="mt-6 space-y-4">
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

            {/* Instant Country Snapshot */}
            {activeCountry && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-teal/20 bg-teal/[0.04] px-4 py-3 text-xs">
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
            )}

            <label className="block text-xs font-bold text-slate-600">
              Full name
              <input
                name="name"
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
                  name="email"
                  type="email"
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
                  Get my visa checklist <ArrowRight size={16} />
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
    </div>
  );
}