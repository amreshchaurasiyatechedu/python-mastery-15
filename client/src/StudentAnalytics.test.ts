import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { Session } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import StudentAnalytics, { getCalendarCells, parseAnalytics } from "./StudentAnalytics";

describe("student analytics data", () => {
  it("normalizes missing or non-array API collections to empty arrays", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const data = parseAnalytics({
      dailyActivity: { goal_date: "2026-02-01" },
      dayProgress: null,
      quizScores: undefined,
    });
    expect(data.dailyActivity).toEqual([]);
    expect(data.dayProgress).toEqual([]);
    expect(data.quizScores).toEqual([]);
    expect(data.studySessions).toEqual([]);
    expect(data.activityBreakdown).toEqual([]);
    expect(data.summary.totalDays).toBe(29);
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it("keeps only valid records from analytics arrays", () => {
    const data = parseAnalytics({
      completedLearningDays: 1,
      overallCompletionPercent: 3,
      summary: { completedDays: 1, totalDays: 29, activitiesDone: 3, totalXp: 45 },
      dailyActivity: [
        { goal_date: "2026-02-01", active_seconds: 90, coding_problems_solved: 1, activity_count: 2 },
        { goal_date: "bad", active_seconds: "90", coding_problems_solved: 1, activity_count: 2 },
      ],
      dayProgress: [{ dayNumber: 1, completionPercent: 100 }, { dayNumber: "2", completionPercent: 0 }],
      studyMinutesByDate: [{ date: "2026-02-01", minutes: 32 }, null],
      quizScores: [{ scorePercent: 70, submittedAt: "2026-02-01T10:00:00Z", dayNumber: 1, title: "Intro" }, null],
    });
    expect(data.dailyActivity).toHaveLength(1);
    expect(data.dayProgress).toEqual([{
      dayNumber: 1,
      completionPercent: 100,
      title: "Day 1",
      status: "not_started",
      studyMinutes: 0,
      quizScore: null,
      completedAt: null,
    }]);
    expect(data.studyMinutesByDate).toEqual([{ date: "2026-02-01", minutes: 32 }]);
    expect(data.quizScores).toHaveLength(1);
    expect(data.summary.activitiesDone).toBe(3);
  });

  it("renders a loading state when progress data has not arrived yet", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const markup = renderToStaticMarkup(createElement(StudentAnalytics, {
      session: {} as Session,
      onBack: () => undefined,
      onOpenCompleteCourse: () => undefined,
    }));
    expect(markup).toContain("My Progress");
    expect(markup).toContain("Loading progress charts");
    error.mockRestore();
  });
});

describe("student calendar grid", () => {
  it("returns a stable six-week grid with the month days marked", () => {
    const cells = getCalendarCells(2024, 1);
    expect(cells).toHaveLength(42);
    expect(cells[0].date).toBe("2024-01-28");
    expect(cells.filter((cell) => cell.inMonth)).toHaveLength(29);
    expect(cells.filter((cell) => cell.inMonth).map((cell) => cell.day)).toEqual(
      Array.from({ length: 29 }, (_, index) => index + 1),
    );
    expect(new Set(cells.map((cell) => cell.date)).size).toBe(42);
  });
});
