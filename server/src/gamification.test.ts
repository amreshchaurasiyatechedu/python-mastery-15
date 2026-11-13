import assert from "node:assert/strict";
import test from "node:test";
import {
  canUseStreakFreeze,
  getLevel,
  getNextStreak,
  getUtcWeekStart,
  hintRequestSchema,
  leaderboardSettingsSchema,
  streakFreezeRequestSchema,
} from "./gamification.js";

test("XP levels are derived from fixed server thresholds", () => {
  assert.equal(getLevel(0).name, "Beginner");
  assert.equal(getLevel(100).name, "Learner");
  assert.equal(getLevel(300).name, "Coder");
  assert.equal(getLevel(650).name, "Problem Solver");
  assert.equal(getLevel(1000).name, "Python Pro");
  assert.equal(getLevel(1000).xpToNextLevel, 0);
});

test("streaks continue only on consecutive days or a server-recorded freeze", () => {
  assert.equal(getNextStreak(4, "2026-11-10", "2026-11-11", null), 5);
  assert.equal(getNextStreak(4, "2026-11-10", "2026-11-12", "2026-11-11"), 5);
  assert.equal(getNextStreak(4, "2026-11-10", "2026-11-12", null), 1);
  assert.equal(getNextStreak(4, "2026-11-11", "2026-11-11", null), 4);
});

test("streak freeze is limited to once per UTC week and used before a streak expires", () => {
  assert.equal(getUtcWeekStart("2026-11-12"), "2026-11-09");
  assert.equal(canUseStreakFreeze("2026-11-11", null, "2026-11-12"), true);
  assert.equal(canUseStreakFreeze("2026-11-11", "2026-11-09", "2026-11-12"), false);
  assert.equal(canUseStreakFreeze("2026-11-10", null, "2026-11-12"), false);
});

test("client settings cannot submit XP, streak, or badge reward values", () => {
  assert.equal(leaderboardSettingsSchema.safeParse({ optOut: true }).success, true);
  assert.equal(leaderboardSettingsSchema.safeParse({ optOut: true, xp: 9999 }).success, false);
  assert.equal(leaderboardSettingsSchema.safeParse({ optOut: false, streak: 999 }).success, false);
  assert.equal(hintRequestSchema.safeParse({ level: 1, xp: -500 }).success, false);
  assert.equal(streakFreezeRequestSchema.safeParse({ badge: "exam_passed" }).success, false);
});
