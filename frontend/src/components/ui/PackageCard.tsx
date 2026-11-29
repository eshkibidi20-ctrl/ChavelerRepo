  import { CalendarDays, Check, ChevronRight, Heart, MapPin } from 'lucide-react';
  import { Link } from 'react-router-dom';
  import type { TourPackageDto } from '@/types/travel';

  const peso = (value: number) =>
    new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
      maximumFractionDigits: 0,
    }).format(value);

  interface PackageCardProps {
    item: TourPackageDto;
    compact?: boolean;
    isSaved?: boolean;
    onToggleSave?: (id: string) => void;
  }

  export default function PackageCard({
    item,
    compact = false,
    isSaved = false,
    onToggleSave,
  }: PackageCardProps) {
    const locationLabel =
      item.category === 'International' ? item.destination : `${item.destination}, Philippines`;

    const hasDiscount = item.discountPercent > 0 && item.regularPrice > item.promoPrice;
    const savingsAmount = hasDiscount ? item.regularPrice - item.promoPrice : 0;
    const topInclusions = item.inclusions?.slice(0, 2) ?? [];

    return (
      <Link
        to={`/packages/${item.slug}`}
        className="group relative flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white transition-all duration-300 hover:-translate-y-1 hover:border-teal/40 hover:shadow-xl hover:shadow-navy/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal"
      >
        {/* Image Header */}
        <div className={`relative overflow-hidden bg-slate-100 ${compact ? 'h-44' : 'aspect-[16/10]'}`}>
          <img
            src={item.imageUrl}
            alt={item.title}
            loading="lazy"
            className="h-full w-full object-cover transition duration-700 ease-out group-hover:scale-105"
          />

          {/* Subtle bottom scrim for high tag legibility over bright photos */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-navy/55 via-navy/15 to-transparent" />

          {/* Top-left Discount Badge */}
          {hasDiscount && (
            <div className="absolute left-3 top-3 rounded-full bg-coral px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-white shadow-sm">
              {item.discountPercent}% off
            </div>
          )}

          {/* Top-right Optional Wishlist Heart */}
          {onToggleSave && (
            <button
              type="button"
              aria-label={isSaved ? 'Remove from saved trips' : 'Save trip'}
              aria-pressed={isSaved}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onToggleSave(item.id);
              }}
              className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-white/90 text-navy shadow-sm backdrop-blur-sm transition hover:scale-105 hover:bg-white active:scale-95"
            >
              <Heart
                size={15}
                className={isSaved ? 'fill-coral text-coral' : 'text-slate-600'}
              />
            </button>
          )}

          {/* Bottom-left Highlight Tag */}
          {item.tag && (
            <div className="absolute bottom-3 left-3 rounded-full border border-white/25 bg-white/95 px-2.5 py-1 text-[10px] font-bold text-navy shadow-xs backdrop-blur-sm">
              {item.tag}
            </div>
          )}

          {/* Bottom-right Duration Pill on Image for quick scanning */}
          <div className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-navy/80 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur-sm">
            <CalendarDays size={11} className="text-teal-300" />
            <span>{item.duration}</span>
          </div>
        </div>

        {/* Card Body */}
        <div className="flex flex-1 flex-col p-4 sm:p-5">
          {/* Destination */}
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-teal">
            <MapPin size={12} className="shrink-0" />
            <span className="truncate">{locationLabel}</span>
          </div>

          {/* Title */}
          <h3 className="mt-1.5 line-clamp-2 font-display text-base font-bold leading-snug text-navy transition-colors group-hover:text-teal">
            {item.title}
          </h3>

          {/* Short Description (Hidden in compact mode to keep density clean) */}
          {!compact && item.shortDescription && (
            <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-500">
              {item.shortDescription}
            </p>
          )}

          {/* Top Inclusions Preview */}
          {!compact && topInclusions.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {topInclusions.map((inc) => (
                <span
                  key={inc}
                  className="inline-flex max-w-full items-center gap-1 rounded-md bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200/70"
                >
                  <Check size={11} className="shrink-0 text-teal" />
                  <span className="truncate">{inc}</span>
                </span>
              ))}
            </div>
          )}

          {/* Pricing & Action Footer */}
          <div className="mt-auto pt-4">
            <div className="flex items-end justify-between gap-2 border-t border-slate-100 pt-3.5">
              <div>
                {hasDiscount ? (
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-medium text-slate-400 line-through">
                      {peso(item.regularPrice)}
                    </span>
                    <span className="rounded bg-coral/10 px-1.5 py-0.5 text-[10px] font-bold text-coral">
                      Save {peso(savingsAmount)}
                    </span>
                  </div>
                ) : (
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Starting from
                  </span>
                )}

                <div className="mt-0.5 flex items-baseline gap-1">
                  <span className="font-display text-lg font-extrabold tracking-tight text-navy">
                    {peso(item.promoPrice)}
                  </span>
                  <span className="text-[11px] font-medium text-slate-400">/ pax</span>
                </div>
              </div>

              <span className="inline-flex h-9 items-center gap-1 rounded-full bg-slate-100 px-3 text-xs font-bold text-navy transition-all duration-200 group-hover:bg-teal group-hover:text-white">
                <span className="hidden sm:inline">Details</span>
                <ChevronRight size={15} className="transition-transform group-hover:translate-x-0.5" />
              </span>
            </div>
          </div>
        </div>
      </Link>
    );
  }