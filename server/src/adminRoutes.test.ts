import assert from "node:assert/strict";
import test from "node:test";
import {
  conceptSchema,
  examQuestionSchema,
  isAdminRole,
  practiceProblemSchema,
  practiceProblemUpdateSchema,
  questionSchema,
  quizSchema,
  testCaseSchema,
} from "./adminValidation.js";
import { adminSessionResponse } from "./adminSession.js";

test("admin session returns HTTP 200 with the correct role status", () => {
  for (const [role, expected] of [["student", false], ["admin", true]] as const) {
    assert.deepEqual(adminSessionResponse(role), {
      status: 200,
      body: { isAdmin: expected },
    });
  }
});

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
  }).data?.is_visible, false);
  assert.equal(testCaseSchema.safeParse({
    coding_problem_id: "5b45a6f6-6b9f-4865-b735-02586a3ca73e",
    exam_question_id: null,
    stdin: "",
    expected_stdout: "ok",
    position: 1,
    is_visible: true,
  }).data?.is_visible, true);
  assert.equal(testCaseSchema.safeParse({
    coding_problem_id: null,
    exam_question_id: null,
    stdin: "",
    expected_stdout: "ok",
    position: 1,
  }).success, false);
});

test("concept and practice content enforce track, hints, and reference-solution requirements", () => {
  const concept = {
    slug: "python-basics",
    title: "Python basics",
    difficulty: "Beginner",
    track: "core",
    day_number: 1,
    summary: "Start writing Python.",
    explanation: "Python runs statements.",
    analogy: "A script is a recipe.",
    syntax_code: "print('Hi')",
    syntax_notes: [{ part: "print", explanation: "Displays output." }],
    common_mistakes: [],
    published: false,
    position: 1,
  };
  assert.equal(conceptSchema.safeParse(concept).success, true);
  assert.equal(conceptSchema.safeParse({ ...concept, track: "beyond", day_number: 1 }).success, false);

  const problem = {
    slug: "print-a-greeting",
    concept_id: "5b45a6f6-6b9f-4865-b735-02586a3ca73e",
    track: "core",
    day_number: 1,
    title: "Print a greeting",
    statement: "Print the given greeting.",
    input_format: "One line of text.",
    output_format: "The same text.",
    constraints: "Input is non-empty.",
    difficulty: "Easy",
    starter_code: "",
    hint_ladder: ["Read input.", "Print the value.", "Use print(input())."],
    reference_solution: "print(input())",
    published: false,
    position: 1,
  };
  assert.equal(practiceProblemSchema.safeParse(problem).success, true);
  assert.equal(practiceProblemSchema.safeParse({ ...problem, hint_ladder: ["Only one hint"] }).success, false);
  assert.equal(practiceProblemSchema.safeParse({ ...problem, reference_solution: "" }).success, false);
  const { reference_solution: _privateSolution, ...writeOnlyEditorRecord } = problem;
  assert.equal(practiceProblemSchema.safeParse(writeOnlyEditorRecord).success, false);
  assert.equal(practiceProblemUpdateSchema.safeParse(writeOnlyEditorRecord).success, true);
});
