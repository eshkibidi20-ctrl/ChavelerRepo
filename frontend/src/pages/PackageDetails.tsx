import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CalendarDays,
  Check,
  ChevronDown,
  MapPin,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useCart } from '@/context/CartContext';
import MiniCart from '@/components/ui/MiniCart';
import Stepper from '@/components/ui/Stepper';
import { getPackageAvailability, getTourPackageBySlug } from '@/services/travelService';
import type { TourPackageDto } from '@/types/travel';

const peso = (value: number) =>
  new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    maximumFractionDigits: 0,
  }).format(value);

export default function PackageDetails() {
  const { slug } = useParams();
  const [item, setItem] = useState<TourPackageDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [remainingSlots, setRemainingSlots] = useState<number | null>(null);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [availabilityError, setAvailabilityError] = useState<string | null>(null);
  const bookingCardRef = useRef<HTMLElement>(null);

  // Tomorrow in YYYY-MM-DD so users cannot pick past dates
  const minDate = new Date(Date.now() + (item?.cutoffDaysBeforeTravel ?? 1) * 86400000)
    .toISOString().split('T')[0];

  const [date, setDate] = useState(minDate);
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [openDays, setOpenDays] = useState<number[]>([0]);
  const [cartOpen, setCartOpen] = useState(false);
  const [justAdded, setJustAdded] = useState(false);

  const { addItem } = useCart();
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    void getTourPackageBySlug(slug ?? '')
      .then((packageData) => {
        if (active) setItem(packageData);
      })
      .catch((error: unknown) => {
        if (active) setLoadError(error instanceof Error ? error.message : 'Could not load this package.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!item || date < minDate) {
      if (item && date < minDate) setDate(minDate);
      setRemainingSlots(null);
      setAvailabilityLoading(false);
      return;
    }
    let active = true;
    setAvailabilityLoading(true);
    setAvailabilityError(null);
    void getPackageAvailability(item.slug, date)
      .then((availability) => {
        if (active) setRemainingSlots(availability.remainingSlots);
      })
      .catch((error: unknown) => {
        if (active) {
          setRemainingSlots(null);
          setAvailabilityError(error instanceof Error ? error.message : 'Could not check departure availability.');
        }
      })
      .finally(() => {
        if (active) setAvailabilityLoading(false);
      });
    return () => {
      active = false;
    };
  }, [date, item, minDate]);

  if (loading) {
    return <div className="mx-auto max-w-7xl px-5 py-20"><div className="h-80 animate-pulse rounded-3xl bg-slate-100" /></div>;
  }

  if (loadError) {
    return <div role="alert" className="mx-auto max-w-xl px-5 py-24 text-center text-red-700">{loadError}</div>;
  }

  if (!item) {
    return (
      <div className="mx-auto max-w-xl px-5 py-24 text-center">
        <h1 className="font-display text-2xl font-extrabold text-navy">Package not found</h1>
        <p className="mt-2 text-sm text-slate-500">
          This tour package may have moved or is no longer available.
        </p>
        <Link
          to="/packages"
          className="mt-6 inline-block rounded-xl bg-navy px-5 py-3 text-xs font-bold text-white"
        >
          Browse all packages
        </Link>
      </div>
    );
  }

  const childRate = Math.round(item.promoPrice * 0.5);
  const total = item.promoPrice * adults + childRate * children;
  const totalGuests = adults + children;
  const itineraryCount = item.dayByDayItinerary?.length || item.itinerary.length;
  const meetsMinimumPax = totalGuests >= item.minPax;
  const canBook = !availabilityLoading && remainingSlots !== null && remainingSlots > 0
    && date >= minDate && meetsMinimumPax;

  const toggleDay = (index: number) => {
    setOpenDays((prev) =>
      prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index]
    );
  };

  const allExpanded = openDays.length === itineraryCount;
  const toggleAllDays = () => {
    setOpenDays(allExpanded ? [] : Array.from({ length: itineraryCount }, (_, index) => index));
  };

  const handleAddToCart = () => {
    addItem(item, date, adults, children);
    setJustAdded(true);
    setCartOpen(true);
    setTimeout(() => setJustAdded(false), 2000);
  };

  const scrollToBooking = () => {
    bookingCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="pb-24 lg:pb-0">
      <div className="mx-auto max-w-7xl px-5 pt-8 lg:px-8">
        <Link
          to="/packages"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 transition hover:text-teal"
        >
          <ArrowLeft size={14} /> Back to all trips
        </Link>

        {/* Hero Banner */}
        <div className="relative mt-5 h-72 overflow-hidden rounded-3xl border border-slate-200/80 bg-slate-100 sm:h-96 md:h-[440px]">
          <img src={item.imageUrl} alt={item.title} className="h-full w-full object-cover" />
          {item.tag && (
            <div className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3.5 py-1.5 text-xs font-bold text-navy shadow-sm backdrop-blur-sm">
              <Sparkles size={13} className="text-coral" />
              {item.tag}
            </div>
          )}
        </div>
      </div>

      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-10 lg:grid-cols-[1fr_390px] lg:px-8">
        <div>
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-teal">
            <MapPin size={14} /> {item.destination} · {item.category}
          </div>
          <h1 className="mt-2.5 font-display text-3xl font-extrabold tracking-tight text-navy sm:text-4xl">
            {item.title}
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
            {item.shortDescription}
          </p>

          <div className="mt-6 flex flex-wrap gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3.5 py-2 text-xs font-bold text-slate-700">
              <CalendarDays size={14} className="text-teal" />
              {item.duration}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-teal/10 px-3.5 py-2 text-xs font-bold text-teal">
              <Sparkles size={14} />
              Curated by local experts
            </span>
          </div>

          {/* Inclusions & Exclusions */}
          <div className="mt-10 grid gap-6 sm:grid-cols-2">
            <div className="rounded-2xl border border-teal/20 bg-teal/[0.03] p-5 sm:p-6">
              <h2 className="font-display text-base font-bold text-navy">What’s included</h2>
              <ul className="mt-4 space-y-3">
                {item.inclusions.map((entry) => (
                  <li className="flex gap-2.5 text-sm text-slate-700" key={entry}>
                    <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-teal/15 text-teal">
                      <Check size={12} strokeWidth={3} />
                    </span>
                    <span>{entry}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-5 sm:p-6">
              <h2 className="font-display text-base font-bold text-navy">
                Good to know (Exclusions)
              </h2>
              <ul className="mt-4 space-y-3">
                {item.exclusions.map((entry) => (
                  <li className="flex gap-2.5 text-sm text-slate-500" key={entry}>
                    <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-slate-200/70 text-slate-500">
                      <X size={12} strokeWidth={2.5} />
                    </span>
                    <span>{entry}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Day-by-Day Itinerary */}
          <div className="mt-12">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-navy sm:text-xl">
                Your day-by-day itinerary
              </h2>
              {itineraryCount > 1 && (
                <button
                  type="button"
                  onClick={toggleAllDays}
                  className="text-xs font-bold text-teal hover:underline"
                >
                  {allExpanded ? 'Collapse all' : 'Expand all days'}
                </button>
              )}
            </div>

            <div className="mt-4 divide-y divide-slate-200/80 rounded-2xl border border-slate-200 bg-white shadow-2xs">
              {(item.dayByDayItinerary?.length
                ? item.dayByDayItinerary.map((day) => ({
                    day: day.dayNumber,
                    title: day.title,
                    description: day.description,
                    activities: [] as string[],
                  }))
                : item.itinerary.map((day) => ({
                    day: day.day,
                    title: day.title,
                    description: '',
                    activities: day.activities,
                  }))).map((day, index) => {
                const isOpen = openDays.includes(index);
                return (
                  <div key={day.day} className="p-4 sm:p-5">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => toggleDay(index)}
                      className="flex w-full items-center gap-3.5 text-left"
                    >
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-teal/10 text-xs font-extrabold text-teal">
                        Day {day.day}
                      </span>
                      <span className="flex-1 font-display text-sm font-bold text-navy sm:text-base">
                        {day.title}
                      </span>
                      <ChevronDown
                        size={17}
                        className={`shrink-0 text-slate-400 transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-navy' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="ml-12 mt-3.5 border-l-2 border-slate-100 pl-4 text-xs leading-relaxed text-slate-600 sm:text-sm">
                        {day.description && <p>{day.description}</p>}
                        {day.activities.length > 0 && <ul className="space-y-2">
                        {day.activities.map((activity) => (
                          <li key={activity}>{activity}</li>
                        ))}
                        </ul>}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Sticky Booking Card */}
        <aside
          ref={bookingCardRef}
          className="h-fit scroll-mt-24 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xl shadow-navy/5 lg:sticky lg:top-24"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              {item.regularPrice > item.promoPrice && (
                <span className="text-xs font-medium text-slate-400 line-through">
                  {peso(item.regularPrice)}
                </span>
              )}
              <div className="font-display text-2xl font-extrabold text-navy">
                {peso(item.promoPrice)}{' '}
                <span className="text-xs font-normal text-slate-400">/ adult</span>
              </div>
            </div>
            {item.discountPercent > 0 && (
              <span className="rounded-full bg-coral/10 px-2.5 py-1 text-[10px] font-extrabold text-coral">
                SAVE {item.discountPercent}%
              </span>
            )}
          </div>

          <div className="mt-5 space-y-4 border-t border-slate-100 pt-5">
            <label className="block text-xs font-bold text-slate-600">
              Preferred travel date
              <input
                type="date"
                min={minDate}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-3 text-sm font-semibold text-navy outline-none transition focus:border-teal focus:bg-white"
              />
              <span className="mt-1 block text-[11px] font-medium text-slate-400">
                Book at least {item.cutoffDaysBeforeTravel} days before departure
                {availabilityLoading ? ' · Checking availability…'
                  : remainingSlots !== null ? ` · ${remainingSlots} spaces remaining` : ''}
              </span>
              {availabilityError && <span role="alert" className="mt-1 block text-[11px] font-semibold text-coral">{availabilityError}</span>}
              {!meetsMinimumPax && (
                <span className="mt-1 block text-[11px] font-semibold text-coral">
                  Select at least {item.minPax} travelers to continue
                </span>
              )}
            </label>

            <Stepper label="Adults (12+ yrs)" value={adults} min={Math.max(1, item.minPax - children)}
              max={Math.max(1, remainingSlots ?? item.maxSlotsPerDate)} onChange={setAdults} />

            <div>
              <Stepper label="Children (3–11 yrs)" value={children} min={Math.max(0, item.minPax - adults)}
                max={Math.max(0, (remainingSlots ?? item.maxSlotsPerDate) - adults)} onChange={setChildren} />
              <p className="mt-1 text-[11px] text-slate-400">
                Child rate is 50% off ({peso(childRate)} / child)
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
            <div className="flex justify-between">
              <span>
                {adults} {adults === 1 ? 'Adult' : 'Adults'} × {peso(item.promoPrice)}
              </span>
              <span className="font-semibold text-navy">{peso(item.promoPrice * adults)}</span>
            </div>
            {children > 0 && (
              <div className="flex justify-between">
                <span>
                  {children} {children === 1 ? 'Child' : 'Children'} × {peso(childRate)}
                </span>
                <span className="font-semibold text-navy">{peso(childRate * children)}</span>
              </div>
            )}
            <div className="flex items-baseline justify-between border-t border-slate-100 pt-3">
              <span className="text-xs font-bold text-slate-600">Estimated total</span>
              <span className="font-display text-xl font-extrabold text-navy">{peso(total)}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleAddToCart}
            disabled={!canBook}
            className="touch-target mt-5 flex w-full items-center justify-center gap-1.5 rounded-xl bg-coral py-3.5 text-sm font-bold text-white shadow-lg shadow-coral/25 transition hover:bg-orange-600 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {justAdded ? (
              <>
                <Check size={16} className="confirmation-pulse" /> Added to trip cart
              </>
            ) : (
              'Add to trip cart'
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              addItem(item, date, adults, children);
              navigate('/checkout');
            }}
            disabled={!canBook}
            className="touch-target mt-2.5 w-full rounded-xl border border-slate-200 bg-white py-3 text-sm font-bold text-navy transition hover:border-navy hover:bg-slate-50"
          >
            Book now
          </button>

          <p className="mt-4 text-center text-[11px] font-semibold text-slate-400">
            <ShieldCheck size={13} className="mr-1 inline text-teal" />
            Departs from {item.departureCity} · {item.minPax} traveler minimum
          </p>
          {item.cancellationPolicy && (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
              <strong>Cancellation policy</strong>
              <p className="mt-1">{item.cancellationPolicy}</p>
            </div>
          )}
        </aside>
      </div>

      {/* Mobile Sticky Quick-Book Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t border-slate-200 bg-white/95 px-5 py-3 shadow-lg backdrop-blur-md lg:hidden">
        <div>
          <div className="text-[11px] font-semibold text-slate-500">
            Total for {totalGuests} {totalGuests === 1 ? 'guest' : 'guests'}
          </div>
          <div className="font-display text-lg font-extrabold text-navy">{peso(total)}</div>
        </div>
        <button
          type="button"
          onClick={scrollToBooking}
          className="touch-target rounded-xl bg-coral px-5 py-3 text-xs font-bold text-white shadow-md shadow-coral/20"
        >
          Select date & book
        </button>
      </div>

      {cartOpen && <MiniCart onClose={() => setCartOpen(false)} />}
    </div>
  );
}