import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock3,
  FileCheck2,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useDialogA11y } from '@/hooks/useDialogA11y';
import { getVisaCountries, submitVisaInquiry } from '@/services/visaService';
import { getLocalYearMonth } from '@/utils/format';
import type { VisaCountryDto, VisaInquiryDto } from '@/types/travel';

const peso = (value: number) =>
  new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    maximumFractionDigits: 0,
  }).format(value);

const HOW_IT_WORKS = [
  ['01', 'Determine your visa type', 'Choose the purpose that best matches your trip: tourism, business, or visiting relatives.'],
  ['02', 'Complete the application form', 'Fill in the required visa application details accurately.'],
  ['03', 'Prepare required documents', 'Use the destination checklist to gather all documents for your application.'],
  ['04', 'Pay the handling fee in person', 'Pay by cash at any Chaveler office or branch. No online checkout is required.'],
  ['05', 'Submit at a branch', 'Bring your completed application and documents to any branch. We will notify you of results or any additional document or interview request.'],
] as const;

export default function VisaAssistance() {
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<VisaCountryDto | null>(null);
  const [step, setStep] = useState<'process' | 'checklist' | 'form' | 'submitted'>('process');
  const [checkedDocs, setCheckedDocs] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [countries, setCountries] = useState<VisaCountryDto[]>([]);
  const [loadingCountries, setLoadingCountries] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const modalRef = useRef<HTMLDivElement>(null);

  const currentMonth = getLocalYearMonth();

  useEffect(() => {
    let active = true;
    void getVisaCountries()
      .then((data) => {
        if (!active) return;
        setCountries(data);
        const requestedCountry = searchParams.get('country');
        if (requestedCountry) {
          const match = data.find(
            (c) => c.country.toLowerCase() === requestedCountry.trim().toLowerCase(),
          );
          if (match) {
            setSelected(match);
            setStep(searchParams.get('apply') === '1' ? 'form' : 'process');
          }
        }
      })
      .catch((error: unknown) => {
        if (active) setLoadError(error instanceof Error ? error.message : 'Could not load destinations.');
      })
      .finally(() => {
        if (active) setLoadingCountries(false);
      });
    return () => {
      active = false;
    };
  }, [searchParams]);

  const filteredCountries = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return countries;
    return countries.filter(
      (c) =>
        c.country.toLowerCase().includes(q) ||
        c.documents.some((doc) => doc.toLowerCase().includes(q)),
    );
  }, [search, countries]);

  const openCountry = (country: VisaCountryDto) => {
    setSelected(country);
    setCheckedDocs([]);
    setSubmitError(null);
    setStep('process');
  };

  const closeModal = () => {
    setSelected(null);
    setStep('process');
    if (searchParams.has('country') || searchParams.has('apply')) {
      const next = new URLSearchParams(searchParams);
      next.delete('country');
      next.delete('apply');
      setSearchParams(next, { replace: true });
    }
  };

  useDialogA11y(Boolean(selected), closeModal, modalRef);

  const toggleDoc = (doc: string) => {
    setCheckedDocs((prev) =>
      prev.includes(doc) ? prev.filter((item) => item !== doc) : [...prev, doc],
    );
  };

  const handleInquirySubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selected) return;
    setSubmitting(true);
    setSubmitError(null);

    const form = new FormData(e.currentTarget);
    try {
      await submitVisaInquiry({
        country: selected.country,
        purpose: String(form.get('purpose') ?? 'Tourism') as VisaInquiryDto['purpose'],
        name: String(form.get('name') ?? '').trim(),
        email: String(form.get('email') ?? '').trim(),
        travelDate: String(form.get('travelDate') ?? currentMonth),
        phone: String(form.get('phone') ?? '').trim(),
      });
      setStep('submitted');
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Could not submit your inquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-5 py-12 lg:px-8">
      {/* Page Header & Search */}
      <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div className="max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[.18em] text-teal">
            <span className="h-px w-6 bg-teal" />
            <span>Visa concierge</span>
          </div>
          <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-navy sm:text-4xl">
            Go further, with less paperwork.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-500">
            We currently assist with Japan and South Korea visas. Review the requirements and follow
            our in-person application process—visa handling fees are paid in cash at a branch, not
            through online checkout.
          </p>
        </div>

        {/* Country Search Input */}
        <div className="flex w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 shadow-sm transition focus-within:border-teal focus-within:ring-2 focus-within:ring-teal/15 lg:w-72">
          <Search size={16} className="shrink-0 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search country..."
            aria-label="Search visa destinations"
            className="w-full bg-transparent py-2.5 text-sm text-navy outline-none placeholder:text-slate-400"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-navy"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Country Grid */}
      {loadingCountries ? (
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((id) => <div key={id} className="h-48 animate-pulse rounded-2xl bg-slate-100" />)}
        </div>
      ) : loadError ? (
        <p role="alert" className="mt-8 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {loadError}
        </p>
      ) : filteredCountries.length > 0 ? (
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredCountries.map((country) => (
            <button
              type="button"
              onClick={() => openCountry(country)}
              key={country.id}
              className={`group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-gradient-to-br ${country.tone} p-5 text-left transition duration-300 hover:-translate-y-1 hover:border-teal/40 hover:shadow-xl hover:shadow-navy/10`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="text-3xl">{country.flag}</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-bold text-teal shadow-sm">
                    <Clock3 size={11} />
                    {country.processingDays}
                  </span>
                </div>

                <h2 className="mt-7 font-display text-lg font-extrabold text-navy">
                  {country.country}
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  Assistance fee from{' '}
                  <span className="font-extrabold text-navy">{peso(country.fee)}</span> ·{' '}
                  <span>{country.documents.length} requirements</span>
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-navy/5 pt-3.5 text-xs font-bold text-navy group-hover:text-teal">
                <span>View application process</span>
                <ArrowRight
                  size={15}
                  className="transition-transform group-hover:translate-x-1"
                />
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="mt-10 rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 py-16 text-center">
          <p className="font-display text-lg font-bold text-navy">No matching destinations</p>
          <p className="mt-1 text-sm text-slate-500">
            Don’t see your destination listed? Reach out to hello@chaveler.ph for custom visa help.
          </p>
          <button
            type="button"
            onClick={() => setSearch('')}
            className="mt-4 rounded-xl bg-navy px-4 py-2.5 text-xs font-bold text-white"
          >
            Show all destinations
          </button>
        </div>
      )}

      {/* How Our Visa Concierge Works */}
      <section className="mt-16 rounded-3xl border border-slate-200/80 bg-slate-50/80 p-6 sm:p-8">
        <div className="text-xs font-extrabold uppercase tracking-[.18em] text-teal">
          How it works
        </div>
        <h2 className="mt-1.5 font-display text-xl font-extrabold text-navy sm:text-2xl">
          From application to submission
        </h2>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {HOW_IT_WORKS.map(([num, title, desc]) => (
            <div key={num} className="rounded-2xl border border-slate-200/80 bg-white p-5">
              <span className="inline-block rounded-lg bg-teal/10 px-2.5 py-1 text-xs font-extrabold text-teal">
                {num}
              </span>
              <h3 className="mt-4 font-display text-base font-bold text-navy">{title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Country Visa Process, Requirements & Inquiry Modal */}
      {selected && (
        <div
          onClick={closeModal}
          className="overlay-reveal fixed inset-0 z-50 flex items-end justify-center bg-navy/50 p-0 backdrop-blur-sm sm:items-center sm:p-5"
        >
          <div
            ref={modalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="country-visa-title"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl sm:p-8"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <span className="text-4xl">{selected.flag}</span>
                <div>
                  <h2
                    id="country-visa-title"
                    className="font-display text-2xl font-extrabold text-navy"
                  >
                    {selected.country} Visa
                  </h2>
                  <p className="mt-0.5 text-xs font-semibold text-teal">
                    {selected.processingDays} · Fee from {peso(selected.fee)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close modal"
                className="touch-target grid place-items-center rounded-full bg-slate-100 text-slate-500 transition hover:bg-slate-200 hover:text-navy"
              >
                <X size={18} />
              </button>
            </div>

            {step === 'process' && (
              <>
                <h3 className="mt-7 font-display text-2xl font-extrabold uppercase leading-tight tracking-tight text-navy sm:text-3xl">
                  {selected.country} visa application process
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-slate-500">
                  Start with these general steps. Check the destination-specific requirements and
                  confirm current instructions with our visa team before applying.
                </p>

                <ol className="mt-6 space-y-4">
                  {HOW_IT_WORKS.map(([num, title, desc]) => (
                    <li key={num} className="flex gap-3.5">
                      <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-teal/10 text-xs font-extrabold text-teal">
                        {Number(num)}
                      </span>
                      <div>
                        <h4 className="text-sm font-extrabold text-navy">{title}</h4>
                        <p className="mt-1 text-sm leading-relaxed text-slate-600">{desc}</p>
                      </div>
                    </li>
                  ))}
                </ol>

                <div className="mt-6 rounded-xl border border-teal/15 bg-teal/[0.04] p-4 text-sm leading-relaxed text-slate-600">
                  <span className="font-bold text-navy">Assistance fee:</span>{' '}
                  {peso(selected.fee)}. Pay the handling fee in cash at a Chaveler office or
                  branch; online checkout is not available for visa assistance.
                </div>

                <button
                  type="button"
                  onClick={() => setStep('checklist')}
                  className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-coral py-3.5 text-sm font-bold text-white shadow-lg shadow-coral/25 transition hover:bg-orange-600"
                >
                  Review requirements <ArrowRight size={16} />
                </button>
              </>
            )}

            {step === 'checklist' && (
              <>
                <div className="mt-6 flex items-center justify-between">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                    Interactive readiness checklist
                  </h3>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-teal">
                    <FileCheck2 size={14} />
                    {checkedDocs.length} of {selected.documents.length} ready
                  </span>
                </div>

                <ul className="mt-3.5 space-y-2.5">
                  {selected.documents.map((doc) => {
                    const isChecked = checkedDocs.includes(doc);
                    return (
                      <li key={doc}>
                        <button
                          type="button"
                          onClick={() => toggleDoc(doc)}
                          aria-pressed={isChecked}
                          className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left text-sm transition ${
                            isChecked
                              ? 'border-teal/40 bg-teal/[0.05] text-navy'
                              : 'border-slate-200/80 bg-slate-50/50 text-slate-600 hover:border-slate-300'
                          }`}
                        >
                          <span
                            className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border transition ${
                              isChecked
                                ? 'border-teal bg-teal text-white'
                                : 'border-slate-300 bg-white'
                            }`}
                          >
                            {isChecked && <Check size={12} strokeWidth={3} />}
                          </span>
                          <span className={isChecked ? 'font-medium line-through opacity-75' : ''}>
                            {doc}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>

                <div className="mt-7 flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => setStep('process')}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-4 py-3 text-xs font-bold text-slate-600 transition hover:border-navy hover:text-navy"
                  >
                    <ArrowLeft size={14} /> Process
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep('form')}
                    className="flex-1 rounded-xl bg-coral py-3 text-sm font-bold text-white shadow-lg shadow-coral/25 transition hover:bg-orange-600"
                  >
                    Start my visa inquiry <ArrowRight size={16} className="ml-1 inline" />
                  </button>
                </div>
              </>
            )}

            {step === 'form' && (
              authLoading ? (
                <div className="mt-6 flex items-center justify-center gap-3 py-12 text-sm font-semibold text-slate-500">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-teal border-t-transparent" />
                  Checking your account…
                </div>
              ) : !isAuthenticated ? (
                <div className="mt-6 space-y-5">
                  <div className="rounded-2xl border border-teal/20 bg-teal/[0.04] p-6 text-center">
                    <ShieldCheck className="mx-auto text-teal" size={26} />
                    <h3 className="mt-3 font-display text-lg font-extrabold text-navy">
                      Sign in to apply for {selected.country} visa assistance
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-500">
                      Sign in or create a Chaveler account so our visa team can record your
                      application and track your document updates.
                    </p>
                    <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
                      <Link
                        to="/sign-in"
                        state={{
                          from: {
                            pathname: location.pathname,
                            search: `?country=${encodeURIComponent(selected.country)}&apply=1`,
                          },
                        }}
                        className="rounded-xl bg-coral px-5 py-3 text-sm font-bold text-white shadow-md shadow-coral/20 transition hover:bg-orange-600"
                      >
                        Sign in to apply
                      </Link>
                      <Link
                        to="/sign-up"
                        state={{
                          from: {
                            pathname: location.pathname,
                            search: `?country=${encodeURIComponent(selected.country)}&apply=1`,
                          },
                        }}
                        className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-navy transition hover:border-teal hover:text-teal"
                      >
                        Create account
                      </Link>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep('checklist')}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-4 py-3 text-xs font-bold text-slate-600 transition hover:border-navy hover:text-navy"
                  >
                    <ArrowLeft size={14} /> Back to checklist
                  </button>
                </div>
              ) : (
              <form onSubmit={handleInquirySubmit} className="mt-6 space-y-4">
                <label className="block text-xs font-bold text-slate-600">
                  Full name
                  <input
                    key={`va-name-${user?.id ?? 'guest'}`}
                    name="name"
                    defaultValue={user?.name ?? ''}
                    autoComplete="name"
                    required
                    placeholder="Juan Dela Cruz"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-medium text-navy outline-none transition focus:border-teal focus:bg-white focus:ring-2 focus:ring-teal/15"
                  />
                </label>

                <label className="block text-xs font-bold text-slate-600">
                  Visa purpose
                  <select
                    name="purpose"
                    defaultValue="Tourism"
                    required
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-medium text-navy outline-none transition focus:border-teal focus:bg-white focus:ring-2 focus:ring-teal/15"
                  >
                    <option value="Tourism">Tourism</option>
                    <option value="Business">Business</option>
                    <option value="Visiting relatives">Visiting relatives</option>
                    <option value="Other">Other</option>
                  </select>
                </label>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-xs font-bold text-slate-600">
                    Email address
                    <input
                      key={`va-email-${user?.id ?? 'guest'}`}
                      name="email"
                      type="email"
                      defaultValue={user?.email ?? ''}
                      autoComplete="email"
                      required
                      placeholder="juan@email.com"
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-medium text-navy outline-none transition focus:border-teal focus:bg-white focus:ring-2 focus:ring-teal/15"
                    />
                  </label>
                  <label className="block text-xs font-bold text-slate-600">
                    Mobile number
                    <input
                      key={`va-phone-${user?.id ?? 'guest'}`}
                      name="phone"
                      type="tel"
                      defaultValue={user?.phone ?? ''}
                      autoComplete="tel"
                      required
                      placeholder="+63 917 000 0000"
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-medium text-navy outline-none transition focus:border-teal focus:bg-white focus:ring-2 focus:ring-teal/15"
                    />
                  </label>
                </div>

                <label className="block text-xs font-bold text-slate-600">
                  Target travel month
                  <input
                    name="travelDate"
                    type="month"
                    min={currentMonth}
                    defaultValue={currentMonth}
                    required
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-medium text-navy outline-none transition focus:border-teal focus:bg-white focus:ring-2 focus:ring-teal/15"
                  />
                </label>

                {submitError && (
                  <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                    {submitError}
                  </p>
                )}
                <div className="flex gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setStep('checklist')}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-4 py-3 text-xs font-bold text-slate-600 transition hover:border-navy hover:text-navy"
                  >
                    <ArrowLeft size={14} /> Checklist
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="touch-target flex-1 rounded-xl bg-coral py-3 text-sm font-bold text-white shadow-lg shadow-coral/25 transition hover:bg-orange-600 disabled:opacity-60"
                  >
                    {submitting ? 'Submitting...' : 'Submit inquiry'}
                  </button>
                </div>

                <p className="text-center text-[11px] font-medium text-slate-400">
                  <ShieldCheck size={13} className="mr-1 inline text-teal" />
                  Pay the handling fee in cash at any Chaveler office or branch. No online checkout.
                </p>
              </form>
              )
            )}

            {step === 'submitted' && (
              <div className="py-8 text-center">
                <div className="confirmation-pulse mx-auto grid h-14 w-14 place-items-center rounded-full bg-teal/10 text-teal ring-8 ring-teal/5">
                  <CheckCircle2 size={28} />
                </div>
                <h3 className="mt-4 font-display text-xl font-extrabold text-navy">
                  Inquiry received!
                </h3>
                <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-slate-500">
                  Your <span className="font-bold text-navy">{selected.country}</span> visa inquiry
                  is recorded. Complete the application form and bring it with the required documents
                  to any Chaveler office or branch. Pay the handling fee in cash there; no online
                  checkout is needed. We will notify you of results or any further requirements.
                </p>
                <button
                  type="button"
                  onClick={closeModal}
                  className="mt-6 rounded-xl bg-navy px-6 py-3 text-xs font-bold text-white transition hover:bg-slate-800"
                >
                  Done
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}