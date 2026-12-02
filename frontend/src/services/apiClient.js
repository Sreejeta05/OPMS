import { supabase } from './supabaseClient';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.trim() || '/api';

export class ApiError extends Error {
  constructor(message, status = 500) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function getAccessToken({ forceRefresh = false } = {}) {
  if (!supabase) {
    throw new ApiError(
      'Supabase is not configured. Check frontend/.env and restart the frontend.',
      503
    );
  }

  if (forceRefresh) {
    const { data: refreshed, error: refreshError } = await supabase.auth.refreshSession();
    if (refreshError || !refreshed.session?.access_token) {
      return null;
    }
    return refreshed.session.access_token;
  }

  const { data, error } = await supabase.auth.getSession();
  if (error) throw new ApiError(error.message, 401);

  let session = data.session;
  if (!session) return null;

  // Refresh a token that is expired or about to expire, rather than sending
  // a stale JWT to the Express API.
  const expiresAt = session.expires_at || 0;
  if (expiresAt && expiresAt <= Math.floor(Date.now() / 1000) + 60) {
    const { data: refreshed, error: refreshError } = await supabase.auth.refreshSession();
    if (refreshError || !refreshed.session) {
      await supabase.auth.signOut().catch(() => {});
      throw new ApiError('Your session expired. Please sign in again.', 401);
    }
    session = refreshed.session;
  }

  return session?.access_token || null;
}

export async function apiRequest(path, { method = 'GET', body, params } = {}) {
  let token = await getAccessToken();

  let url = `${API_BASE_URL}${path}`;
  if (params) {
    const searchParams = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '') {
        searchParams.set(k, String(v));
      }
    }
    const qs = searchParams.toString();
    if (qs) url += `?${qs}`;
  }

  const makeFetch = (authToken) => {
    const headers = {
      'Content-Type': 'application/json',
    };
    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    }
    return fetch(url, {
      method,
      headers,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  };

  let response = await makeFetch(token);

  // If the backend rejected the token as expired/invalid, try one silent refresh
  if (response.status === 401 && token) {
    const freshToken = await getAccessToken({ forceRefresh: true });
    if (freshToken) {
      token = freshToken;
      response = await makeFetch(token);
    }
    if (response.status === 401 && supabase) {
      await supabase.auth.signOut().catch(() => {});
    }
  }

  const payload = await response.json().catch(() => ({
    success: false,
    error: `Unexpected server response (${response.status})`,
  }));

  if (!response.ok) {
    throw new ApiError(payload.error || 'Request failed', response.status);
  }

  return payload;
}

export const api = {
  get: (path, params) => apiRequest(path, { method: 'GET', params }),
  post: (path, body) => apiRequest(path, { method: 'POST', body }),
  put: (path, body) => apiRequest(path, { method: 'PUT', body }),
  patch: (path, body) => apiRequest(path, { method: 'PATCH', body }),
  delete: (path) => apiRequest(path, { method: 'DELETE' }),
};
