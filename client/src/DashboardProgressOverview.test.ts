import { describe, expect, it } from "vitest";
import { parseAnalytics } from "./StudentAnalytics";
import { buildActivityChartData, getProgressWindow } from "./DashboardProgressOverview";

describe("dashboard progress chart data", () => {
  it("uses the selected range ending on the student's local date", () => {
    expect(getProgressWindow("2026-02-04", 7)).toEqual({
      from: "2026-01-29",
      to: "2026-02-04",
    });
  });

  it("plots server-recorded study minutes and leaves unrecorded dates at zero", () => {
    const analytics = parseAnalytics({
      studyMinutesByDate: [
        { date: "2026-01-30", minutes: 25 },
        { date: "2026-02-04", minutes: 48 },
      ],
    });
    const chart = buildActivityChartData(analytics, "2026-02-04", 7);

    expect(chart).toHaveLength(7);
    expect(chart.find((day) => day.date === "2026-01-30")?.minutes).toBe(25);
    expect(chart.find((day) => day.date === "2026-02-04")?.minutes).toBe(48);
    expect(chart.find((day) => day.date === "2026-02-03")?.minutes).toBe(0);
  });
});
