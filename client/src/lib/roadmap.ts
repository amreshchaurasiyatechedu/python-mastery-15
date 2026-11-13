import type { RoadmapDay } from "@python-mastery/contracts";

export interface RoadmapWeek {
  week: number;
  days: RoadmapDay[];
  completedDays: number;
  progressPercent: number;
}

export function groupRoadmapWeeks(days: RoadmapDay[]): RoadmapWeek[] {
  const grouped = new Map<number, RoadmapDay[]>();
  for (const day of days) {
    const weekDays = grouped.get(day.week) ?? [];
    weekDays.push(day);
    grouped.set(day.week, weekDays);
  }

  return [...grouped.entries()]
    .sort(([left], [right]) => left - right)
    .map(([week, weekDays]) => ({
      week,
      days: weekDays.sort((left, right) => left.dayNumber - right.dayNumber),
      completedDays: weekDays.filter((day) => day.completionPercent === 100).length,
      progressPercent: weekDays.length
        ? Math.round(weekDays.reduce((total, day) => total + day.completionPercent, 0) / weekDays.length)
        : 0,
    }));
}

export function findCurrentRoadmapDay(days: RoadmapDay[]): RoadmapDay | null {
  return days.find((day) => day.unlocked && day.completionPercent < 100) ?? null;
}
