import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { CourseDayDetail } from "@python-mastery/contracts";
import { DashboardTodayPlan } from "./App";

describe("Dashboard plan card", () => {
  it("renders with missing and partial API data", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const noDay = renderToStaticMarkup(createElement(DashboardTodayPlan, {
      day: null,
      assessments: undefined,
      loading: false,
      error: "",
      onRetry: () => undefined,
      hasCompletedCourse: false,
    }));
    expect(noDay).toContain("No active learning day");

    const partialDay = {
      dayNumber: 1,
      title: "First steps",
      goal: "Write a first Python program.",
      isCheckpoint: false,
      plan: {
        warmupMinutes: 0,
        theoryMinutes: 25,
        examplesMinutes: 20,
        codingMinutes: 30,
        quizMinutes: 15,
        dayTestMinutes: 10,
        assignmentMinutes: 10,
        estimatedMinutes: 110,
      },
    } as unknown as CourseDayDetail;
    const partial = renderToStaticMarkup(createElement(DashboardTodayPlan, {
      day: partialDay,
      assessments: { assessments: null },
      loading: false,
      error: "",
      onRetry: () => undefined,
      hasCompletedCourse: false,
    }));
    expect(partial).toContain("Server-confirmed checklist");
    expect(partial).toContain("About 2 hours");
    consoleError.mockRestore();
  });
});
