import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { GoogleLogin, GoogleOAuthProvider } from '@react-oauth/google';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  FileCheck2,
  KeyRound,
  Plane,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { AuthApiError } from '@/services/authService';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '';
const RESEND_COOLDOWN_SECONDS = 45;

interface AuthLocationState {
  confirmed?: boolean;
  passwordReset?: boolean;
  email?: string;
  from?: { pathname?: string };
}

function getErrorMessage(error: unknown): string {
  if (error instanceof AuthApiError) return error.message;
  if (error instanceof Error) return error.message;
  return 'We could not complete that request. Please try again.';
}

export default function AuthPage() {
  const {
    signIn,
    signInWithGoogle,
    register,
    confirmEmail,
    resendConfirmation,
    requestPasswordReset,
    resetPassword,
  } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const resetToken = new URLSearchParams(location.hash.slice(1)).get('token') ?? '';

  const mode =
    location.pathname === '/sign-up'
      ? 'register'
      : location.pathname === '/confirm-email'
        ? 'confirm'
        : location.pathname === '/forgot-password'
          ? 'forgot'
          : location.pathname === '/reset-password'
            ? 'reset'
            : 'login';

  const initialState = location.state as AuthLocationState | null;

  const [name, setName] = useState('');
  const [email, setEmail] = useState(
    searchParams.get('email') ?? initialState?.email ?? '',
  );
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [message, setMessage] = useState(
    initialState?.confirmed
      ? 'Your email is confirmed. You can now sign in.'
      : initialState?.passwordReset
        ? 'Your password has been reset. Sign in with your new password.'
        : '',
  );
  const [error, setError] = useState('');

  const formRef = useRef<HTMLFormElement>(null);

  // --- DIAGNOSTIC: log render + mode so we can see if the component is even mounting ---
  useEffect(() => {
    // eslint-disable-next-line no-console
    console.log('[AuthPage] mounted, pathname=', location.pathname, 'mode=', mode);
  }, [location.pathname, mode]);

  // Sync email query/state & reset transient fields when switching auth routes
  useEffect(() => {
    const state = location.state as AuthLocationState | null;
    const paramEmail = searchParams.get('email') ?? state?.email;
    if (paramEmail) setEmail(paramEmail);

    setError('');
    setMessage(
      state?.confirmed
        ? 'Your email is confirmed. You can now sign in.'
        : state?.passwordReset
          ? 'Your password has been reset. Sign in with your new password.'
          : '',
    );
    setPassword('');
    setPasswordConfirmation('');
    setCode('');
    setShowPassword(false);

    if (location.pathname === '/reset-password' && !resetToken) {
      setError('This reset link is incomplete or expired. Request a new password reset email.');
    }

    if (state?.confirmed || state?.passwordReset) {
      navigate(`${location.pathname}${location.search}${location.hash}`, {
        replace: true,
        state: state.from ? { from: state.from } : null,
      });
    }
  }, [location.pathname, location.search, location.hash, location.state, navigate, resetToken, searchParams]);

  // Countdown timer
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const passwordChecks = useMemo(
    () => [
      { label: '12+ characters', met: password.length >= 12 },
      { label: 'Uppercase', met: /[A-Z]/.test(password) },
      { label: 'Lowercase', met: /[a-z]/.test(password) },
      { label: 'Number', met: /\d/.test(password) },
      { label: 'Symbol', met: /[^A-Za-z0-9]/.test(password) },
    ],
    [password],
  );

  const passwordsMatch =
    passwordConfirmation.length > 0 && password === passwordConfirmation;

  const continueAfterSignIn = (roles: string[]) => {
    const from = (location.state as AuthLocationState | null)?.from?.pathname;
    const canAccessAdmin = roles.some((role) =>
      ['Administrator', 'Staff', 'Viewer'].includes(role),
    );
    const destination = from?.startsWith('/admin') && !canAccessAdmin ? undefined : from;
    navigate(destination ?? (canAccessAdmin ? '/admin' : '/account'), { replace: true });
  };

  const submitForm = async (e?: FormEvent<HTMLFormElement>) => {
    e?.preventDefault();
    // eslint-disable-next-line no-console
    console.log('[AuthPage] submitForm called', { mode, busy, email, passwordLen: password.length });

    if (busy) {
      // eslint-disable-next-line no-console
      console.warn('[AuthPage] submitForm early-return: busy=true');
      return;
    }
    setBusy(true);
    setError('');
    setMessage('');

    try {
      if (mode === 'register') {
        // eslint-disable-next-line no-console
        console.log('[AuthPage] calling register()');
        await register({ name: name.trim(), email: email.trim(), password });
        // eslint-disable-next-line no-console
        console.log('[AuthPage] register() resolved, navigating to /confirm-email');
        navigate(`/confirm-email?email=${encodeURIComponent(email.trim())}`, {
          state: initialState?.from ? { from: initialState.from } : null,
        });
      } else if (mode === 'confirm') {
        await confirmEmail(email.trim(), code);
        navigate('/sign-in', {
          replace: true,
          state: {
            confirmed: true,
            email: email.trim(),
            ...(initialState?.from ? { from: initialState.from } : {}),
          },
        });
      } else if (mode === 'forgot') {
        if (resendCooldown > 0) return;
        const result = await requestPasswordReset(email.trim());
        setMessage(result.message);
        setResendCooldown(RESEND_COOLDOWN_SECONDS);
      } else if (mode === 'reset') {
        if (!resetToken) {
          setError('This reset link is incomplete or expired. Request a new password reset email.');
          return;
        }
        if (password !== passwordConfirmation) {
          setError('The passwords do not match.');
          return;
        }
        await resetPassword({ email: email.trim(), token: resetToken, newPassword: password });
        navigate('/sign-in', {
          replace: true,
          state: { passwordReset: true, email: email.trim() },
        });
      } else {
        const signedInUser = await signIn({ email: email.trim(), password });
        continueAfterSignIn(signedInUser.roles);
      }
    } catch (requestError) {
      // eslint-disable-next-line no-console
      console.error('[AuthPage] submit error', requestError);
      setError(getErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    // eslint-disable-next-line no-console
    console.log('[AuthPage] handleSubmit fired');
    event.preventDefault();
    void submitForm(event);
  };

  const handleCodeChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 6);
    setCode(digits);
    if (digits.length === 6 && email.trim() && !busy) {
      window.requestAnimationFrame(() => {
        formRef.current?.requestSubmit();
      });
    }
  };

  const handleGoogleSignIn = async (credential?: string) => {
    if (!credential) {
      setError('Google did not return a sign-in credential. Please try again.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const signedInUser = await signInWithGoogle(credential);
      continueAfterSignIn(signedInUser.roles);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    if (busy || !email.trim() || resendCooldown > 0) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const result = await resendConfirmation(email.trim());
      setMessage(result.message);
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  };

  const title =
    mode === 'register'
      ? 'Create your account'
      : mode === 'confirm'
        ? 'Check your email'
        : mode === 'forgot'
          ? 'Forgot your password?'
          : mode === 'reset'
            ? 'Choose a new password'
            : 'Welcome back';

  const subtitle =
    mode === 'register'
      ? 'Save your itineraries, unlock member vouchers, and track bookings in one place.'
      : mode === 'confirm'
        ? 'Enter or paste the six-digit confirmation code we sent to your inbox.'
        : mode === 'forgot'
          ? 'Enter your account email and we’ll send a password reset link if it matches an account.'
          : mode === 'reset'
            ? 'Choose a strong new password for your Chaveler account.'
            : 'Sign in to manage upcoming trips, vouchers, and visa requests.';

  const socialAuthMode = mode === 'login' || mode === 'register';
  const emailQuerySuffix = email.trim() ? `?email=${encodeURIComponent(email.trim())}` : '';

  return (
    <div className="mx-auto grid min-h-[calc(100vh-152px)] max-w-6xl items-center gap-10 px-5 py-12 lg:grid-cols-[1fr_0.88fr] lg:px-8">
      <section className="relative hidden overflow-hidden rounded-[2rem] bg-navy p-10 text-white shadow-xl lg:flex lg:min-h-[600px] lg:flex-col lg:justify-between">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-teal/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-coral/15 blur-3xl"
        />
        <div className="relative">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm font-bold text-white/80 transition hover:text-white"
          >
            <ArrowLeft size={16} /> Back to Chaveler
          </Link>
        </div>
        <div className="relative max-w-md">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white/10 text-teal-200 ring-1 ring-white/15">
            <Plane size={27} />
          </span>
          <p className="mt-7 text-xs font-extrabold uppercase tracking-[.2em] text-teal-200">
            Your next trip, closer
          </p>
          <h1 className="mt-3 font-display text-4xl font-extrabold leading-tight">
            Plan with confidence. Travel with Chaveler.
          </h1>
          <p className="mt-4 text-sm leading-7 text-white/70">
            Everything from curated island escapes to embassy visa checklists—kept organized in one
            place.
          </p>
          <ul className="mt-7 space-y-3 text-xs font-medium text-white/80">
            <li className="flex items-center gap-2.5">
              <span className="grid h-6 w-6 place-items-center rounded-lg bg-teal/20 text-teal-200">
                <Sparkles size={13} />
              </span>
              Instant access to e-vouchers and booking references
            </li>
            <li className="flex items-center gap-2.5">
              <span className="grid h-6 w-6 place-items-center rounded-lg bg-teal/20 text-teal-200">
                <FileCheck2 size={13} />
              </span>
              Real-time visa inquiry updates from travel specialists
            </li>
          </ul>
        </div>
        <div className="relative flex items-center gap-2 border-t border-white/10 pt-5 text-xs font-semibold text-white/60">
          <ShieldCheck size={16} className="text-teal-200" />
          Encrypted session &amp; verified traveler account
        </div>
      </section>

      <section className="mx-auto w-full max-w-md">
        <Link
          to="/"
          className="mb-8 inline-flex items-center gap-2 text-xs font-bold text-slate-500 transition hover:text-navy lg:hidden"
        >
          <ArrowLeft size={15} /> Back to Chaveler
        </Link>

        <div className="mb-7">
          <span className="mb-5 grid h-11 w-11 place-items-center rounded-xl bg-teal/10 text-teal">
            {mode === 'confirm' || mode === 'forgot' || mode === 'reset' ? (
              <KeyRound size={20} />
            ) : (
              <ShieldCheck size={20} />
            )}
          </span>
          <h2 className="font-display text-3xl font-extrabold tracking-tight text-navy">{title}</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-500">{subtitle}</p>
        </div>

        {socialAuthMode && GOOGLE_CLIENT_ID && (
          <div className={`mb-6 ${busy ? 'pointer-events-none opacity-60' : ''}`}>
            <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
              <GoogleLogin
                onSuccess={(result) => void handleGoogleSignIn(result.credential)}
                onError={() => setError('Google sign-in failed. Please try again.')}
                useOneTap={false}
                text={mode === 'register' ? 'signup_with' : 'signin_with'}
                shape="rectangular"
                width="100%"
              />
            </GoogleOAuthProvider>
          </div>
        )}

        {socialAuthMode && !GOOGLE_CLIENT_ID && (
          <p className="mb-6 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs leading-relaxed text-slate-500">
            Google sign-in can be enabled by setting <code>VITE_GOOGLE_CLIENT_ID</code>.
          </p>
        )}

        {socialAuthMode && (
          <div className="mb-6 flex items-center gap-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            <span className="h-px flex-1 bg-slate-200" /> or continue with email{' '}
            <span className="h-px flex-1 bg-slate-200" />
          </div>
        )}

        {/* noValidate is diagnostic: lets JS handle submit even if a field fails native validation */}
        <form ref={formRef} onSubmit={handleSubmit} className="space-y-4" noValidate>
          {mode === 'register' && (
            <label className="block text-xs font-bold text-slate-600">
              Full name
              <input
                required
                minLength={2}
                maxLength={160}
                autoComplete="name"
                placeholder="Juan Dela Cruz"
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-navy outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-teal focus:ring-2 focus:ring-teal/15"
              />
            </label>
          )}

          <label className="block text-xs font-bold text-slate-600">
            Email address
            <input
              required
              type="email"
              maxLength={254}
              autoComplete="email"
              placeholder="you@example.com"
              readOnly={mode === 'reset' && Boolean(email)}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-navy outline-none transition placeholder:font-normal placeholder:text-slate-400 read-only:cursor-not-allowed read-only:bg-slate-50 read-only:text-slate-500 focus:border-teal focus:ring-2 focus:ring-teal/15"
            />
          </label>

          {mode === 'confirm' ? (
            <label className="block text-xs font-bold text-slate-600">
              Six-digit confirmation code
              <input
                required
                autoFocus
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                minLength={6}
                maxLength={6}
                placeholder="000000"
                value={code}
                onChange={(event) => handleCodeChange(event.target.value)}
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-center font-mono text-xl font-extrabold tracking-[.45em] text-navy outline-none transition placeholder:tracking-[.45em] placeholder:text-slate-300 focus:border-teal focus:ring-2 focus:ring-teal/15"
              />
            </label>
          ) : mode === 'forgot' ? null : (
            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="auth-password" className="text-xs font-bold text-slate-600">
                  {mode === 'reset' ? 'New password' : 'Password'}
                </label>
                {mode === 'login' && (
                  <Link
                    to={`/forgot-password${emailQuerySuffix}`}
                    className="text-xs font-bold text-teal transition hover:text-navy"
                  >
                    Forgot password?
                  </Link>
                )}
              </div>

              <div className="relative mt-2">
                <input
                  id="auth-password"
                  required
                  type={showPassword ? 'text' : 'password'}
                  minLength={mode === 'register' || mode === 'reset' ? 12 : 1}
                  maxLength={128}
                  autoComplete={
                    mode === 'register' || mode === 'reset' ? 'new-password' : 'current-password'
                  }
                  placeholder={
                    mode === 'register' || mode === 'reset'
                      ? 'At least 12 characters'
                      : 'Enter your password'
                  }
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-4 pr-11 text-sm font-medium text-navy outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-teal focus:ring-2 focus:ring-teal/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-navy"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>

              {(mode === 'register' || mode === 'reset') && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {passwordChecks.map((rule) => (
                    <span
                      key={rule.label}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition ${
                        rule.met ? 'bg-teal/10 text-teal' : 'bg-slate-100 text-slate-400'
                      }`}
                    >
                      <Check size={11} strokeWidth={2.75} />
                      {rule.label}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {mode === 'reset' && (
            <div>
              <label className="block text-xs font-bold text-slate-600">
                Confirm new password
                <input
                  required
                  type={showPassword ? 'text' : 'password'}
                  minLength={12}
                  maxLength={128}
                  autoComplete="new-password"
                  placeholder="Re-enter your new password"
                  value={passwordConfirmation}
                  onChange={(event) => setPasswordConfirmation(event.target.value)}
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-navy outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-teal focus:ring-2 focus:ring-teal/15"
                />
              </label>
              {passwordConfirmation.length > 0 && (
                <p
                  className={`mt-1.5 text-[11px] font-semibold ${
                    passwordsMatch ? 'text-teal' : 'text-coral'
                  }`}
                >
                  {passwordsMatch ? 'Passwords match' : 'Passwords do not match yet'}
                </p>
              )}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-200/80 bg-red-50 px-4 py-3 text-xs font-semibold leading-relaxed text-red-700"
            >
              <AlertCircle size={15} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {message && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border border-teal/20 bg-teal/10 px-4 py-3 text-xs font-semibold leading-relaxed text-teal"
            >
              <CheckCircle2 size={15} className="confirmation-pulse mt-0.5 shrink-0" />
              <span>{message}</span>
            </div>
          )}

          <button
            type="submit"
            onClick={() => {
              // eslint-disable-next-line no-console
              console.log('[AuthPage] submit button clicked, disabled=', busy);
            }}
            disabled={
              busy ||
              (mode === 'forgot' && resendCooldown > 0) ||
              (mode === 'reset' && !resetToken)
            }
            className="touch-target flex w-full items-center justify-center gap-2 rounded-xl bg-coral px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-coral/20 transition hover:bg-orange-600 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy
              ? 'Please wait…'
              : mode === 'register'
                ? 'Create account'
                : mode === 'confirm'
                  ? 'Confirm email'
                  : mode === 'forgot'
                    ? resendCooldown > 0
                      ? `Send again in ${resendCooldown}s`
                      : 'Send reset link'
                    : mode === 'reset'
                      ? 'Reset password'
                      : 'Sign in'}
            {!busy && !(mode === 'forgot' && resendCooldown > 0) && <ArrowRight size={16} />}
          </button>
        </form>

        {mode === 'confirm' ? (
          <div className="mt-5 flex flex-col items-center gap-2.5 text-xs">
            <button
              type="button"
              disabled={busy || !email.trim() || resendCooldown > 0}
              onClick={() => void handleResend()}
              className="font-bold text-teal transition hover:text-navy disabled:cursor-not-allowed disabled:opacity-50"
            >
              {resendCooldown > 0
                ? `Resend code in ${resendCooldown}s`
                : 'Resend confirmation code'}
            </button>
            <Link to="/sign-up" className="font-semibold text-slate-400 hover:text-navy">
              Use a different email address
            </Link>
          </div>
        ) : mode === 'forgot' || mode === 'reset' ? (
          <p className="mt-6 text-center text-xs text-slate-500">
            Remember your password?{' '}
            <Link
              to={`/sign-in${emailQuerySuffix}`}
              className="font-extrabold text-teal transition hover:text-navy"
            >
              Sign in
            </Link>
          </p>
        ) : (
          <p className="mt-6 text-center text-xs text-slate-500">
            {mode === 'register' ? 'Already have an account?' : 'New to Chaveler?'}{' '}
            <Link
              to={mode === 'register' ? '/sign-in' : '/sign-up'}
              className="font-extrabold text-teal transition hover:text-navy"
            >
              {mode === 'register' ? 'Sign in' : 'Create an account'}
            </Link>
          </p>
        )}
      </section>
    </div>
  );
}