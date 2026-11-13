export interface SharedTryItSnippet {
  code: string;
  input: string;
}

export function encodeTryItSnippet(snippet: SharedTryItSnippet): string {
  const bytes = new TextEncoder().encode(JSON.stringify(snippet));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function decodeTryItSnippet(value: string | null): SharedTryItSnippet | null {
  if (!value || value.length > 100_000 || !/^[A-Za-z0-9_-]+$/.test(value)) return null;
  try {
    const base64 = value.replace(/-/g, "+").replace(/_/g, "/")
      .padEnd(Math.ceil(value.length / 4) * 4, "=");
    const binary = atob(base64);
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    const decoded: unknown = JSON.parse(new TextDecoder().decode(bytes));
    if (!decoded || typeof decoded !== "object") return null;
    const candidate = decoded as Record<string, unknown>;
    if (typeof candidate.code !== "string" || typeof candidate.input !== "string") return null;
    return { code: candidate.code, input: candidate.input };
  } catch {
    return null;
  }
}

export function createTryItUrl(currentUrl: string, snippet: SharedTryItSnippet): string {
  const url = new URL(currentUrl);
  url.searchParams.set("try", encodeTryItSnippet(snippet));
  if (url.toString().length > 16_000) {
    throw new Error("This snippet is too large to share as a link.");
  }
  return url.toString();
}
