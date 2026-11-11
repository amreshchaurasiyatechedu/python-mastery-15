import type { Session } from "@supabase/supabase-js";
import type { ApiError } from "@python-mastery/contracts";

export const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:3001";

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

  const response = await fetch(`${apiUrl}/api${path}`, { ...options, headers });
  const payload = await response.json() as T | ApiError;
  if (!response.ok) {
    const message = typeof payload === "object" && payload !== null && "error" in payload
      && typeof payload.error === "string"
      ? payload.error
      : "The request could not be completed.";
    throw new Error(message);
  }
  return payload as T;
}

export async function apiBlob(session: Session, path: string) {
  const response = await fetch(`${apiUrl}/api${path}`, {
    headers: { Authorization: `Bearer ${session.access_token}` },
  });
  if (!response.ok) {
    const payload = await response.json() as ApiError;
    throw new Error(typeof payload.error === "string" ? payload.error : "The download could not be completed.");
  }
  return response.blob();
}

export async function publicApi<T>(path: string): Promise<T> {
  const response = await fetch(`${apiUrl}/api${path}`);
  const payload = await response.json() as T | ApiError;
  if (!response.ok) {
    const message = typeof payload === "object" && payload !== null && "error" in payload
      && typeof payload.error === "string"
      ? payload.error
      : "The request could not be completed.";
    throw new Error(message);
  }
  return payload as T;
}
