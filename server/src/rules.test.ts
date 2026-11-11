import assert from "node:assert/strict";
import test from "node:test";
import { examComposition, isDayUnlockedFromProgress, scorePasses } from "./rules.js";

test("Day 2 stays locked until Day 1 reaches exactly 100% completion", () => {
  assert.equal(isDayUnlockedFromProgress(1, new Map()), true);
  for (const completionPercent of [0, 1, 25, 99]) {
    assert.equal(isDayUnlockedFromProgress(2, new Map([[1, completionPercent]])), false);
  }
  assert.equal(isDayUnlockedFromProgress(2, new Map([[1, 100]])), true);
});

test("later days depend on exact completion of the previous day", () => {
  assert.equal(isDayUnlockedFromProgress(3, new Map([[2, 100]])), true);
  assert.equal(isDayUnlockedFromProgress(16, new Map()), false);
});

test("the final exam stays locked until all 14 course days are complete", () => {
  const completed = new Map(Array.from({ length: 14 }, (_, index) => [index + 1, 100]));
  assert.equal(isDayUnlockedFromProgress(15, completed), true);
  completed.set(9, 99);
  assert.equal(isDayUnlockedFromProgress(15, completed), false);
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
