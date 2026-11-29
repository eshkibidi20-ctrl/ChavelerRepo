import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Bell,
  CalendarCheck2,
  ChevronDown,
  FileCheck2,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Plane,
  Search,
  Settings,
  Ticket,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

const navigation = [
  { label: 'Overview', to: '/admin', icon: LayoutDashboard },
  { label: 'Bookings', to: '/admin/bookings', icon: CalendarCheck2, badge: '5' },
  { label: 'Packages', to: '/admin/packages', icon: Package },
  { label: 'Visa inquiries', to: '/admin/visa-inquiries', icon: FileCheck2, badge: '9' },
  { label: 'Users & access', to: '/admin/users', icon: Users },
  { label: 'Settings', to: '/admin/settings', icon: Settings },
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

export default function AdminLayout() {
  const { user, signOut } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState('');
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();
  const profileMenuRef = useRef<HTMLDivElement>(null);

  // Close mobile sidebar & profile menu on route change
  useEffect(() => {
    setSidebarOpen(false);
    setProfileMenuOpen(false);
  }, [location.pathname]);

  // Global Cmd+K / Ctrl+K shortcut and outside click handling
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setCommandOpen(false);
        setSidebarOpen(false);
        setProfileMenuOpen(false);
      }
    };
    const onPointerDown = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, []);

  const currentPage =
    navigation.find((item) =>
      item.to === '/admin'
        ? location.pathname === '/admin'
        : location.pathname.startsWith(item.to),
    )?.label ?? 'Overview';

  const filteredCommands = navigation.filter((item) =>
    item.label.toLowerCase().includes(commandQuery.trim().toLowerCase()),
  );

  const displayName = user?.name ?? 'Admin User';
  const displayEmail = user?.email ?? '';
  const displayRole =
    ['Administrator', 'Staff', 'Viewer'].find((role) => user?.roles.includes(role)) ??
    user?.roles[0] ??
    'Staff';

  const handleSignOut = () => {
    setProfileMenuOpen(false);
    signOut();
    navigate('/sign-in', { replace: true });
  };

  return (
    <div className="min-h-screen bg-[#f6f8fb] text-navy">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[260px] flex-col border-r border-slate-200/90 bg-white transition-[width,transform] duration-200 lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } ${collapsed ? 'lg:w-[84px]' : ''}`}
      >
        <div
          className={`flex h-[76px] items-center border-b border-slate-100 px-5 ${
            collapsed ? 'justify-center lg:px-3' : 'justify-between'
          }`}
        >
          <Link
            to="/admin"
            className={`flex items-center gap-3 ${collapsed ? 'lg:hidden' : ''}`}
          >
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-navy text-white shadow-sm">
              <Plane size={19} />
            </span>
            <span>
              <strong className="block font-display text-sm font-extrabold tracking-tight">
                CHAVELER<span className="text-coral">.</span>
              </strong>
              <small className="text-[9px] font-bold uppercase tracking-[.2em] text-slate-400">
                Admin desk
              </small>
            </span>
          </Link>

          {collapsed && (
            <Link to="/admin" title="Chaveler Admin" className="hidden lg:grid">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-navy text-white shadow-sm">
                <Plane size={19} />
              </span>
            </Link>
          )}

          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="touch-target grid place-items-center rounded-lg text-slate-400 hover:bg-slate-50 lg:hidden"
          >
            <X size={18} />
          </button>
        </div>

        <div className="scroll-boundary flex-1 overflow-y-auto px-3 py-6">
          {!collapsed && (
            <div className="mb-3 px-3 text-[10px] font-extrabold uppercase tracking-[.18em] text-slate-400">
              Workspace
            </div>
          )}
          <nav aria-label="Admin workspace navigation" className="space-y-1">
            {navigation.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  onClick={() => setSidebarOpen(false)}
                  key={item.to}
                  to={item.to}
                  end={item.to === '/admin'}
                  title={collapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    `group flex min-h-11 items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                      isActive
                        ? 'bg-navy text-white shadow-md shadow-navy/15'
                        : 'text-slate-600 hover:bg-slate-100/80 hover:text-navy'
                    } ${collapsed ? 'lg:justify-center' : ''}`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span className="flex items-center gap-3">
                        <span
                          className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg transition ${
                            isActive
                              ? 'bg-white/15 text-white'
                              : 'bg-slate-100 text-slate-600 group-hover:bg-white group-hover:text-teal'
                          }`}
                        >
                          <Icon size={16} />
                        </span>
                        <span className={collapsed ? 'lg:hidden' : ''}>{item.label}</span>
                      </span>

                      {'badge' in item && item.badge && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                            collapsed ? 'lg:hidden' : ''
                          } ${
                            item.label === 'Visa inquiries'
                              ? 'bg-coral text-white'
                              : isActive
                                ? 'bg-white/20 text-white'
                                : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>

          {!collapsed && (
            <div className="mt-8 rounded-2xl border border-slate-200/80 bg-slate-50/90 p-4">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold uppercase tracking-[.18em] text-teal">
                  API connected
                </span>
                <span className="h-2 w-2 rounded-full bg-teal" />
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                Signed in as <strong className="text-navy">{displayRole}</strong> on Chaveler Admin.
              </p>
            </div>
          )}
        </div>

        <div className="border-t border-slate-100 p-3">
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            className="touch-target hidden w-full items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold text-slate-500 transition hover:bg-slate-100/80 hover:text-navy lg:flex"
          >
            {collapsed ? (
              <PanelLeftOpen size={16} />
            ) : (
              <>
                <PanelLeftClose size={16} /> Collapse menu
              </>
            )}
          </button>
        </div>
      </aside>

      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close menu"
          onClick={() => setSidebarOpen(false)}
          className="overlay-reveal fixed inset-0 z-40 bg-navy/35 backdrop-blur-xs lg:hidden"
        />
      )}

      {/* Main Content Shell */}
      <div
        className={`transition-[padding] duration-200 lg:pl-[260px] ${collapsed ? 'lg:pl-[84px]' : ''}`}
      >
        <header className="sticky top-0 z-30 flex h-[76px] items-center justify-between border-b border-slate-200/90 bg-white/95 px-5 backdrop-blur-xl lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="touch-target rounded-xl p-2 text-navy hover:bg-slate-100 lg:hidden"
            >
              <Menu size={21} />
            </button>

            <span className="font-display text-sm font-extrabold text-navy lg:hidden">
              {currentPage}
            </span>

            <button
              type="button"
              onClick={() => {
                setCommandQuery('');
                setCommandOpen(true);
              }}
              className="touch-target hidden items-center gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-2 text-xs text-slate-400 transition hover:border-slate-300 hover:bg-white hover:text-navy sm:flex"
            >
              <Search size={15} />
              <span>Quick jump...</span>
              <kbd className="ml-8 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-sans text-[10px] font-bold text-slate-400">
                ⌘K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <Link
              to="/"
              target="_blank"
              rel="noreferrer"
              className="touch-target inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 transition hover:border-teal hover:text-teal"
            >
              <span className="hidden sm:inline">Live site</span>
              <ArrowUpRight size={14} />
            </Link>

            <button
              type="button"
              aria-label="Notifications"
              className="touch-target relative rounded-xl p-2.5 text-slate-500 transition hover:bg-slate-100 hover:text-navy"
            >
              <Bell size={18} />
              <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-coral ring-2 ring-white" />
            </button>

            <div className="hidden h-7 w-px bg-slate-200 sm:block" />

            {/* Live Admin Profile & Sign Out Menu */}
            <div ref={profileMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((prev) => !prev)}
                aria-expanded={profileMenuOpen}
                aria-haspopup="menu"
                className="touch-target flex items-center gap-2.5 rounded-xl p-1.5 pr-2 transition hover:bg-slate-100"
              >
                <span className="grid h-8 w-8 place-items-center rounded-full bg-teal/15 text-xs font-extrabold text-teal">
                  {getInitials(displayName)}
                </span>
                <span className="hidden text-left sm:block">
                  <strong className="block max-w-[140px] truncate text-xs font-bold text-navy">
                    {displayName}
                  </strong>
                  <small className="block text-[10px] font-semibold text-slate-400">
                    {displayRole}
                  </small>
                </span>
                <ChevronDown
                  size={14}
                  className={`hidden text-slate-400 transition-transform sm:block ${
                    profileMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {profileMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-60 overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-xl shadow-navy/10"
                >
                  <div className="border-b border-slate-100 px-3 py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <strong className="truncate text-xs font-extrabold text-navy">
                        {displayName}
                      </strong>
                      <span className="rounded-full bg-teal/10 px-2 py-0.5 text-[10px] font-extrabold text-teal">
                        {displayRole}
                      </span>
                    </div>
                    {displayEmail && (
                      <p className="mt-0.5 truncate text-[11px] text-slate-400">{displayEmail}</p>
                    )}
                  </div>

                  <div className="py-1">
                    <Link
                      to="/account"
                      role="menuitem"
                      className="touch-target flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 hover:text-navy"
                    >
                      <Ticket size={15} className="text-teal" />
                      My traveler bookings
                    </Link>
                    <Link
                      to="/"
                      role="menuitem"
                      className="touch-target flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 hover:text-navy"
                    >
                      <ArrowUpRight size={15} className="text-slate-400" />
                      View storefront
                    </Link>
                  </div>

                  <div className="border-t border-slate-100 pt-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleSignOut}
                      className="touch-target flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold text-rose-600 transition hover:bg-rose-50"
                    >
                      <LogOut size={15} />
                      Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1440px] p-5 lg:p-8">
          <div key={location.pathname} className="page-reveal">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Quick-Jump Command Palette (Cmd+K) */}
      {commandOpen && (
        <div
          onClick={() => setCommandOpen(false)}
          className="overlay-reveal fixed inset-0 z-50 flex items-start justify-center bg-navy/45 p-4 pt-24 backdrop-blur-xs"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Quick navigation"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-center gap-2.5 border-b border-slate-100 px-4 py-3.5">
              <Search size={16} className="text-teal" />
              <input
                autoFocus
                value={commandQuery}
                onChange={(e) => setCommandQuery(e.target.value)}
                placeholder="Jump to admin page..."
                className="w-full bg-transparent text-sm text-navy outline-none placeholder:text-slate-400"
              />
              <button
                type="button"
                onClick={() => setCommandOpen(false)}
                className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500"
              >
                ESC
              </button>
            </div>

            <div className="scroll-boundary max-h-72 overflow-y-auto p-2">
              {filteredCommands.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.to}
                    type="button"
                    onClick={() => {
                      navigate(item.to);
                      setCommandOpen(false);
                    }}
                    className="touch-target flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-navy transition hover:bg-slate-100"
                  >
                    <span className="flex items-center gap-3">
                      <Icon size={16} className="text-teal" />
                      {item.label}
                    </span>
                    {'badge' in item && item.badge && (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-extrabold text-slate-600">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  navigate('/');
                  setCommandOpen(false);
                }}
                className="touch-target mt-1 flex w-full items-center justify-between border-t border-slate-100 px-3 py-2.5 pt-3 text-left text-xs font-bold text-teal hover:bg-teal/5"
              >
                <span>Switch to customer storefront</span>
                <ArrowUpRight size={14} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}