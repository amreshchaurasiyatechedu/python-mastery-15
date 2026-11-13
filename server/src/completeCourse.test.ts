import assert from "node:assert/strict";
import test from "node:test";
import { scoreCompleteCourseQuiz } from "./completeCourse.js";
import { isDayUnlockedFromProgress } from "./rules.js";

const questions = [
  { id: "00000000-0000-4000-8000-000000000001", correct_index: 0, explanation: "A" },
  { id: "00000000-0000-4000-8000-000000000002", correct_index: 1, explanation: "B" },
  { id: "00000000-0000-4000-8000-000000000003", correct_index: 2, explanation: "C" },
  { id: "00000000-0000-4000-8000-000000000004", correct_index: 3, explanation: "D" },
];

test("complete-course topic quizzes are graded on the server at the 70 percent threshold", () => {
  const result = scoreCompleteCourseQuiz({
    answers: questions.map((question) => ({
      questionId: question.id,
      answerIndex: question.correct_index,
    })),
  }, questions);
  assert.equal(result.score, 100);
  assert.equal(result.passed, true);

  const partial = scoreCompleteCourseQuiz({
    answers: questions.map((question, index) => ({
      questionId: question.id,
      answerIndex: index === 3 ? 0 : question.correct_index,
    })),
  }, questions);
  assert.equal(partial.score, 75);
  assert.equal(partial.passed, true);

  const belowThreshold = scoreCompleteCourseQuiz({
    answers: questions.map((question, index) => ({
      questionId: question.id,
      answerIndex: index < 2 ? question.correct_index : (question.correct_index + 1) % 4,
    })),
  }, questions);
  assert.equal(belowThreshold.score, 50);
  assert.equal(belowThreshold.passed, false);
});

test("incomplete, duplicate, and foreign quiz answers cannot create course progress", () => {
  assert.throws(() => scoreCompleteCourseQuiz({ answers: [] }, questions), /one answer for every question/);
  assert.throws(() => scoreCompleteCourseQuiz({
    answers: questions.slice(0, 3).map((question) => ({
      questionId: question.id,
      answerIndex: question.correct_index,
    })),
  }, questions), /one answer for every question/);
  assert.throws(() => scoreCompleteCourseQuiz({
    answers: [
      { questionId: questions[0].id, answerIndex: 0 },
      { questionId: questions[0].id, answerIndex: 0 },
      ...questions.slice(2).map((question) => ({
        questionId: question.id,
        answerIndex: question.correct_index,
      })),
    ],
  }, questions), /only once/);
  assert.throws(() => scoreCompleteCourseQuiz({
    answers: questions.map((question, index) => ({
      questionId: index === 0 ? "00000000-0000-4000-8000-000000000009" : question.id,
      answerIndex: question.correct_index,
    })),
  }, questions), /one answer for every question/);
});

test("course topic scoring is independent of the 30-day unlock state", () => {
  const dayProgress = new Map([[1, 50]]);
  assert.equal(isDayUnlockedFromProgress(2, dayProgress), false);
  assert.equal(isDayUnlockedFromProgress(30, dayProgress), false);
  const passedTopic = scoreCompleteCourseQuiz({
    answers: questions.map((question) => ({ questionId: question.id, answerIndex: question.correct_index })),
  }, questions);
  assert.equal(passedTopic.passed, true);
  assert.equal(isDayUnlockedFromProgress(2, dayProgress), false);
  assert.equal(isDayUnlockedFromProgress(30, dayProgress), false);
});
