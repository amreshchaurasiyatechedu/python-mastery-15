import assert from "node:assert/strict";
import test from "node:test";
import { getAssessmentPassMark, gradeAssessment } from "./assessment.js";

const questions = Array.from({ length: 10 }, (_, index) => ({
  id: `question-${index + 1}`,
  correct_answer: `answer-${index + 1}`,
  points: 1,
  explanation: `Explanation ${index + 1}`,
}));

test("regular quizzes always use the server-enforced 70 percent pass mark", () => {
  assert.equal(getAssessmentPassMark("quiz", 50), 70);
  assert.equal(getAssessmentPassMark("quiz", 90), 70);
  assert.equal(getAssessmentPassMark("day_test", 60), 60);
});

test("the server grades all answers and passes a quiz at 70 percent", () => {
  const answers = Object.fromEntries(questions.slice(0, 7).map((question) => [question.id, question.correct_answer]));
  for (const question of questions.slice(7)) answers[question.id] = "incorrect";
  assert.deepEqual(gradeAssessment(questions, answers, getAssessmentPassMark("quiz", 0)), {
    scorePercent: 70,
    passed: true,
  });
  answers[questions[6].id] = "incorrect";
  assert.deepEqual(gradeAssessment(questions, answers, 70), {
    scorePercent: 60,
    passed: false,
  });
});
