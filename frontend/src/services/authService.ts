const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:5050/api';
const TOKEN_KEY = 'chaveler-access-token';
const EXPIRES_AT_KEY = 'chaveler-token-expires-at';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  roles: string[];
}

export interface AuthResponse {
  accessToken: string;
  expiresAt: string;
  user: AuthUser;
}

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface ResetPasswordRequest {
  email: string;
  token: string;
  newPassword: string;
}

export class AuthApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'AuthApiError';
  }
}

export function getTokenExpiry(): number | null {
  try {
    const raw = window.sessionStorage.getItem(EXPIRES_AT_KEY);
    if (!raw) return null;
    const timestamp = Date.parse(raw);
    return Number.isNaN(timestamp) ? null : timestamp;
  } catch {
    return null;
  }
}

export function isTokenExpired(bufferMs = 10_000): boolean {
  const expiresAt = getTokenExpiry();
  if (!expiresAt) return false;
  return Date.now() + bufferMs >= expiresAt;
}

export function getAccessToken(): string | null {
  try {
    const token = window.sessionStorage.getItem(TOKEN_KEY);
    if (!token) return null;
    if (isTokenExpired()) {
      clearAccessToken();
      return null;
    }
    return token;
  } catch {
    return null;
  }
}

export function saveAccessToken(token: string, expiresAt?: string): void {
  try {
    window.sessionStorage.setItem(TOKEN_KEY, token);
    if (expiresAt) {
      window.sessionStorage.setItem(EXPIRES_AT_KEY, expiresAt);
    } else {
      window.sessionStorage.removeItem(EXPIRES_AT_KEY);
    }
  } catch {
    // Ignore storage restriction errors
  }
}

export function clearAccessToken(): void {
  try {
    window.sessionStorage.removeItem(TOKEN_KEY);
    window.sessionStorage.removeItem(EXPIRES_AT_KEY);
  } catch {
    // Ignore storage restriction errors
  }
}

async function request<T>(
  path: string,
  body?: unknown,
  token?: string,
  method?: string,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: method ?? (body === undefined ? 'GET' : 'POST'),
      headers: {
        Accept: 'application/json',
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new AuthApiError(
      'Unable to reach the Chaveler server. Please check your connection and try again.',
      0,
    );
  }

  if (!response.ok) {
    if (response.status === 401 && token) {
      window.dispatchEvent(new Event('chaveler:auth-expired'));
    }

    let message = `Request failed (${response.status}).`;
    try {
      const problem = (await response.json()) as {
        detail?: string;
        message?: string;
        title?: string;
        errors?: Record<string, string[]>;
      };
      const validationMessage = Object.values(problem.errors ?? {}).flat().join(' ');
      message = problem.detail || problem.message || validationMessage || problem.title || message;
    } catch {
      // Use the status-based message for an empty or non-JSON response.
    }
    throw new AuthApiError(message, response.status);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export const registerAccount = (requestBody: RegisterRequest) =>
  request<{ message: string }>('/auth/register', requestBody);

export const confirmEmail = (email: string, code: string) =>
  request<void>('/auth/confirm-email', { email, code });

export const resendConfirmation = (email: string) =>
  request<{ message: string }>('/auth/resend-confirmation', { email });

export const requestPasswordReset = (email: string) =>
  request<{ message: string }>('/auth/forgot-password', { email });

export const resetPassword = (requestBody: ResetPasswordRequest) =>
  request<void>('/auth/reset-password', requestBody);

export const signIn = (requestBody: LoginRequest) =>
  request<AuthResponse>('/auth/login', requestBody);

export const signInWithGoogle = (credential: string) =>
  request<AuthResponse>('/auth/google', { credential });

export const getCurrentUser = (token: string) =>
  request<AuthUser>('/auth/me', undefined, token);

export const updateCurrentUser = (name: string, phone: string) =>
  request<AuthUser>('/auth/me', { name, phone }, getAccessToken() ?? undefined, 'PATCH');

export const changeCurrentPassword = (currentPassword: string, newPassword: string) =>
  request<void>(
    '/auth/change-password',
    { currentPassword, newPassword },
    getAccessToken() ?? undefined,
  );