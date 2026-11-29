import { useEffect } from 'react';
import { ArrowRight, CalendarDays, ShieldCheck, ShoppingBag, Trash2, Users, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { getLineSubtotal, useCart } from '@/context/CartContext';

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

export default function MiniCart({ onClose }: { onClose: () => void }) {
  const { items, discount, total, removeItem } = useCart();
  const navigate = useNavigate();

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  return (
    <div
      onClick={onClose}
      className="overlay-reveal fixed inset-0 z-50 bg-navy/45 backdrop-blur-xs transition-opacity"
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Your trip cart"
        onClick={(e) => e.stopPropagation()}
        className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
          <div>
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-teal">
              <span>Your trip cart</span>
              {items.length > 0 && (
                <span className="rounded-full bg-teal/10 px-2 py-0.5 text-[10px] text-teal">
                  {items.length} {items.length === 1 ? 'trip' : 'trips'}
                </span>
              )}
            </div>
            <h2 className="mt-0.5 font-display text-2xl font-extrabold text-navy">
              Almost there.
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close trip cart"
            className="touch-target grid place-items-center rounded-full bg-slate-100 text-slate-500 transition hover:bg-slate-200 hover:text-navy"
          >
            <X size={18} />
          </button>
        </div>

        {items.length > 0 ? (
          <>
            <div className="flex-1 space-y-3 overflow-y-auto p-6">
              {items.map((item) => {
                const lineTotal = getLineSubtotal(item);

                return (
                  <div
                    className="flex gap-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3.5 transition hover:border-slate-300"
                    key={item.id}
                  >
                    <Link
                      to={`/packages/${item.package.slug}`}
                      onClick={onClose}
                      className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-slate-200"
                    >
                      <img
                        src={item.package.imageUrl}
                        alt={item.package.title}
                        className="h-full w-full object-cover"
                      />
                    </Link>

                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/packages/${item.package.slug}`}
                        onClick={onClose}
                        className="block truncate text-sm font-bold text-navy transition hover:text-teal"
                      >
                        {item.package.title}
                      </Link>

                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays size={12} className="text-teal" />
                          {formatDate(item.travelDate)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Users size={12} className="text-teal" />
                          {item.adults} adult{item.adults !== 1 ? 's' : ''}
                          {item.children > 0
                            ? `, ${item.children} child${item.children !== 1 ? 'ren' : ''}`
                            : ''}
                        </span>
                      </div>

                      <div className="mt-2.5 flex items-center justify-between border-t border-slate-200/60 pt-2">
                        <span className="font-display text-sm font-extrabold text-navy">
                          {peso(lineTotal)}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          aria-label={`Remove ${item.package.title}`}
                          className="touch-target inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold text-slate-400 transition hover:bg-coral/10 hover:text-coral"
                        >
                          <Trash2 size={12} /> Remove
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Footer CTA */}
            <div className="border-t border-slate-200 bg-white p-6">
              {discount > 0 && (
                <div className="mb-2 flex justify-between text-xs font-bold text-teal">
                  <span>Promo discount applied</span>
                  <span>-{peso(discount)}</span>
                </div>
              )}
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-semibold text-slate-500">Estimated total</span>
                <span className="font-display text-2xl font-extrabold text-navy">
                  {peso(total)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate('/checkout');
                }}
                className="touch-target mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl bg-coral py-3.5 text-sm font-bold text-white shadow-lg shadow-coral/25 transition hover:bg-orange-600 active:scale-[0.99]"
              >
                Continue to checkout <ArrowRight size={15} />
              </button>
              <p className="mt-3 text-center text-[11px] font-medium text-slate-400">
                <ShieldCheck size={12} className="mr-1 inline text-teal" />
                No payment charged until booking confirmation
              </p>
            </div>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <div className="grid h-16 w-16 place-items-center rounded-2xl bg-slate-100 text-slate-400">
              <ShoppingBag size={28} />
            </div>
            <p className="mt-4 font-display text-lg font-bold text-navy">Your cart is waiting</p>
            <p className="mt-1 max-w-xs text-sm text-slate-500">
              Add a trip you love and it will show up here ready for checkout.
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                navigate('/packages');
              }}
              className="touch-target mt-6 rounded-xl bg-navy px-5 py-3 text-xs font-bold text-white transition hover:bg-slate-800"
            >
              Explore trips
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}