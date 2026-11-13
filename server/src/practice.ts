import { z } from "zod";

const practiceTestResultSchema = z.object({
  actual: z.string().max(10_000),
  expected: z.string().max(2_000),
  error: z.string().max(10_000).optional(),
}).strict();

export const practiceSubmissionBody = z.object({
  challengeKey: z.enum(["greeting", "two-number-sum", "factorial"]),
  code: z.string().min(1).max(20_000),
  testResults: z.array(practiceTestResultSchema).length(3),
  executionStatus: z.enum(["completed", "timed_out", "error"]),
}).strict();

export function summarizePracticeSubmission(
  results: z.infer<typeof practiceTestResultSchema>[],
) {
  const normalize = (value: string) => value.replace(/\r\n/g, "\n").replace(/\n+$/, "");
  const testResults = results.map((result) => ({
    ...result,
    passed: !result.error && normalize(result.actual) === normalize(result.expected),
  }));
  return {
    testResults,
    passedTests: testResults.filter((result) => result.passed).length,
    totalTests: testResults.length,
  };
}
