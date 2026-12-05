import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  ShoppingBag,
  Ticket,
  UserRound,
  X,
} from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import Brand from '@/components/layout/Brand';

const navItems = [
  { label: 'Home', to: '/' },
  { label: 'Domestic', to: '/packages?category=Domestic' },
  { label: 'International', to: '/packages?category=International' },
  { label: 'Activities', to: '/packages?category=Activities' },
  { label: 'Visa Assistance', to: '/visa-assistance' },
  { label: 'About Us', to: '/#about' },
] as const;

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

export default function Navbar({ onCart }: { onCart: () => void }) {
  const { count } = useCart();
  const { user, canAccessAdmin, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();
  const accountMenuRef = useRef<HTMLDivElement>(null);

  // Close menus whenever route/query changes
  useEffect(() => {
    setMobileOpen(false);
    setAccountMenuOpen(false);
  }, [location.pathname, location.search, location.hash]);

  // Close menus on Escape key or outside click
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
        setAccountMenuOpen(false);
      }
    };
    const onPointerDown = (e: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, []);

  const isActive = (to: string) => {
    const currentFull = `${location.pathname}${location.search}`;
    if (to === '/') return location.pathname === '/' && !location.hash;
    if (to.startsWith('/#')) return location.pathname === '/' && location.hash === to.slice(1);
    return currentFull === to;
  };

  const handleSignOut = () => {
    setAccountMenuOpen(false);
    setMobileOpen(false);
    signOut();
    navigate('/');
  };

  const firstName = user?.name.trim().split(/\s+/)[0] ?? 'Account';
  const primaryRole = user?.roles[0] ?? 'Traveler';

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-xl">
      <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-5 lg:px-8">
        <Brand />

        {/* Desktop Primary Navigation */}
        <nav aria-label="Main navigation" className="hidden items-center gap-1 lg:flex">
          {navItems.map(({ label, to }) => {
            const active = isActive(to);
            return (
              <Link
                key={label}
                to={to}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex min-h-11 items-center rounded-xl px-3.5 py-2 text-[13px] font-semibold transition ${
                  active
                    ? 'bg-teal/10 font-bold text-teal'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-navy'
                }`}
              >
                {label}
              </Link>
            );
          })}
        </nav>

        {/* Utility, Auth & Cart Actions */}
        <div className="flex items-center gap-2">
          <Link
            to="/packages"
            state={{ focusSearch: true }}
            aria-label="Search trips"
            className="touch-target hidden items-center justify-center rounded-xl p-2.5 text-slate-500 transition hover:bg-slate-100 hover:text-navy sm:inline-flex"
          >
            <Search size={18} />
          </Link>

          {user ? (
            <div ref={accountMenuRef} className="relative hidden sm:block">
              <button
                type="button"
                onClick={() => setAccountMenuOpen((prev) => !prev)}
                aria-expanded={accountMenuOpen}
                aria-haspopup="menu"
                className="touch-target inline-flex items-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-2.5 py-1.5 text-xs font-bold text-navy transition hover:border-teal/40 hover:bg-white"
              >
                <span className="grid h-7 w-7 place-items-center rounded-lg bg-teal/15 text-[11px] font-extrabold text-teal">
                  {getInitials(user.name)}
                </span>
                <span className="hidden max-w-[110px] truncate xl:inline">{firstName}</span>
                <ChevronDown
                  size={14}
                  className={`text-slate-400 transition-transform ${accountMenuOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {accountMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-60 overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-xl shadow-navy/10"
                >
                  <div className="border-b border-slate-100 px-3 py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <strong className="truncate text-xs font-extrabold text-navy">
                        {user.name}
                      </strong>
                      <span className="rounded-full bg-teal/10 px-2 py-0.5 text-[10px] font-extrabold text-teal">
                        {primaryRole}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-slate-400">{user.email}</p>
                  </div>

                  <div className="py-1">
                    <Link
                      to="/account"
                      role="menuitem"
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 hover:text-navy"
                    >
                      <Ticket size={15} className="text-teal" />
                      My bookings
                    </Link>

                    {canAccessAdmin && (
                      <Link
                        to="/admin"
                        role="menuitem"
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 hover:text-navy"
                      >
                        <LayoutDashboard size={15} className="text-coral" />
                        Admin desk
                      </Link>
                    )}
                  </div>

                  <div className="border-t border-slate-100 pt-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleSignOut}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold text-rose-600 transition hover:bg-rose-50"
                    >
                      <LogOut size={15} />
                      Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <Link
              to="/sign-in"
              aria-label="Sign in to your account"
              className="touch-target hidden items-center gap-1.5 rounded-xl border border-slate-200/80 px-3 py-2 text-xs font-bold text-navy transition hover:border-teal hover:text-teal sm:inline-flex"
            >
              <UserRound size={16} className="text-teal" />
              <span>Sign in</span>
            </Link>
          )}

          <button
            type="button"
            onClick={onCart}
            aria-label={`Open trip cart${count > 0 ? `, ${count} guests selected` : ''}`}
            className="touch-target relative inline-flex items-center gap-2 rounded-xl bg-navy px-3.5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-slate-800 active:scale-[0.98]"
          >
            <ShoppingBag size={17} />
            <span className="hidden sm:inline">Trip cart</span>
            {count > 0 && (
              <span className="grid h-5 min-w-5 place-items-center rounded-full bg-coral px-1.5 text-[10px] font-extrabold text-white">
                {count}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="touch-target rounded-xl p-2.5 text-navy transition hover:bg-slate-100 lg:hidden"
          >
            <span className="relative grid h-5 w-5 place-items-center">
              <Menu
                size={20}
                aria-hidden="true"
                className={`icon-crossfade absolute ${mobileOpen ? 'scale-75 opacity-0 blur-sm' : 'scale-100 opacity-100 blur-0'}`}
              />
              <X
                size={20}
                aria-hidden="true"
                className={`icon-crossfade absolute ${mobileOpen ? 'scale-100 opacity-100 blur-0' : 'scale-75 opacity-0 blur-sm'}`}
              />
            </span>
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-slate-100 bg-white px-5 pb-5 pt-3 shadow-xl lg:hidden"
        >
          {user && (
            <div className="mb-3 flex items-center justify-between rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3.5">
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-teal/15 text-xs font-extrabold text-teal">
                  {getInitials(user.name)}
                </span>
                <div className="min-w-0">
                  <strong className="block truncate text-xs font-extrabold text-navy">
                    {user.name}
                  </strong>
                  <small className="block truncate text-[11px] text-slate-400">{user.email}</small>
                </div>
              </div>
              <span className="rounded-full bg-teal/10 px-2.5 py-0.5 text-[10px] font-extrabold text-teal">
                {primaryRole}
              </span>
            </div>
          )}

          <div className="space-y-1">
            {navItems.map(({ label, to }) => {
              const active = isActive(to);
              return (
                <Link
                  onClick={() => setMobileOpen(false)}
                  key={label}
                  to={to}
                  aria-current={active ? 'page' : undefined}
                  className={`flex min-h-11 items-center rounded-xl px-3.5 py-3 text-sm font-semibold transition ${
                    active
                      ? 'bg-teal/10 font-bold text-teal'
                      : 'text-slate-700 hover:bg-slate-50 hover:text-navy'
                  }`}
                >
                  {label}
                </Link>
              );
            })}
          </div>

          <div className="mt-3 space-y-2 border-t border-slate-100 pt-4">
            <div className="grid grid-cols-2 gap-2.5">
              <Link
                to="/packages"
                state={{ focusSearch: true }}
                onClick={() => setMobileOpen(false)}
                className="touch-target flex items-center justify-center gap-2 rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-navy transition hover:bg-slate-50"
              >
                <Search size={15} className="text-teal" /> Search trips
              </Link>
              <Link
                to={user ? '/account' : '/sign-in'}
                onClick={() => setMobileOpen(false)}
                className="touch-target flex items-center justify-center gap-2 rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-navy transition hover:bg-slate-50"
              >
                <UserRound size={15} className="text-teal" /> {user ? 'My bookings' : 'Sign in'}
              </Link>
            </div>

            {user && (
              <div className="grid grid-cols-2 gap-2.5">
                {canAccessAdmin && (
                  <Link
                    to="/admin"
                    onClick={() => setMobileOpen(false)}
                    className="touch-target flex items-center justify-center gap-1.5 rounded-xl bg-navy py-2.5 text-xs font-bold text-white"
                  >
                    <LayoutDashboard size={14} className="text-coral" /> Admin desk
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleSignOut}
                  className={`touch-target flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/70 py-2.5 text-xs font-bold text-rose-600 ${
                    canAccessAdmin ? '' : 'col-span-2'
                  }`}
                >
                  <LogOut size={14} /> Sign out
                </button>
              </div>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}