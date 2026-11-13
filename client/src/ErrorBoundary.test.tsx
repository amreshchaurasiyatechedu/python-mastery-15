import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import ErrorBoundary from "./ErrorBoundary";

describe("ErrorBoundary", () => {
  it("shows a retry fallback for a failed card and logs its component stack", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const boundary = new ErrorBoundary({
      children: createElement("div", null, "content"),
      componentName: "dashboard test card",
      scope: "card",
    });
    boundary.state = { error: new Error("render failed") };
    boundary.componentDidCatch(new Error("render failed"), { componentStack: "\n at BrokenCard" });

    const markup = renderToStaticMarkup(boundary.render()).replace(/&#x27;/g, "'");
    expect(markup).toContain("Couldn't load this card.");
    expect(markup).toContain("Retry");
    expect(log).toHaveBeenCalledWith(
      "Render failed in dashboard test card.",
      expect.any(Error),
      "\n at BrokenCard",
    );
    log.mockRestore();
  });

  it("shows a page-level fallback", () => {
    const boundary = new ErrorBoundary({
      children: null,
      componentName: "dashboard screen",
    });
    boundary.state = { error: new Error("render failed") };
    expect(renderToStaticMarkup(boundary.render())).toContain("Something went wrong");
  });
});
