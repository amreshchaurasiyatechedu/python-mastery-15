import { describe, expect, it, vi } from "vitest";
import { getDayChecklistItems } from "./dashboardData";

const day = {
  sections: [{ id: "section-1", title: "Variables", read: true }],
  examples: [],
  exercises: [],
  assignment: { id: "assignment-1", title: "Build a calculator", submitted: false },
};

const assessment = {
  id: "quiz-1",
  type: "quiz",
  title: "Quick quiz",
  passPercent: 70,
  estimatedMinutes: 10,
  timerMinutes: null,
  passed: true,
  questions: [],
};

describe("getDayChecklistItems", () => {
  it("accepts an assessments array", () => {
    const items = getDayChecklistItems(day, [assessment]);
    expect(items.some((item) => item.id === "assessment-quiz-1" && item.done)).toBe(true);
    expect(items.some((item) => item.id === "section-section-1" && item.done)).toBe(true);
  });

  it("accepts the API response envelope", () => {
    const items = getDayChecklistItems(day, { assessments: [assessment] });
    expect(items.some((item) => item.id === "assessment-quiz-1" && item.done)).toBe(true);
  });

  it.each([null, undefined])("handles missing assessments (%s) without throwing", (assessments) => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(() => getDayChecklistItems(day, assessments)).not.toThrow();
    expect(getDayChecklistItems(day, assessments).some((item) => item.id === "section-section-1")).toBe(true);
    consoleError.mockRestore();
  });
});
