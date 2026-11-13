import { describe, expect, it } from "vitest";
import { getAuthErrorMessage } from "./authErrors";

describe("authentication error messages", () => {
  it("distinguishes a network failure from invalid credentials", () => {
    expect(getAuthErrorMessage(new TypeError("Failed to fetch"), "login"))
      .toMatch(/^Cannot reach Supabase Auth/);
    expect(getAuthErrorMessage(new Error("Invalid login credentials"), "login"))
      .toMatch(/^Wrong email or password/);
  });

  it("gives a useful signup message for an existing account", () => {
    expect(getAuthErrorMessage(new Error("User already registered"), "signup"))
      .toMatch(/already exists/);
  });
});
