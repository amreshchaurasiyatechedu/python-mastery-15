import { describe, expect, it } from "vitest";
import type { RoadmapDay } from "@python-mastery/contracts";
import { findCurrentRoadmapDay, groupRoadmapWeeks } from "./roadmap";

function day(dayNumber: number, week: number, completionPercent: number, unlocked: boolean): RoadmapDay {
  return {
    dayNumber,
    week,
    title: `Day ${dayNumber}`,
    summary: "",
    unlocked,
    completionPercent,
    isCheckpoint: [11, 20, 29].includes(dayNumber),
    estimatedMinutes: 120,
  };
}

describe("roadmap grouping", () => {
  it("groups days by their published week and averages server progress", () => {
    const weeks = groupRoadmapWeeks([
      day(7, 2, 0, false),
      day(6, 1, 100, true),
      day(8, 2, 50, true),
    ]);

    expect(weeks.map(({ week, completedDays, progressPercent, days }) => ({
      week,
      completedDays,
      progressPercent,
      dayNumbers: days.map((item) => item.dayNumber),
    }))).toEqual([
      { week: 1, completedDays: 1, progressPercent: 100, dayNumbers: [6] },
      { week: 2, completedDays: 0, progressPercent: 25, dayNumbers: [7, 8] },
    ]);
  });

  it("selects only the first unlocked, incomplete day as current", () => {
    expect(findCurrentRoadmapDay([
      day(1, 1, 100, true),
      day(2, 1, 35, true),
      day(3, 1, 0, false),
    ])?.dayNumber).toBe(2);
    expect(findCurrentRoadmapDay([day(1, 1, 100, true)])).toBeNull();
  });
});
