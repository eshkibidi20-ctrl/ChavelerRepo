import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  clearAccessToken,
  changeCurrentPassword,
  confirmEmail as confirmEmailRequest,
  getAccessToken,
  getCurrentUser,
  getTokenExpiry,
  registerAccount,
  requestPasswordReset,
  resendConfirmation,
  resetPassword as resetPasswordRequest,
  saveAccessToken,
  signIn as signInRequest,
  signInWithGoogle as googleSignInRequest,
  updateCurrentUser,
  type AuthResponse,
  type AuthUser,
  type LoginRequest,
  type RegisterRequest,
  type ResetPasswordRequest,
} from '@/services/authService';

export const ADMIN_ROLES = ['Administrator', 'Staff', 'Viewer'] as const;

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  isAuthenticated: boolean;
  canAccessAdmin: boolean;
  hasRole: (allowedRoles: readonly string[]) => boolean;
  signIn: (request: LoginRequest) => Promise<AuthUser>;
  signInWithGoogle: (credential: string) => Promise<AuthUser>;
  register: (request: RegisterRequest) => Promise<{ message: string }>;
  confirmEmail: (email: string, code: string) => Promise<void>;
  resendConfirmation: (email: string) => Promise<{ message: string }>;
  requestPasswordReset: (email: string) => Promise<{ message: string }>;
  resetPassword: (request: ResetPasswordRequest) => Promise<void>;
  updateProfile: (name: string, phone: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function completeSignIn(response: AuthResponse, setUser: (user: AuthUser) => void): void {
  saveAccessToken(response.accessToken, response.expiresAt);
  setUser(response.user);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const signOut = useCallback(() => {
    clearAccessToken();
    setUser(null);
  }, []);

  // Initial session hydration on mount
  useEffect(() => {
    let active = true;
    const token = getAccessToken();
    if (!token) {
      setLoading(false);
      return () => {
        active = false;
      };
    }

    void getCurrentUser(token)
      .then((currentUser) => {
        if (active) setUser(currentUser);
      })
      .catch(() => {
        clearAccessToken();
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // Listen for 401 session expiry events dispatched by API helpers
  useEffect(() => {
    const onExpired = () => signOut();
    window.addEventListener('chaveler:auth-expired', onExpired);
    return () => window.removeEventListener('chaveler:auth-expired', onExpired);
  }, [signOut]);

  // Schedule automatic sign-out right before JWT expiresAt
  useEffect(() => {
    if (!user) return;
    const expiresAt = getTokenExpiry();
    if (!expiresAt) return;

    const remainingMs = expiresAt - Date.now() - 5_000;
    if (remainingMs <= 0) {
      signOut();
      return;
    }

    const timer = window.setTimeout(signOut, remainingMs);
    return () => window.clearTimeout(timer);
  }, [user, signOut]);

  const signIn = useCallback(async (request: LoginRequest) => {
    const response = await signInRequest(request);
    completeSignIn(response, setUser);
    return response.user;
  }, []);

  const signInWithGoogle = useCallback(async (credential: string) => {
    const response = await googleSignInRequest(credential);
    completeSignIn(response, setUser);
    return response.user;
  }, []);

  const register = useCallback((request: RegisterRequest) => registerAccount(request), []);
  const confirmEmail = useCallback(
    (email: string, code: string) => confirmEmailRequest(email, code),
    [],
  );
  const resendCode = useCallback((email: string) => resendConfirmation(email), []);
  const requestPasswordResetEmail = useCallback(
    (email: string) => requestPasswordReset(email),
    [],
  );
  const resetPassword = useCallback(
    (request: ResetPasswordRequest) => resetPasswordRequest(request),
    [],
  );
  const updateProfile = useCallback(async (name: string, phone: string) => {
    const updatedUser = await updateCurrentUser(name, phone);
    setUser(updatedUser);
  }, []);
  const changePassword = useCallback(
    (currentPassword: string, newPassword: string) =>
      changeCurrentPassword(currentPassword, newPassword),
    [],
  );

  const hasRole = useCallback(
    (allowedRoles: readonly string[]) =>
      Boolean(user?.roles.some((role) => allowedRoles.includes(role))),
    [user],
  );

  const canAccessAdmin = useMemo(() => hasRole(ADMIN_ROLES), [hasRole]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      isAuthenticated: user !== null,
      canAccessAdmin,
      hasRole,
      signIn,
      signInWithGoogle,
      register,
      confirmEmail,
      resendConfirmation: resendCode,
      requestPasswordReset: requestPasswordResetEmail,
      resetPassword,
      updateProfile,
      changePassword,
      signOut,
    }),
    [
      user,
      loading,
      canAccessAdmin,
      hasRole,
      signIn,
      signInWithGoogle,
      register,
      confirmEmail,
      resendCode,
      requestPasswordResetEmail,
      resetPassword,
      updateProfile,
      changePassword,
      signOut,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider.');
  return context;
}