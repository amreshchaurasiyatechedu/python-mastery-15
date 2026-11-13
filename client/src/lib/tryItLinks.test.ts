import { describe, expect, it } from "vitest";
import { createTryItUrl, decodeTryItSnippet, encodeTryItSnippet } from "./tryItLinks";

describe("Try-it share links", () => {
  it("round-trips Unicode code and stdin", () => {
    const snippet = { code: 'print("你好, Ada")', input: "Zoë\n" };
    expect(decodeTryItSnippet(encodeTryItSnippet(snippet))).toEqual(snippet);
  });

  it("rejects malformed or incomplete shared snippets", () => {
    expect(decodeTryItSnippet(null)).toBeNull();
    expect(decodeTryItSnippet("not*base64")).toBeNull();
    expect(decodeTryItSnippet(btoa('{"code":"print(1)"}'))).toBeNull();
  });

  it("places the encoded snippet in the try query parameter", () => {
    const url = new URL(createTryItUrl("https://example.test/learn?tab=concepts", {
      code: "print(2)",
      input: "",
    }));
    expect(url.searchParams.get("tab")).toBe("concepts");
    expect(decodeTryItSnippet(url.searchParams.get("try"))).toEqual({ code: "print(2)", input: "" });
  });

  it("reports snippets that are too large for a practical share URL", () => {
    expect(() => createTryItUrl("https://example.test/try", {
      code: "x".repeat(20_000),
      input: "",
    })).toThrow("This snippet is too large to share as a link.");
  });
});
