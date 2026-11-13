import { describe, expect, it } from "vitest";
import {
  getCurrentLearningStage,
  getDayEncouragement,
  getLearningPathStages,
  getQuizFlowStep,
  getQuizResultSummary,
} from "./learningFlow";

describe("server-confirmed learning and quiz flow", () => {
  it("highlights the earliest unfinished learning stage and marks completed stages", () => {
    const stages = getLearningPathStages(
      { sections: [{ read: true }, { read: true }], exercises: [{ passed: true }, { passed: false }] },
      [{ type: "quiz", passed: false }, { type: "day_test", passed: false }],
    );

    expect(stages.map(({ label, complete }) => [label, complete])).toEqual([
      ["Theory", true],
      ["Practice", false],
      ["Quiz", false],
      ["Day test", false],
    ]);
    expect(getCurrentLearningStage(stages)).toBe("practice");
  });

  it("uses only the server completion percentage and remaining activity count for encouragement", () => {
    expect(getDayEncouragement(1, 14, 3)).toBe("Day 1 is 14% done — 3 small steps to go.");
    expect(getDayEncouragement(1, 100, 0)).toContain("complete");
  });

  it("shows one question, gates continuation on server feedback, and preserves question progress", () => {
    const questions = [{ id: "one" }, { id: "two" }];
    const waiting = getQuizFlowStep(questions, 0, {});
    expect(waiting.currentQuestion?.id).toBe("one");
    expect(waiting.canContinue).toBe(false);
    expect(waiting.nextIndex).toBe(0);

    const checked = getQuizFlowStep(questions, 0, {
      one: { questionId: "one", correct: true, correctAnswer: "A", explanation: "Correct." },
    });
    expect(checked.canContinue).toBe(true);
    expect(checked.nextIndex).toBe(1);
    expect(checked.answeredCount).toBe(1);
  });

  it("displays the result values and missed items returned by the server", () => {
    expect(getQuizResultSummary({
      scorePercent: 90,
      passed: false,
      passPercent: 95,
      xpEarned: 0,
      review: [{ questionId: "one", correct: false }, { questionId: "two", correct: true }],
    })).toEqual({
      scorePercent: 90,
      passed: false,
      passPercent: 95,
      xpEarned: 0,
      missedQuestionIds: ["one"],
    });
  });
});
