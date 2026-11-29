import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CalendarDays, MapPin, Search, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { getTourPackages } from '../services/travelService';
import type { TourPackageDto } from '@/types/travel';

const CATEGORIES = ['All', 'Domestic', 'International', 'Activities'] as const;
type CategoryFilter = (typeof CATEGORIES)[number];

const peso = (value: number) =>
  new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    maximumFractionDigits: 0,
  }).format(value);

export default function Packages() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [packages, setPackages] = useState<TourPackageDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc'>('featured');

  const rawCategory = searchParams.get('category');
  const activeCategory: CategoryFilter = CATEGORIES.includes(rawCategory as CategoryFilter)
    ? (rawCategory as CategoryFilter)
    : 'All';

  useEffect(() => {
    let active = true;
    void getTourPackages().then((data) => {
      if (active) {
        setPackages(data);
      }
    }).catch((error: unknown) => {
      if (active) {
        setLoadError(error instanceof Error ? error.message : 'Unable to load tour packages.');
      }
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const setCategory = (cat: CategoryFilter) => {
    const next = new URLSearchParams(searchParams);
    if (cat === 'All') next.delete('category');
    else next.set('category', cat);
    setSearchParams(next);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = packages.filter((pkg) => {
      const matchesCat = activeCategory === 'All' || pkg.category === activeCategory;
      const matchesQuery =
        !q ||
        `${pkg.title} ${pkg.destination} ${pkg.shortDescription ?? ''}`.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });

    if (sortBy === 'price_asc') return [...list].sort((a, b) => a.promoPrice - b.promoPrice);
    if (sortBy === 'price_desc') return [...list].sort((a, b) => b.promoPrice - a.promoPrice);
    return list;
  }, [packages, activeCategory, query, sortBy]);

  return (
    <div className="mx-auto max-w-7xl px-5 py-12 lg:px-8">
      <div className="max-w-2xl">
        <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[.18em] text-teal">
          <span className="h-px w-6 bg-teal" />
          <span>Curated escapes</span>
        </div>
        <h1 className="mt-2.5 font-display text-3xl font-extrabold tracking-tight text-navy sm:text-4xl">
          {activeCategory === 'All' ? 'All tour packages' : `${activeCategory} packages`}
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Handpicked itineraries with transparent pricing, instant booking confirmation, and local
          coordinator support.
        </p>
      </div>

      {/* Search & Category Filter Bar */}
      <div className="mt-8 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="flex flex-1 items-center gap-2 rounded-xl bg-slate-50 px-3.5 ring-1 ring-slate-200/70 transition focus-within:bg-white focus-within:ring-2 focus-within:ring-teal">
            <Search size={16} className="shrink-0 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Palawan, Bali, Siargao, island hopping..."
              className="w-full bg-transparent py-2.5 text-sm text-navy outline-none placeholder:text-slate-400"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="rounded-full p-1 text-slate-400 transition hover:bg-slate-200/60 hover:text-navy"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`whitespace-nowrap rounded-xl px-4 py-2 text-xs font-bold transition ${
                  activeCategory === cat
                    ? 'bg-navy text-white shadow-xs'
                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-navy'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <SlidersHorizontal size={14} className="hidden text-slate-400 sm:block" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              aria-label="Sort packages"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-navy outline-none transition focus:border-teal focus:bg-white"
            >
              <option value="featured">Featured</option>
              <option value="price_asc">Price: Low to high</option>
              <option value="price_desc">Price: High to low</option>
            </select>
          </div>
        </div>
      </div>

      {!loading && !loadError && (
        <div className="mt-6 flex items-center justify-between text-xs text-slate-400">
          <span>
            Showing <strong className="font-bold text-navy">{filtered.length}</strong>{' '}
            {filtered.length === 1 ? 'trip' : 'trips'}
          </span>
        </div>
      )}

      {/* Package Grid */}
      {loading ? (
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white p-4"
            >
              <div className="h-44 rounded-xl bg-slate-100" />
              <div className="mt-4 h-4 w-3/4 rounded bg-slate-200" />
              <div className="mt-2 h-3 w-1/2 rounded bg-slate-100" />
            </div>
          ))}
        </div>
      ) : filtered.length > 0 ? (
        <div className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((pkg) => (
            <Link
              key={pkg.id}
              to={`/packages/${pkg.slug}`}
              className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs transition hover:-translate-y-0.5 hover:border-teal/40 hover:shadow-lg hover:shadow-navy/5"
            >
              <div className="relative h-52 overflow-hidden bg-slate-100">
                <img
                  src={pkg.imageUrl}
                  alt={pkg.title}
                  loading="lazy"
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />
                <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-navy shadow-xs">
                  {pkg.category}
                </span>
                {pkg.discountPercent > 0 && (
                  <span className="absolute right-3 top-3 rounded-full bg-coral px-2.5 py-1 text-[10px] font-extrabold text-white shadow-xs">
                    {pkg.discountPercent}% OFF
                  </span>
                )}
              </div>

              <div className="flex flex-1 flex-col p-5">
                <div className="flex items-center gap-3 text-xs font-medium text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <MapPin size={12} className="text-teal" />
                    {pkg.destination}
                  </span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays size={12} className="text-teal" />
                    {pkg.duration}
                  </span>
                </div>

                <h2 className="mt-2 font-display text-lg font-extrabold leading-snug text-navy transition group-hover:text-teal">
                  {pkg.title}
                </h2>

                {pkg.shortDescription && (
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-500">
                    {pkg.shortDescription}
                  </p>
                )}

                <div className="mt-auto flex items-end justify-between border-t border-slate-100 pt-4">
                  <div>
                    <span className="block text-[11px] text-slate-400">Starting from</span>
                    <div className="flex items-baseline gap-2">
                      <span className="font-display text-xl font-extrabold text-navy">
                        {peso(pkg.promoPrice)}
                      </span>
                      {pkg.regularPrice > pkg.promoPrice && (
                        <span className="text-xs font-semibold text-slate-400 line-through">
                          {peso(pkg.regularPrice)}
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="rounded-lg bg-teal/10 px-3 py-2 text-[11px] font-extrabold text-teal transition group-hover:bg-teal group-hover:text-white">
                    View trip
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      ) : loadError ? (
        <div
          role="alert"
          className="mt-10 rounded-2xl border border-red-200 bg-red-50 px-6 py-8 text-center"
        >
          <h2 className="font-display text-lg font-extrabold text-navy">Packages could not load</h2>
          <p className="mt-2 text-sm text-slate-600">{loadError}</p>
        </div>
      ) : (
        <div className="mt-10 rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center">
          <Sparkles size={22} className="mx-auto text-teal" />
          <h2 className="mt-3 font-display text-lg font-extrabold text-navy">
            No trips match your search
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            Try a different destination or clear your filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCategory('All');
            }}
            className="mt-4 rounded-xl bg-navy px-4 py-2.5 text-xs font-bold text-white transition hover:bg-teal"
          >
            Clear filters
          </button>
        </div>
      )}
    </div>
  );
}