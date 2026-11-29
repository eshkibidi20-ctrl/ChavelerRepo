import { clearAccessToken, getAccessToken } from '@/services/authService';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:5050/api';

export class ApiRequestError extends Error {
  constructor(readonly status: number, message = `Request failed with status ${status}`) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

export async function apiRequest<T>(path: string, options?: RequestInit): Promise<T> {
  const token = getAccessToken();
  const isFormData = typeof FormData !== 'undefined' && options?.body instanceof FormData;
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      Accept: 'application/json',
      ...(options?.body && !isFormData ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options?.headers,
    },
  });
  if (!response.ok) {
    if (response.status === 401 && token) {
      clearAccessToken();
      window.dispatchEvent(new Event('chaveler:auth-expired'));
    }
    let message = `Request failed with status ${response.status}`;
    try {
      const problem = (await response.json()) as {
        detail?: string;
        title?: string;
        errors?: Record<string, string[]>;
      };
      const validationMessage = Object.values(problem.errors ?? {}).flat().join(' ');
      message = problem.detail || validationMessage || problem.title || message;
    } catch {
      // Keep the status-based message for empty or non-JSON responses.
    }
    throw new ApiRequestError(response.status, message);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}
