import assert from "node:assert/strict";
import test from "node:test";
import { examQuestionSchema, isAdminRole, questionSchema, quizSchema, testCaseSchema } from "./adminValidation.js";

test("admin access accepts only the database-backed admin role", () => {
  assert.equal(isAdminRole("admin"), true);
  assert.equal(isAdminRole("student"), false);
  assert.equal(isAdminRole("ADMIN"), false);
  assert.equal(isAdminRole(undefined), false);
});

test("admin MCQ edits require four options and a matching answer", () => {
  const valid = {
    quiz_id: "5b45a6f6-6b9f-4865-b735-02586a3ca73e",
    position: 1,
    prompt: "Which value is an integer?",
    options: ["3", "3.2", "'3'", "True"],
    correct_answer: "3",
    points: 1,
    difficulty: "easy",
    explanation: "3 is an integer.",
    published: false,
  };
  assert.equal(questionSchema.safeParse(valid).success, true);
  assert.equal(questionSchema.safeParse({ ...valid, options: ["A", "B", "C"] }).success, false);
  assert.equal(questionSchema.safeParse({ ...valid, correct_answer: "not-an-option" }).success, false);
  assert.equal(quizSchema.safeParse({
    day_number: 1, quiz_type: "quiz", title: "Quiz", pass_percent: 70, position: 1, published: false,
  }).success, true);
  assert.equal(quizSchema.safeParse({
    day_number: 1, quiz_type: "quiz", title: "Quiz", pass_percent: 50, position: 1, published: false,
  }).success, false);
});

test("admin exam question and test-case ownership are validated", () => {
  assert.equal(examQuestionSchema.safeParse({
    category: "coding", prompt: "Write a solution", options: null, correct_answer: null, published: false,
  }).success, true);
  assert.equal(examQuestionSchema.safeParse({
    category: "mcq", prompt: "Pick one", options: null, correct_answer: null, published: false,
  }).success, false);
  assert.equal(testCaseSchema.safeParse({
    coding_problem_id: "5b45a6f6-6b9f-4865-b735-02586a3ca73e",
    exam_question_id: null,
    stdin: "",
    expected_stdout: "ok",
    position: 1,
  }).success, true);
  assert.equal(testCaseSchema.safeParse({
    coding_problem_id: null,
    exam_question_id: null,
    stdin: "",
    expected_stdout: "ok",
    position: 1,
  }).success, false);
});
