import { Router, type RequestHandler } from "express";
import { z } from "zod";
import { asyncRoute, currentUser, HttpError, requireUser } from "./http.js";
import { getCompletionPercent } from "./progress.js";
import { adminClient } from "./supabase.js";
import {
  codingProblemSchema,
  examQuestionSchema,
  isAdminRole,
  lessonSchema,
  questionSchema,
  quizSchema,
  sectionSchema,
  testCaseSchema,
} from "./adminValidation.js";

export const adminRouter = Router();
adminRouter.use(requireUser);

const requireAdmin: RequestHandler = async (req, _res, next) => {
  try {
    const user = currentUser(req);
    const { data: profile, error } = await adminClient
      .from("profiles")
      .select("role")
      .eq("user_id", user.id)
      .maybeSingle();
    if (error) throw new HttpError(500, "Could not verify administrator access.");
    if (!profile || !isAdminRole(profile.role)) throw new HttpError(403, "Administrator access is required.");
    next();
  } catch (error) {
    next(error);
  }
};

adminRouter.use(requireAdmin);

const uuid = z.string().uuid();
function registerResource<T extends z.ZodType>(
  path: string,
  table: string,
  schema: T,
) {
  const parsedId = (value: string) => {
    const result = uuid.safeParse(value);
    if (!result.success) throw new HttpError(400, "A valid resource ID is required.");
    return result.data;
  };
  adminRouter.post(path, asyncRoute(async (req, res) => {
    const value = schema.parse(req.body);
    const { data, error } = await adminClient.from(table).insert(value).select("*").single();
    if (error || !data) throw new HttpError(400, `Could not create this ${path.slice(1, -1)}.`);
    res.status(201).json({ item: data });
  }));
  adminRouter.put(`${path}/:id`, asyncRoute(async (req, res) => {
    const id = parsedId(z.string().parse(req.params.id));
    const value = schema.parse(req.body);
    const { data, error } = await adminClient.from(table).update(value).eq("id", id).select("*").maybeSingle();
    if (error) throw new HttpError(400, `Could not update this ${path.slice(1, -1)}.`);
    if (!data) throw new HttpError(404, "Content item not found.");
    res.json({ item: data });
  }));
  adminRouter.delete(`${path}/:id`, asyncRoute(async (req, res) => {
    const id = parsedId(z.string().parse(req.params.id));
    const { data, error } = await adminClient.from(table).delete().eq("id", id).select("id").maybeSingle();
    if (error) throw new HttpError(400, `Could not delete this ${path.slice(1, -1)}.`);
    if (!data) throw new HttpError(404, "Content item not found.");
    res.json({ deleted: true });
  }));
}

adminRouter.get("/session", asyncRoute(async (req, res) => {
  res.json({ isAdmin: true });
}));

adminRouter.get("/content", asyncRoute(async (_req, res) => {
  const [
    { data: days, error: daysError },
    { data: lessons, error: lessonsError },
    { data: sections, error: sectionsError },
    { data: quizzes, error: quizzesError },
    { data: questions, error: questionsError },
    { data: examQuestions, error: examQuestionsError },
    { data: codingProblems, error: problemsError },
    { data: testCases, error: testCasesError },
  ] = await Promise.all([
    adminClient.from("days").select("day_number,title").order("day_number"),
    adminClient.from("lessons").select("*").order("day_number").order("position"),
    adminClient.from("lesson_sections").select("*").order("day_number").order("position"),
    adminClient.from("quizzes").select("*").order("day_number").order("quiz_type"),
    adminClient.from("questions").select("*").order("position"),
    adminClient.from("exam_questions").select("*").order("category"),
    adminClient.from("coding_problems").select("*").order("day_number").order("position"),
    adminClient.from("test_cases").select("*").order("position"),
  ]);
  if (daysError || lessonsError || sectionsError || quizzesError || questionsError || examQuestionsError || problemsError || testCasesError) {
    throw new HttpError(500, "Could not load course administration data.");
  }
  res.json({ days, lessons, sections, quizzes, questions, examQuestions, codingProblems, testCases });
}));

registerResource("/lessons", "lessons", lessonSchema);
registerResource("/lesson-sections", "lesson_sections", sectionSchema);
registerResource("/quizzes", "quizzes", quizSchema);
registerResource("/questions", "questions", questionSchema);
registerResource("/exam-questions", "exam_questions", examQuestionSchema);
registerResource("/coding-problems", "coding_problems", codingProblemSchema);
registerResource("/test-cases", "test_cases", testCaseSchema);

adminRouter.get("/students", asyncRoute(async (req, res) => {
  const page = z.coerce.number().int().min(1).max(1000).default(1).parse(req.query.page);
  const { data: userPage, error: userError } = await adminClient.auth.admin.listUsers({
    page,
    perPage: 100,
  });
  if (userError) throw new HttpError(500, "Could not load student accounts.");
  const users = userPage.users;
  const ids = users.map((user) => user.id);
  if (!ids.length) {
    res.json({ students: [], page, nextPage: userPage.nextPage });
    return;
  }
  const [
    { data: profiles, error: profilesError },
    { data: progress, error: progressError },
    { data: exams, error: examsError },
  ] = await Promise.all([
    adminClient.from("profiles").select("user_id,display_name,role").in("user_id", ids),
    adminClient.from("day_progress").select("user_id,day_number,completion_percent").in("user_id", ids),
    adminClient.from("exam_attempts").select("user_id,state,score,passed").in("user_id", ids),
  ]);
  if (profilesError || progressError || examsError) throw new HttpError(500, "Could not load student status.");
  const profileById = new Map((profiles ?? []).map((profile) => [profile.user_id, profile]));
  const examById = new Map((exams ?? []).map((exam) => [exam.user_id, exam]));
  const progressById = new Map<string, number[]>();
  for (const row of progress ?? []) {
    const values = progressById.get(row.user_id) ?? Array.from({ length: 14 }, () => 0);
    values[row.day_number - 1] = row.completion_percent;
    progressById.set(row.user_id, values);
  }
  res.json({
    page,
    nextPage: userPage.nextPage,
    students: users.map((user) => {
      const percentages = progressById.get(user.id) ?? Array.from({ length: 14 }, () => 0);
      const exam = examById.get(user.id);
      return {
        id: user.id,
        email: user.email ?? "",
        displayName: profileById.get(user.id)?.display_name ?? user.user_metadata?.full_name ?? "",
        role: profileById.get(user.id)?.role ?? "student",
        completedDays: percentages.filter((value) => value === 100).length,
        courseProgressPercent: Math.floor(percentages.reduce((sum, value) => sum + value, 0) / 14),
        examStatus: exam?.state ?? "not_started",
        examScore: exam?.score ?? null,
        examPassed: exam?.passed ?? null,
        createdAt: user.created_at,
      };
    }),
  });
}));

adminRouter.get("/students/:userId/progress", asyncRoute(async (req, res) => {
  const userId = uuid.parse(z.string().parse(req.params.userId));
  const [{ data: target, error: userError }, { data: profile, error: profileError }] = await Promise.all([
    adminClient.auth.admin.getUserById(userId),
    adminClient.from("profiles").select("display_name,role").eq("user_id", userId).maybeSingle(),
  ]);
  if (userError || !target.user) throw new HttpError(404, "Student account not found.");
  if (profileError) throw new HttpError(500, "Could not load this student's profile.");
  const [
    { data: streak, error: streakError },
    { data: learningSessions, error: learningError },
    { data: quizAttempts, error: quizzesError },
    { data: codingAttempts, error: codingError },
    { data: exam, error: examError },
  ] = await Promise.all([
    adminClient.from("streaks").select("current_streak,longest_streak,last_activity_date").eq("user_id", userId).maybeSingle(),
    adminClient.from("learning_sessions").select("active_seconds").eq("user_id", userId),
    adminClient.from("quiz_attempts").select("quiz_id,score_percent,passed,submitted_at").eq("user_id", userId).order("submitted_at", { ascending: false }),
    adminClient.from("coding_submissions").select("coding_problem_id,passed,submitted_at").eq("user_id", userId).order("submitted_at", { ascending: false }),
    adminClient.from("exam_attempts").select("state,score,passed,started_at,ends_at,submitted_at").eq("user_id", userId).maybeSingle(),
  ]);
  if (streakError || learningError || quizzesError || codingError || examError) {
    throw new HttpError(500, "Could not load this student's progress.");
  }
  const dayProgress = await Promise.all(Array.from({ length: 14 }, async (_, index) => ({
    dayNumber: index + 1,
    completionPercent: await getCompletionPercent(userId, index + 1),
  })));
  res.json({
    student: {
      id: target.user.id,
      email: target.user.email ?? "",
      displayName: profile?.display_name ?? target.user.user_metadata?.full_name ?? "",
      role: profile?.role ?? "student",
    },
    dayProgress,
    streak: streak ?? { current_streak: 0, longest_streak: 0, last_activity_date: null },
    learningTimeSeconds: (learningSessions ?? []).reduce((sum, item) => sum + item.active_seconds, 0),
    quizAttempts,
    codingAttempts,
    exam,
  });
}));

adminRouter.post("/students/:userId/reset", asyncRoute(async (req, res) => {
  const actor = currentUser(req);
  const userId = uuid.parse(z.string().parse(req.params.userId));
  const { data, error } = await adminClient.rpc("admin_reset_student_progress", {
    requested_actor: actor.id,
    requested_user: userId,
  });
  if (error) {
    if (error.code === "42501") throw new HttpError(403, "This reset is not authorized.");
    if (error.code === "22023") throw new HttpError(400, error.message);
    if (error.code === "P0002") throw new HttpError(404, "Student account not found.");
    throw new HttpError(500, "Could not reset student progress.");
  }
  res.json({ reset: true, scope: "learning_practice_and_exam_including_certificates" });
}));

adminRouter.get("/exam-results", asyncRoute(async (req, res) => {
  const page = z.coerce.number().int().min(1).max(1000).default(1).parse(req.query.page);
  const start = (page - 1) * 100;
  const { data: results, error } = await adminClient
    .from("exam_results")
    .select("id,user_id,attempt_id,score,passed,graded_at,details")
    .order("graded_at", { ascending: false })
    .range(start, start + 99);
  if (error) throw new HttpError(500, "Could not load exam results.");
  const userIds = [...new Set((results ?? []).map((result) => result.user_id))];
  const users = await Promise.all(userIds.map(async (userId) => {
    const { data, error: userError } = await adminClient.auth.admin.getUserById(userId);
    if (userError) throw new HttpError(500, "Could not load an exam candidate.");
    return [userId, data.user?.email ?? ""] as const;
  }));
  const emails = new Map(users);
  res.json({
    page,
    results: (results ?? []).map((result) => ({
      ...result,
      email: emails.get(result.user_id) ?? "",
    })),
  });
}));
