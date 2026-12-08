import type { AuthedUser, Note, WorldSize } from '../types';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly code = 'UNKNOWN',
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    credentials: 'include',
    ...init,
    headers: {
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init.headers ?? {}),
    },
  });

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const error = (payload as { error?: { code?: string; message?: string } } | null)?.error;
    throw new ApiError(error?.message ?? `请求失败（${response.status}）`, error?.code ?? 'HTTP_ERROR');
  }
  return payload as T;
}

export interface StateResponse {
  notes: Note[];
  me: AuthedUser | null;
  world: WorldSize;
}

export const api = {
  me: () => request<{ user: AuthedUser | null }>('/api/auth/me'),
  state: () => request<StateResponse>('/api/state'),
  login: (email: string, password: string) =>
    request<{ user: AuthedUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  register: (email: string, password: string) =>
    request<{ user: AuthedUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  logout: () => request<{ ok: true }>('/api/auth/logout', { method: 'POST' }),
};
