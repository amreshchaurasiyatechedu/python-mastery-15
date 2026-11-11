import { z } from "zod";

export function isAdminRole(role: unknown): role is "admin" {
  return role === "admin";
}

const uuid = z.string().uuid();
const dayNumber = z.number().int().min(1).max(14);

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
  position: z.number().int().min(1).max(100),
  published: z.boolean(),
}).strict();

export const testCaseSchema = z.object({
  coding_problem_id: uuid.nullable(),
  exam_question_id: uuid.nullable(),
  stdin: z.string().max(20_000),
  expected_stdout: z.string().max(20_000),
  position: z.number().int().min(1).max(1000),
}).strict().refine((value) => Number(value.coding_problem_id !== null) + Number(value.exam_question_id !== null) === 1, {
  message: "Exactly one coding problem or exam question must be selected.",
});
