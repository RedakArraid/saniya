import type { ApiErrorPayload } from './types';

export class ApiClientError extends Error {
  statusCode: number;
  errors?: Record<string, string[]>;

  constructor(message: string, statusCode: number, errors?: Record<string, string[]>) {
    super(message);
    this.name = 'ApiClientError';
    this.statusCode = statusCode;
    this.errors = errors;
  }
}

function extractErrorMessage(payload: Partial<ApiErrorPayload> | null, fallbackStatus: number): string {
  if (payload?.message) {
    if (Array.isArray(payload.message)) {
      return payload.message.join(' ');
    }
    return payload.message;
  }
  if (payload?.errors) {
    const firstKey = Object.keys(payload.errors)[0];
    if (firstKey && payload.errors[firstKey]?.length) {
      return payload.errors[firstKey][0];
    }
  }
  if (fallbackStatus === 401) return 'Veuillez vous connecter pour continuer.';
  if (fallbackStatus === 403) return 'Accès refusé.';
  if (fallbackStatus === 404) return 'Ressource introuvable.';
  return 'Une erreur est survenue. Veuillez réessayer.';
}

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '');

let refreshPromise: Promise<boolean> | null = null;

async function tryRefreshSession(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = fetch(`${API_BASE_URL}/api/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  retryOn401 = true,
): Promise<T> {
  const normalizedPath = path.startsWith('/api') ? path : `/api${path.startsWith('/') ? path : `/${path}`}`;
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

  const headers: HeadersInit = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers || {}),
  };

  const res = await fetch(`${API_BASE_URL}${normalizedPath}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (
    res.status === 401 &&
    retryOn401 &&
    !normalizedPath.includes('/auth/login') &&
    !normalizedPath.includes('/auth/register') &&
    !normalizedPath.includes('/auth/refresh')
  ) {
    const refreshed = await tryRefreshSession();
    if (refreshed) {
      return request<T>(path, options, false);
    }
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    if (!res.ok) {
      throw new ApiClientError('Erreur de communication avec le serveur.', res.status);
    }
    return undefined as T;
  }

  const data = (await res.json().catch(() => null)) as (T & Partial<ApiErrorPayload>) | null;

  if (!res.ok) {
    const message = extractErrorMessage(data, res.status);
    throw new ApiClientError(message, res.status, data?.errors);
  }

  return data as T;
}

export const apiClient = {
  get: <T>(path: string) => request<T>(path, { method: 'GET' }),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: 'POST',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
  patch: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: 'PATCH',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
  put: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: 'PUT',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
  delete: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: 'DELETE',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
  upload: <T>(path: string, formData: FormData) =>
    request<T>(path, {
      method: 'POST',
      body: formData,
    }),
};
