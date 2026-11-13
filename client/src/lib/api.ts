import type { Session } from "@supabase/supabase-js";
import type { ApiError } from "@python-mastery/contracts";

export const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:3001";

async function fetchApi(url: string, options?: RequestInit) {
  try {
    return await fetch(url, options);
  } catch {
    throw new Error(`Cannot reach the API server at ${apiUrl}. Check that Express is running and VITE_API_URL is correct.`);
  }
}

async function readPayload<T>(response: Response) {
  try {
    return await response.json() as T | ApiError;
  } catch {
    if (!response.ok) return null;
    throw new Error(`The API server returned an invalid response (HTTP ${response.status}).`);
  }
}

async function responseError(response: Response, payload: unknown) {
  if (response.status === 401) {
    return new Error("Session expired, please log in again.");
  }
  if (response.status >= 500) {
    return new Error(`The server had a temporary problem (HTTP ${response.status}). Retry the action or try again shortly.`);
  }
  const message = typeof payload === "object" && payload !== null && "error" in payload
    && typeof payload.error === "string"
    ? payload.error
    : `The request failed (HTTP ${response.status}).`;
  return new Error(message);
}

export async function api<T>(
  session: Session,
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("Authorization", `Bearer ${session.access_token}`);
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetchApi(`${apiUrl}/api${path}`, { ...options, headers });
  const payload = await readPayload<T>(response);
  if (!response.ok) {
    throw await responseError(response, payload);
  }
  return payload as T;
}

export async function apiBlob(session: Session, path: string) {
  const response = await fetchApi(`${apiUrl}/api${path}`, {
    headers: { Authorization: `Bearer ${session.access_token}` },
  });
  if (!response.ok) {
    const payload = await readPayload<ApiError>(response);
    throw await responseError(response, payload);
  }
  return response.blob();
}

export async function publicApi<T>(path: string): Promise<T> {
  const response = await fetchApi(`${apiUrl}/api${path}`);
  const payload = await readPayload<T>(response);
  if (!response.ok) {
    throw await responseError(response, payload);
  }
  return payload as T;
}

export async function checkApiHealth() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3_000);
  try {
    const response = await fetchApi(`${apiUrl}/health`, {
      cache: "no-store",
      signal: controller.signal,
    });
    return response.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}
