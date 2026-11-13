import { z } from "zod";

export const leaderboardSettingsSchema = z.object({
  optOut: z.boolean(),
}).strict();
export const hintRequestSchema = z.object({
  level: z.number().int().min(1).max(3),
}).strict();
export const streakFreezeRequestSchema = z.object({}).strict();

export const levelThresholds = [
  { name: "Beginner", minXp: 0 },
  { name: "Learner", minXp: 100 },
  { name: "Coder", minXp: 300 },
  { name: "Problem Solver", minXp: 650 },
  { name: "Python Pro", minXp: 1000 },
] as const;

export function getLevel(totalXp: number) {
  const xp = Math.max(0, Math.floor(totalXp));
  let index = 0;
  for (let candidate = 0; candidate < levelThresholds.length; candidate += 1) {
    if (xp >= levelThresholds[candidate]!.minXp) index = candidate;
  }
  const current = levelThresholds[Math.max(0, index)]!;
  const next = levelThresholds[index + 1];
  return {
    name: current.name,
    currentLevelXp: current.minXp,
    nextLevelXp: next?.minXp ?? current.minXp,
    progressPercent: next
      ? Math.min(100, Math.floor(((xp - current.minXp) * 100) / (next.minXp - current.minXp)))
      : 100,
    xpToNextLevel: next ? Math.max(0, next.minXp - xp) : 0,
  };
}

function dayOffset(date: string, offset: number) {
  return new Date(Date.parse(`${date}T00:00:00.000Z`) + offset * 86_400_000)
    .toISOString()
    .slice(0, 10);
}

export function getNextStreak(
  currentStreak: number,
  lastActivityDate: string | null,
  activityDate: string,
  freezeDate: string | null,
) {
  if (!lastActivityDate) return 1;
  if (lastActivityDate === activityDate) return currentStreak;
  if (lastActivityDate === dayOffset(activityDate, -1)) return currentStreak + 1;
  if (
    lastActivityDate === dayOffset(activityDate, -2)
    && freezeDate === dayOffset(activityDate, -1)
  ) return currentStreak + 1;
  return 1;
}

export function getUtcWeekStart(date: string) {
  const value = new Date(`${date}T00:00:00.000Z`);
  const mondayOffset = (value.getUTCDay() + 6) % 7;
  return dayOffset(date, -mondayOffset);
}

export function canUseStreakFreeze(lastActivityDate: string | null, freezeWeekStart: string | null, today: string) {
  return lastActivityDate === dayOffset(today, -1)
    && freezeWeekStart !== getUtcWeekStart(today);
}
