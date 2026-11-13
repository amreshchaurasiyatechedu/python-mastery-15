import { z } from "zod";
import { LEARNING_DAYS } from "@python-mastery/contracts";

export function isAdminRole(role: unknown): role is "admin" {
  return role === "admin";
}

const uuid = z.string().uuid();
const dayNumber = z.number().int().min(1).max(LEARNING_DAYS);

export const lessonSchema = z.object({
  day_number: dayNumber,
  title: z.string().trim().min(1).max(200),
  summary: z.string().max(20_000),
  position: z.number().int().min(1).max(200),
  published: z.boolean(),
}).strict();

export const sectionSchema = z.object({
  lesson_id: uuid,
  day_number: dayNumber,
  title: z.string().trim().min(1).max(200),
  body: z.string().min(1).max(50_000),
  position: z.number().int().min(1).max(500),
  published: z.boolean(),
}).strict();

export const quizSchema = z.object({
  day_number: dayNumber,
  quiz_type: z.enum(["quiz", "day_test"]),
  title: z.string().trim().min(1).max(200),
  pass_percent: z.number().int().min(1).max(100),
  position: z.number().int().min(1).max(100),
  published: z.boolean(),
}).strict().refine((value) => value.quiz_type !== "quiz" || value.pass_percent === 70, {
  message: "Course quizzes must use a 70% pass mark.",
  path: ["pass_percent"],
});

export const questionSchema = z.object({
  quiz_id: uuid,
  position: z.number().int().min(1).max(100),
  prompt: z.string().trim().min(1).max(10_000),
  options: z.array(z.string().trim().min(1).max(2_000)).length(4),
  correct_answer: z.string().min(1).max(2_000),
  points: z.number().int().min(1).max(100),
  difficulty: z.enum(["easy", "medium", "hard"]),
  explanation: z.string().min(1).max(10_000),
  published: z.boolean(),
}).strict().refine((value) => value.options.includes(value.correct_answer), {
  message: "Correct answer must match one of the four options.",
  path: ["correct_answer"],
});

export const examQuestionSchema = z.object({
  category: z.enum(["mcq", "variables", "collections", "logic", "coding"]),
  prompt: z.string().trim().min(1).max(10_000),
  options: z.array(z.string().trim().min(1).max(2_000)).length(4).nullable(),
  correct_answer: z.string().max(2_000).nullable(),
  published: z.boolean(),
}).strict().refine((value) => value.category === "coding"
  ? value.options === null && value.correct_answer === null
  : value.options !== null && value.correct_answer !== null && value.options.includes(value.correct_answer), {
  message: "Objective exam questions need four options and a matching answer; coding prompts do not.",
});

export const codingProblemSchema = z.object({
  day_number: dayNumber,
  title: z.string().trim().min(1).max(200),
  prompt: z.string().trim().min(1).max(20_000),
  starter_code: z.string().max(20_000),
  difficulty: z.enum(["Easy", "Medium", "Hard"]).default("Easy"),
  input_format: z.string().trim().min(1).max(2_000)
    .default("Read standard input as described in the problem statement."),
  output_format: z.string().trim().min(1).max(2_000)
    .default("Print the requested result to standard output."),
  hint_nudge: z.string().max(4_000).nullable().optional(),
  hint_bigger: z.string().max(4_000).nullable().optional(),
  hint_solution: z.string().max(4_000).nullable().optional(),
  position: z.number().int().min(1).max(100),
  published: z.boolean(),
}).strict();

export const testCaseSchema = z.object({
  coding_problem_id: uuid.nullable(),
  exam_question_id: uuid.nullable(),
  stdin: z.string().max(20_000),
  expected_stdout: z.string().max(20_000),
  position: z.number().int().min(1).max(1000),
  is_visible: z.boolean().default(false),
}).strict().refine((value) => Number(value.coding_problem_id !== null) + Number(value.exam_question_id !== null) === 1, {
  message: "Exactly one coding problem or exam question must be selected.",
});

const conceptTrack = z.enum(["core", "beyond"]);
const conceptDay = dayNumber.nullable();
const conceptSyntaxNoteSchema = z.object({
  part: z.string().min(1).max(500),
  note: z.string().max(2_000).optional(),
  explanation: z.string().max(2_000).optional(),
}).strict().refine((value) => Boolean(value.note || value.explanation), {
  message: "Each syntax note needs an explanation.",
});

export const conceptSchema = z.object({
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  title: z.string().trim().min(1).max(160),
  difficulty: z.enum(["Beginner", "Intermediate", "Advanced"]),
  track: conceptTrack,
  day_number: conceptDay,
  summary: z.string().trim().min(1).max(500),
  explanation: z.string().min(1).max(10_000),
  analogy: z.string().min(1).max(2_000),
  syntax_code: z.string().min(1).max(10_000),
  syntax_notes: z.array(conceptSyntaxNoteSchema).max(20),
  common_mistakes: z.array(z.object({
    wrong: z.string().min(1).max(4_000),
    correct: z.string().min(1).max(4_000),
    explanation: z.string().min(1).max(2_000),
  }).strict()).max(10),
  published: z.boolean(),
  position: z.number().int().min(0).max(10_000),
}).strict().refine((value) => value.track === "core" ? value.day_number !== null : value.day_number === null, {
  message: "Core concepts need a day number; Beyond concepts must not have one.",
  path: ["day_number"],
});

export const conceptExampleSchema = z.object({
  concept_id: uuid,
  title: z.string().trim().min(1).max(200),
  code: z.string().min(1).max(20_000),
  stdin: z.string().max(20_000),
  expected_output: z.string().max(20_000),
  runnable: z.boolean(),
  run_local_note: z.string().max(2_000).nullable(),
  position: z.number().int().min(0).max(500),
}).strict().refine((value) => value.runnable || Boolean(value.run_local_note), {
  message: "Non-runnable examples need local-run instructions.",
});

export const conceptQuizQuestionSchema = z.object({
  concept_id: uuid,
  prompt: z.string().trim().min(1).max(5_000),
  options: z.array(z.string().trim().min(1).max(1_000)).length(4),
  correct_index: z.number().int().min(0).max(3),
  explanation: z.string().min(1).max(5_000),
  position: z.number().int().min(0).max(500),
}).strict();

const practiceProblemFields = {
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  concept_id: uuid,
  track: conceptTrack,
  day_number: conceptDay,
  title: z.string().trim().min(1).max(160),
  statement: z.string().min(1).max(10_000),
  input_format: z.string().min(1).max(2_000),
  output_format: z.string().min(1).max(2_000),
  constraints: z.string().min(1).max(2_000),
  difficulty: z.enum(["Easy", "Medium", "Hard"]),
  starter_code: z.string().max(20_000),
  hint_ladder: z.array(z.string().min(1).max(4_000)).length(3),
  published: z.boolean(),
  position: z.number().int().min(0).max(10_000),
} as const;
const validPracticeTrackDay = (value: { track: "core" | "beyond"; day_number: number | null }) =>
  value.track === "core" ? value.day_number !== null : value.day_number === null;

export const practiceProblemSchema = z.object({
  ...practiceProblemFields,
  reference_solution: z.string().min(1).max(20_000),
}).strict().refine(validPracticeTrackDay, {
  message: "Core problems need a day number; Beyond problems must not have one.",
  path: ["day_number"],
});

export const practiceProblemUpdateSchema = z.object({
  ...practiceProblemFields,
  reference_solution: z.string().min(1).max(20_000).optional(),
}).strict().refine(validPracticeTrackDay, {
  message: "Core problems need a day number; Beyond problems must not have one.",
  path: ["day_number"],
});

export const practiceTestCaseSchema = z.object({
  problem_id: uuid,
  stdin: z.string().max(20_000),
  expected_stdout: z.string().max(20_000),
  is_visible: z.boolean(),
  position: z.number().int().min(0).max(1000),
}).strict();
