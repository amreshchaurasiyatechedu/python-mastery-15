import assert from "node:assert/strict";
import test from "node:test";
import { buildExamResultDetails } from "./examGrading.js";
import { examComposition } from "./rules.js";

test("exam grading produces category marks, answer review, coding test counts, and weak areas", () => {
  const questions = [
    { id: "q1", category: "mcq", prompt: "Choose", correctAnswer: "A", answer: "A" },
    { id: "q2", category: "variables", prompt: "Evaluate", correctAnswer: "2", answer: "1" },
    { id: "code", category: "coding", prompt: "Implement", correctAnswer: null, answer: "print(1)" },
  ];
  const result = buildExamResultDetails(questions, new Map([
    ["code", { passed: false, passedTests: 1, totalTests: 3 }],
  ]));

  assert.equal(result.totalScore, 1 + 0 + 0);
  assert.equal(result.details.percentage, 1);
  assert.deepEqual(result.details.sections.map(({ category, earnedPoints, totalPoints }) => [
    category, earnedPoints, totalPoints,
  ]), [
    ["mcq", 1, 1],
    ["variables", 0, 2],
    ["collections", 0, 0],
    ["logic", 0, 0],
    ["coding", 0, 10],
  ]);
  assert.equal(result.details.review[1].correct, false);
  assert.equal(result.details.review[1].correctAnswer, "2");
  assert.deepEqual(result.details.review[2].coding, { passed: false, passedTests: 1, totalTests: 3 });
  assert.deepEqual(result.details.weakAreas.map(({ category }) => category), ["variables", "coding"]);
});

test("unanswered objective questions and coding tasks are graded incorrect", () => {
  const result = buildExamResultDetails([
    { id: "q", category: "logic", prompt: "Search", correctAnswer: "found", answer: null },
    { id: "c", category: "coding", prompt: "Code", correctAnswer: null, answer: null },
  ], new Map());

  assert.equal(result.totalScore, 0);
  assert.equal(result.details.review.every((item) => !item.correct), true);
  assert.deepEqual(result.details.review[1].coding, { passed: false, passedTests: 0, totalTests: 0 });
});

test("the full randomized exam reports section marks that add up to 100", () => {
  const questions = examComposition.flatMap(({ category, count }, groupIndex) =>
    Array.from({ length: count }, (_, index) => ({
      id: `${category}-${index}`,
      category,
      prompt: `${category} question ${index}`,
      correctAnswer: "correct",
      answer: groupIndex === 0 && index < 12 ? "incorrect" : "correct",
    })),
  );
  const codingResults = new Map(
    questions
      .filter((question) => question.category === "coding")
      .map((question) => [question.id, { passed: true, passedTests: 3, totalTests: 3 }] as const),
  );
  const result = buildExamResultDetails(questions, codingResults);

  assert.equal(questions.length, 47);
  assert.equal(result.totalScore, 88);
  assert.equal(result.details.percentage, 88);
  assert.equal(result.details.sections.reduce((sum, section) => sum + section.totalPoints, 0), 100);
  assert.deepEqual(result.details.sections.map(({ category, earnedPoints, totalPoints }) => [
    category, earnedPoints, totalPoints,
  ]), [
    ["mcq", 8, 20],
    ["variables", 20, 20],
    ["collections", 20, 20],
    ["logic", 20, 20],
    ["coding", 20, 20],
  ]);
});
