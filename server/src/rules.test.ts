import assert from "node:assert/strict";
import test from "node:test";
import { EXAM_DAY, LEARNING_DAYS } from "@python-mastery/contracts";
import { examComposition, isDayUnlockedFromProgress, scorePasses } from "./rules.js";

test("a new learner starts with only Day 1 unlocked", () => {
  const progress = new Map<number, number>();
  for (let dayNumber = 1; dayNumber <= LEARNING_DAYS; dayNumber += 1) {
    assert.equal(isDayUnlockedFromProgress(dayNumber, progress), dayNumber === 1);
  }
});

test("Day 2 stays locked until Day 1 reaches exactly 100% completion", () => {
  for (const completionPercent of [0, 1, 25, 99]) {
    assert.equal(isDayUnlockedFromProgress(2, new Map([[1, completionPercent]])), false);
  }
  assert.equal(isDayUnlockedFromProgress(2, new Map([[1, 100]])), true);
});

test("learning days unlock one at a time through Day 29", () => {
  const progress = new Map<number, number>();
  for (let dayNumber = 1; dayNumber < LEARNING_DAYS; dayNumber += 1) {
    const nextDay = dayNumber + 1;
    assert.equal(isDayUnlockedFromProgress(dayNumber, progress), true);
    assert.equal(isDayUnlockedFromProgress(nextDay, progress), false);
    progress.set(dayNumber, 99);
    assert.equal(isDayUnlockedFromProgress(nextDay, progress), false);
    progress.set(dayNumber, 100);
    assert.equal(isDayUnlockedFromProgress(nextDay, progress), true);
  }
  assert.equal(isDayUnlockedFromProgress(LEARNING_DAYS, progress), true);
});

test("the final exam stays locked until all learning days are complete", () => {
  const completed = new Map(Array.from({ length: LEARNING_DAYS }, (_, index) => [index + 1, 100]));
  assert.equal(EXAM_DAY, LEARNING_DAYS + 1);
  assert.equal(isDayUnlockedFromProgress(EXAM_DAY, completed), true);
  completed.set(9, 99);
  assert.equal(isDayUnlockedFromProgress(EXAM_DAY, completed), false);
});

test("exam question counts and points match the 100-point specification", () => {
  assert.deepEqual(
    examComposition.map(({ category, count }) => [category, count]),
    [["mcq", 20], ["variables", 10], ["collections", 10], ["logic", 5], ["coding", 2]],
  );
  assert.equal(examComposition.reduce((sum, item) => sum + item.count * item.pointsEach, 0), 100);
});

test("40 points is the exam passing threshold", () => {
  assert.equal(scorePasses(39), false);
  assert.equal(scorePasses(40), true);
});
