import type { Session } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, apiBlob, apiUrl, checkApiHealth, publicApi } from "./api";

const session = { access_token: "test-access-token" } as Session;

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("API client", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends the bearer token and JSON body to the API", async () => {
    vi.mocked(fetch).mockResolvedValue(jsonResponse({ saved: true }));

    await expect(api(session, "/progress/section", {
      method: "POST",
      body: JSON.stringify({ sectionId: "section-id" }),
    })).resolves.toEqual({ saved: true });

    const [url, options] = vi.mocked(fetch).mock.calls[0];
    expect(url).toBe(`${apiUrl}/api/progress/section`);
    expect(new Headers(options?.headers).get("Authorization")).toBe("Bearer test-access-token");
    expect(new Headers(options?.headers).get("Content-Type")).toBe("application/json");
  });

  it("surfaces API error messages", async () => {
    vi.mocked(fetch).mockResolvedValue(jsonResponse({ error: "Day is locked." }, 403));

    await expect(api(session, "/day/2")).rejects.toThrow("Day is locked.");
  });

  it("uses actionable messages for expired sessions, server errors, and unreachable API", async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(jsonResponse({ error: "Unauthorized" }, 401))
      .mockResolvedValueOnce(jsonResponse({ error: "Internal error" }, 503))
      .mockRejectedValueOnce(new TypeError("Failed to fetch"));

    await expect(api(session, "/dashboard")).rejects.toThrow("Session expired, please log in again.");
    await expect(api(session, "/dashboard")).rejects.toThrow("temporary problem (HTTP 503)");
    await expect(api(session, "/dashboard")).rejects.toThrow("Cannot reach the API server");
  });

  it("checks the unprefixed health endpoint", async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 204 }));

    await expect(checkApiHealth()).resolves.toBe(true);
    expect(vi.mocked(fetch).mock.calls[0][0]).toBe(`${apiUrl}/health`);
  });

  it("downloads a protected response as a blob", async () => {
    vi.mocked(fetch).mockResolvedValue(new Response("certificate", {
      headers: { "Content-Type": "application/pdf" },
    }));

    const result = await apiBlob(session, "/certificates/example/pdf");

    expect(await result.text()).toBe("certificate");
    expect(new Headers(vi.mocked(fetch).mock.calls[0][1]?.headers).get("Authorization"))
      .toBe("Bearer test-access-token");
  });

  it("makes public requests without an authorization header", async () => {
    vi.mocked(fetch).mockResolvedValue(jsonResponse({ verified: false }));

    await expect(publicApi("/verify/0123456789ABCDEF01234567"))
      .resolves.toEqual({ verified: false });

    expect(vi.mocked(fetch).mock.calls[0][0])
      .toBe(`${apiUrl}/api/verify/0123456789ABCDEF01234567`);
    expect(vi.mocked(fetch).mock.calls[0][1]?.headers).toBeUndefined();
  });
});
