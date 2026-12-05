import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { CartItemDto, TourPackageDto } from '@/types/travel';

export const MAX_ADULTS = 20;
export const MAX_CHILDREN = 15;

export const getChildRate = (promoPrice: number) => Math.round(promoPrice * 0.5);

export const getLineSubtotal = (item: Pick<CartItemDto, 'package' | 'adults' | 'children'>) =>
  item.package.promoPrice * item.adults + getChildRate(item.package.promoPrice) * item.children;

const PROMO_RULES: Record<string, { label: string; compute: (subtotal: number) => number }> = {
  CHAVELER5: {
    label: '5% group & early-bird savings',
    compute: (subtotal) => Math.round(subtotal * 0.05),
  },
  FIRSTTRIP: {
    label: '₱1,000 welcome voucher',
    compute: (subtotal) => (subtotal >= 8000 ? 1000 : 0),
  },
};

interface CartContextValue {
  items: CartItemDto[];
  count: number;
  subtotal: number;
  discount: number;
  total: number;
  promoCode: string | null;
  promoLabel: string | null;
  cartOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  applyPromo: (code: string) => { ok: boolean; message: string };
  clearPromo: () => void;
  addItem: (
    packageItem: TourPackageDto,
    travelDate: string,
    adults: number,
    children: number,
  ) => void;
  removeItem: (id: string) => void;
  updateItem: (id: string, patch: Partial<Pick<CartItemDto, 'adults' | 'children'>>) => void;
  clear: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);
const storageKey = 'chaveler-trip-cart';

const clampInt = (value: number, min: number, max: number) => {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.floor(value)));
};

const isValidCartItem = (entry: unknown): entry is CartItemDto => {
  if (!entry || typeof entry !== 'object') return false;
  const candidate = entry as Partial<CartItemDto>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.travelDate === 'string' &&
    candidate.travelDate.length > 0 &&
    typeof candidate.adults === 'number' &&
    Number.isFinite(candidate.adults) &&
    candidate.adults >= 1 &&
    typeof candidate.children === 'number' &&
    Number.isFinite(candidate.children) &&
    candidate.children >= 0 &&
    Boolean(candidate.package) &&
    typeof candidate.package?.id === 'string' &&
    typeof candidate.package?.title === 'string' &&
    typeof candidate.package?.promoPrice === 'number' &&
    Number.isFinite(candidate.package.promoPrice)
  );
};

const loadInitialCart = (): CartItemDto[] => {
  try {
    const saved = window.localStorage.getItem(storageKey);
    if (!saved) return [];
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidCartItem).map((item) => ({
      ...item,
      adults: clampInt(item.adults, 1, MAX_ADULTS),
      children: clampInt(item.children, 0, MAX_CHILDREN),
    }));
  } catch {
    return [];
  }
};

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItemDto[]>(loadInitialCart);
  const [promoCode, setPromoCode] = useState<string | null>(null);
  const [cartOpen, setCartOpen] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(items));
    } catch {
      // Ignore storage quota or restricted-mode write errors
    }
  }, [items]);

  const value = useMemo<CartContextValue>(() => {
    const count = items.reduce((sum, item) => sum + item.adults + item.children, 0);
    const subtotal = items.reduce((sum, item) => sum + getLineSubtotal(item), 0);

    const activeRule = promoCode ? PROMO_RULES[promoCode] : undefined;
    const rawDiscount = activeRule && subtotal > 0 ? activeRule.compute(subtotal) : 0;
    const discount = Math.min(subtotal, Math.max(0, rawDiscount));
    const total = Math.max(0, subtotal - discount);

    return {
      items,
      count,
      subtotal,
      discount,
      total,
      promoCode: discount > 0 ? promoCode : null,
      promoLabel: discount > 0 && activeRule ? activeRule.label : null,
      cartOpen,
      openCart: () => setCartOpen(true),
      closeCart: () => setCartOpen(false),
      applyPromo: (rawCode) => {
        const normalized = rawCode.trim().toUpperCase();
        if (!normalized) {
          return { ok: false, message: 'Enter a promo code first.' };
        }
        const rule = PROMO_RULES[normalized];
        if (!rule) {
          return { ok: false, message: 'Promo code not recognized.' };
        }
        if (rule.compute(subtotal) <= 0) {
          return { ok: false, message: 'Minimum ₱8,000 trip total required for this voucher.' };
        }
        setPromoCode(normalized);
        return { ok: true, message: `Applied ${normalized} (${rule.label}).` };
      },
      clearPromo: () => setPromoCode(null),
      addItem: (packageItem, travelDate, adults, children) => {
        const safeDate = travelDate.trim();
        if (!safeDate) return;
        const safeAdults = clampInt(adults, 1, MAX_ADULTS);
        const safeChildren = clampInt(children, 0, MAX_CHILDREN);
        const entryId = `${packageItem.id}:${safeDate}`;

        setItems((current) => [
          ...current.filter((item) => item.id !== entryId),
          {
            id: entryId,
            package: packageItem,
            travelDate: safeDate,
            adults: safeAdults,
            children: safeChildren,
          },
        ]);
      },
      removeItem: (id) =>
        setItems((current) => {
          const next = current.filter((item) => item.id !== id);
          if (next.length === 0) setPromoCode(null);
          return next;
        }),
      updateItem: (id, patch) =>
        setItems((current) =>
          current.map((item) => {
            if (item.id !== id) return item;
            const nextAdults =
              patch.adults !== undefined ? clampInt(patch.adults, 1, MAX_ADULTS) : item.adults;
            const nextChildren =
              patch.children !== undefined
                ? clampInt(patch.children, 0, MAX_CHILDREN)
                : item.children;
            return { ...item, adults: nextAdults, children: nextChildren };
          }),
        ),
      clear: () => {
        setItems([]);
        setPromoCode(null);
      },
    };
  }, [items, promoCode, cartOpen]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used within CartProvider');
  return context;
}