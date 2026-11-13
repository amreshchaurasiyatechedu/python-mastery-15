import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { Session } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import CompleteCourseWorkspace, { parseCompleteCourseModules } from "./CompleteCourseWorkspace";

describe("Complete Course track", () => {
  it("normalizes module progress without treating unavailable modules as complete", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const modules = parseCompleteCourseModules({
      modules: [
        {
          id: "module-7",
          slug: "modules-and-packages",
          title: "M7 · Modules and Packages",
          summary: "Reusable code",
          available: true,
          completedTopics: 2,
          totalTopics: 6,
          progressPercent: 33,
          topics: [{ id: "topic-1", slug: "imports", title: "Imports", summary: "Use imports", position: 1, completed: true }],
        },
        { id: "module-8", slug: "file-handling", title: "M8 · File Handling", summary: "Files", available: false, topics: { bad: true } },
      ],
    });

    expect(modules).toHaveLength(2);
    expect(modules[0].completedTopics).toBe(2);
    expect(modules[0].progressPercent).toBe(33);
    expect(modules[1].available).toBe(false);
    expect(modules[1].topics).toEqual([]);
    expect(parseCompleteCourseModules({ modules: null })).toEqual([]);
    consoleError.mockRestore();
  });

  it("shows a clear loading state instead of an empty page", () => {
    const markup = renderToStaticMarkup(createElement(CompleteCourseWorkspace, {
      session: {} as Session,
      onBack: () => undefined,
      onOpenConcept: () => undefined,
      onTryExample: () => undefined,
      onRememberTopic: () => undefined,
    }));
    expect(markup).toContain("Loading Complete Course modules");
  });
});
