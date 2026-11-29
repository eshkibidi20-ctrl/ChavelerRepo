import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';

interface ProtectedRouteProps {
  allowedRoles?: readonly string[];
  redirectTo?: string;
}

export default function ProtectedRoute({
  allowedRoles,
  redirectTo = '/sign-in',
}: ProtectedRouteProps) {
  const { isAuthenticated, loading, hasRole } = useAuth();
  const location = useLocation();

  // Wait for initial /auth/me hydration before deciding to redirect
  if (loading) {
    return (
      <div className="grid min-h-[60vh] place-items-center px-5">
        <div className="flex items-center gap-3 text-xs font-bold uppercase tracking-[.18em] text-slate-400">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-teal border-t-transparent" />
          Verifying session…
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to={redirectTo} replace state={{ from: location }} />;
  }

  if (allowedRoles && !hasRole(allowedRoles)) {
    return <Navigate to="/account" replace />;
  }

  return <Outlet />;
}