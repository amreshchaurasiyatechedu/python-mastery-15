import assert from "node:assert/strict";
import test from "node:test";
import { practiceSubmissionBody, summarizePracticeSubmission } from "./practice.js";

test("practice submissions validate challenge keys, bounded source, and three visible results", () => {
  const valid = {
    challengeKey: "greeting",
    code: "print('Hello')",
    executionStatus: "completed",
    testResults: [
      { actual: "Hello", expected: "Hello" },
      { actual: "Hello", expected: "Hello" },
      { actual: "Hello", expected: "Hello" },
    ],
  };
  assert.equal(practiceSubmissionBody.safeParse(valid).success, true);
  assert.equal(practiceSubmissionBody.safeParse({ ...valid, completionPercent: 100 }).success, false);
  assert.equal(practiceSubmissionBody.safeParse({ ...valid, challengeKey: "unknown" }).success, false);
  assert.equal(practiceSubmissionBody.safeParse({ ...valid, testResults: valid.testResults.slice(0, 2) }).success, false);
  assert.equal(practiceSubmissionBody.safeParse({ ...valid, code: "x".repeat(20_001) }).success, false);
});

test("practice outcomes are recomputed from normalized visible output and errors", () => {
  const summary = summarizePracticeSubmission([
    { actual: "5\r\n", expected: "5" },
    { actual: "5 ", expected: "5" },
    { actual: "5", expected: "6" },
    { actual: "5", expected: "5", error: "NameError" },
  ]);
  assert.equal(summary.passedTests, 1);
  assert.equal(summary.totalTests, 4);
  assert.deepEqual(summary.testResults.map(({ passed }) => passed), [true, false, false, false]);
});
