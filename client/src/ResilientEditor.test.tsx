// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { JSX } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EditorLoadBoundary } from "./ResilientEditor";

function BrokenEditor(): JSX.Element {
  throw new Error("Editor chunk failed");
}

afterEach(() => {
  cleanup();
});

describe("editor chunk failure recovery", () => {
  it("shows a local fallback and retries by reloading the page", () => {
    const reload = vi.fn();
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(
      <EditorLoadBoundary reload={reload}>
        <BrokenEditor />
      </EditorLoadBoundary>,
    );

    expect(screen.getByRole("alert").textContent).toContain("Editor failed to load.");
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(reload).toHaveBeenCalledOnce();
    consoleError.mockRestore();
  });
});
