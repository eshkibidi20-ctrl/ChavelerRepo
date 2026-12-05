import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { Clock3, Search, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import PackageCard from '@/components/ui/PackageCard';
import { useSavedPackages } from '@/hooks/useSavedPackages';
import { getTourPackages } from '../services/travelService';
import type { TourPackageDto } from '@/types/travel';

const CATEGORIES = ['All', 'Domestic', 'International', 'Activities'] as const;
const DURATIONS = ['Any duration', 'Day Tour', '3D2N', '4D3N', '5D4N+'] as const;
type CategoryFilter = (typeof CATEGORIES)[number];
type DurationFilter = (typeof DURATIONS)[number];

function matchesDuration(pkg: TourPackageDto, filter: DurationFilter): boolean {
  if (filter === 'Any duration') return true;
  if (filter === 'Day Tour') return pkg.days <= 1 || /day\s*tour/i.test(pkg.duration);
  if (filter === '3D2N') return pkg.days === 3 || /3\s*d/i.test(pkg.duration);
  if (filter === '4D3N') return pkg.days === 4 || /4\s*d/i.test(pkg.duration);
  if (filter === '5D4N+') return pkg.days >= 5;
  return true;
}

export default function Packages() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [packages, setPackages] = useState<TourPackageDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState(searchParams.get('search') ?? searchParams.get('q') ?? '');
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc'>('featured');
  const { savedIds, toggleSave } = useSavedPackages();

  const rawCategory = searchParams.get('category');
  const activeCategory: CategoryFilter = CATEGORIES.includes(rawCategory as CategoryFilter)
    ? (rawCategory as CategoryFilter)
    : 'All';

  const rawDuration = searchParams.get('duration');
  const activeDuration: DurationFilter = DURATIONS.includes(rawDuration as DurationFilter)
    ? (rawDuration as DurationFilter)
    : 'Any duration';

  useEffect(() => {
    const paramQuery = searchParams.get('search') ?? searchParams.get('q') ?? '';
    setQuery(paramQuery);
  }, [searchParams]);

  useEffect(() => {
    if ((location.state as { focusSearch?: boolean } | null)?.focusSearch) {
      searchInputRef.current?.focus();
    }
  }, [location.state]);

  useEffect(() => {
    let active = true;
    void getTourPackages()
      .then((data) => {
        if (active) setPackages(data);
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadError(error instanceof Error ? error.message : 'Unable to load tour packages.');
        }
      })
      .finally(() => {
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

  const setDuration = (dur: DurationFilter) => {
    const next = new URLSearchParams(searchParams);
    if (dur === 'Any duration') next.delete('duration');
    else next.set('duration', dur);
    setSearchParams(next);
  };

  const clearAllFilters = () => {
    setQuery('');
    setSearchParams(new URLSearchParams());
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = packages.filter((pkg) => {
      const matchesCat = activeCategory === 'All' || pkg.category === activeCategory;
      const matchesDur = matchesDuration(pkg, activeDuration);
      const matchesQuery =
        !q ||
        `${pkg.title} ${pkg.destination} ${pkg.shortDescription ?? ''}`.toLowerCase().includes(q);
      return matchesCat && matchesDur && matchesQuery;
    });

    if (sortBy === 'price_asc') return [...list].sort((a, b) => a.promoPrice - b.promoPrice);
    if (sortBy === 'price_desc') return [...list].sort((a, b) => b.promoPrice - a.promoPrice);
    return list;
  }, [packages, activeCategory, activeDuration, query, sortBy]);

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
      <div className="mt-8 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="flex flex-1 items-center gap-2 rounded-xl bg-slate-50 px-3.5 ring-1 ring-slate-200/70 transition focus-within:bg-white focus-within:ring-2 focus-within:ring-teal">
            <Search size={16} className="shrink-0 text-slate-400" />
            <input
              ref={searchInputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Palawan, Bali, Siargao, island hopping..."
              aria-label="Search tour packages"
              className="w-full bg-transparent py-2.5 text-sm text-navy outline-none placeholder:text-slate-400"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  if (searchParams.has('search') || searchParams.has('q')) {
                    const next = new URLSearchParams(searchParams);
                    next.delete('search');
                    next.delete('q');
                    setSearchParams(next);
                  }
                }}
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
                    ? 'bg-navy text-white shadow-sm'
                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-navy'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5">
              <Clock3 size={14} className="hidden text-slate-400 sm:block" />
              <select
                value={activeDuration}
                onChange={(e) => setDuration(e.target.value as DurationFilter)}
                aria-label="Filter by duration"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-navy outline-none transition focus:border-teal focus:bg-white"
              >
                {DURATIONS.map((dur) => (
                  <option key={dur} value={dur}>
                    {dur}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5">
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
            <PackageCard
              key={pkg.id}
              item={pkg}
              isSaved={savedIds.includes(pkg.id)}
              onToggleSave={toggleSave}
            />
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
            onClick={clearAllFilters}
            className="mt-4 rounded-xl bg-navy px-4 py-2.5 text-xs font-bold text-white transition hover:bg-teal"
          >
            Clear filters
          </button>
        </div>
      )}
    </div>
  );
}
