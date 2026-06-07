import type { AuthTokens } from '@somba/contracts';
import { API_BASE } from '../lib/env';
import { ApiError } from './errors';
import { getRefreshToken, useSessionStore } from '../stores/session';
import { useLocaleStore } from '../stores/locale';

async function refreshAccessToken(): Promise<string> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) throw new ApiError('AUTH.REFRESH_INVALID', 401);

  const res = await fetch(`${API_BASE}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });
  const json = await res.json();
  if (!res.ok || json.ok === false) {
    throw new ApiError(json.error?.code ?? 'AUTH.REFRESH_INVALID', res.status);
  }
  const tokens = json.data as AuthTokens;
  useSessionStore.getState().setSession(tokens.accessToken, tokens.refreshToken, useSessionStore.getState().user!);
  return tokens.accessToken;
}

export async function apiFetch<T>(
  path: string,
  opts: { method?: string; body?: unknown; auth?: boolean } = {},
  retried = false,
): Promise<T> {
  const { method = 'GET', body, auth = true } = opts;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Accept-Language': useLocaleStore.getState().locale,
  };

  const token = useSessionStore.getState().accessToken;
  if (auth !== false && token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('INTERNAL', 0);
  }

  let json: { ok: boolean; data?: T; error?: { code: string; fields?: Record<string, string>; requestId?: string } };
  try {
    json = await res.json();
  } catch {
    throw new ApiError('INTERNAL', res.status);
  }

  if (res.status === 401 && !retried && auth !== false && getRefreshToken()) {
    try {
      await refreshAccessToken();
      return apiFetch<T>(path, opts, true);
    } catch {
      useSessionStore.getState().clear();
      throw new ApiError('AUTH.REFRESH_INVALID', 401);
    }
  }

  if (json.ok === true) return json.data as T;
  throw new ApiError(
    json.error?.code ?? 'INTERNAL',
    res.status,
    json.error?.fields,
    json.error?.requestId,
  );
}
