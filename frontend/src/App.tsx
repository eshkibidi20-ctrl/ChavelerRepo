import { useEffect, useState, type ReactNode } from 'react';
import { BrowserRouter, Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { Compass, Home, Search } from 'lucide-react';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { CartProvider } from '@/context/CartContext';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import Landing from '@/pages/Landing';
import Packages from '@/pages/Packages';
import PackageDetails from '@/pages/PackageDetails';
import VisaAssistance from '@/pages/VisaAssistance';
import Checkout from '@/pages/Checkout';
import Account from '@/pages/Account';
import MiniCart from '@/components/ui/MiniCart';
import AdminLayout from '@/components/layout/AdminLayout';
import AdminDashboard from '@/pages/admin/Dashboard';
import AdminBookings from '@/pages/admin/Bookings';
import AdminPackages from '@/pages/admin/Packages';
import AdminVisaInquiries from '@/pages/admin/VisaInquiries';
import AdminUsers from '@/pages/admin/Users';
import AdminSettings from '@/pages/admin/Settings';
import AuthPage from '@/pages/AuthPage';

function AuthLoadingScreen({ label = 'Checking access…' }: { label?: string }) {
  return (
    <div className="grid min-h-[60vh] place-items-center px-5">
      <div className="flex items-center gap-3 text-xs font-bold uppercase tracking-[.18em] text-slate-400">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-teal border-t-transparent" />
        {label}
      </div>
    </div>
  );
}

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <AuthLoadingScreen />;
  if (!user) return <Navigate to="/sign-in" state={{ from: location }} replace />;
  return <>{children}</>;
}

function RequireAdmin() {
  const { user, loading, canAccessAdmin } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center">
        <AuthLoadingScreen label="Checking admin access…" />
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/sign-in" state={{ from: location }} replace />;
  }
  if (!canAccessAdmin) {
    return <Navigate to="/account" replace />;
  }
  return <AdminLayout />;
}

function GuestOnly({ children }: { children: ReactNode }) {
  const { user, loading, canAccessAdmin } = useAuth();

  if (loading) return <AuthLoadingScreen />;
  if (user) {
    return <Navigate to={canAccessAdmin ? '/admin' : '/account'} replace />;
  }
  return <>{children}</>;
}

function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      // Wait one animation frame so target sections (e.g. /#about) finish mounting
      const frame = window.requestAnimationFrame(() => {
        const target = document.querySelector(hash);
        if (target) {
          const navOffset = 84;
          const top = target.getBoundingClientRect().top + window.scrollY - navOffset;
          window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
        }
      });
      return () => window.cancelAnimationFrame(frame);
    }

    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname, hash]);

  return null;
}

function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-5 py-24 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-teal/10 text-teal">
        <Compass size={28} />
      </span>
      <div className="mt-5 text-xs font-extrabold uppercase tracking-[.18em] text-coral">
        404 — Off the map
      </div>
      <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-navy sm:text-4xl">
        We couldn’t find that page.
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-slate-500">
        The link may have moved or expired. Head back to our curated trips or explore the
        homepage to keep planning.
      </p>
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <Link
          to="/packages"
          className="inline-flex items-center gap-2 rounded-xl bg-coral px-5 py-3 text-xs font-bold text-white shadow-lg shadow-coral/20 transition hover:bg-orange-600"
        >
          <Search size={15} /> Browse packages
        </Link>
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-xs font-bold text-navy transition hover:border-teal hover:text-teal"
        >
          <Home size={15} /> Back to home
        </Link>
      </div>
    </div>
  );
}

function StorefrontLayout() {
  const [cartOpen, setCartOpen] = useState(false);
  const { pathname } = useLocation();

  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-navy focus:px-4 focus:py-2.5 focus:text-xs focus:font-bold focus:text-white"
      >
        Skip to content
      </a>

      <Navbar onCart={() => setCartOpen(true)} />
      <main id="main-content" className="flex-1">
        <div key={pathname} className="page-reveal">
          <Outlet />
        </div>
      </main>
      <Footer />
      {cartOpen && <MiniCart onClose={() => setCartOpen(false)} />}
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CartProvider>
          <ScrollToTop />
          <Routes>
            {/* Public Storefront Routes (with Navbar + Footer) */}
            <Route element={<StorefrontLayout />}>
              <Route path="/" element={<Landing />} />
              <Route path="/packages" element={<Packages />} />
              <Route path="/packages/:slug" element={<PackageDetails />} />
              <Route
                path="/visa-assistance"
                element={
                  <RequireAuth>
                    <VisaAssistance />
                  </RequireAuth>
                }
              />
              <Route
                path="/checkout"
                element={
                  <RequireAuth>
                    <Checkout />
                  </RequireAuth>
                }
              />
              <Route
                path="/account"
                element={
                  <RequireAuth>
                    <Account />
                  </RequireAuth>
                }
              />
              <Route
                path="/sign-in"
                element={
                  <GuestOnly>
                    <AuthPage />
                  </GuestOnly>
                }
              />
              <Route
                path="/sign-up"
                element={
                  <GuestOnly>
                    <AuthPage />
                  </GuestOnly>
                }
              />
              <Route path="/confirm-email" element={<AuthPage />} />
              <Route path="/forgot-password" element={<AuthPage />} />
              <Route path="/reset-password" element={<AuthPage />} />
              <Route path="*" element={<NotFound />} />
            </Route>

            {/* Admin Workspace Routes (standalone AdminLayout only) */}
            <Route path="/admin" element={<RequireAdmin />}>
              <Route index element={<AdminDashboard />} />
              <Route path="bookings" element={<AdminBookings />} />
              <Route path="packages" element={<AdminPackages />} />
              <Route path="visa-inquiries" element={<AdminVisaInquiries />} />
              <Route path="users" element={<AdminUsers />} />
              <Route path="settings" element={<AdminSettings />} />
              <Route path="*" element={<Navigate to="/admin" replace />} />
            </Route>
          </Routes>
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}