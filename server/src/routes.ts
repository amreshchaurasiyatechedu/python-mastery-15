import { Router } from "express";
import { z } from "zod";
import {
  EXAM_DAY,
  LEARNING_DAYS,
  CURRICULUM_VERSION,
  type CourseAssessmentsResponse,
  type CourseDayDetail,
  type ExamAttempt,
  type ExamQuestion,
  type ExamResultDetails,
  type StudentAnalyticsPayload,
  type StudentNote,
} from "@python-mastery/contracts";
import { asyncRoute, currentUser, HttpError, requireUser } from "./http.js";
import { passesHiddenTests, runHiddenTests, type HiddenTest } from "./judge0.js";
import {
  getCompletionPercent,
  getPublishedDays,
  isDayUnlocked,
  requirePublishedDay,
  requireUnlockedDay,
  writeActivityCompletion,
} from "./progress.js";
import { examComposition } from "./rules.js";
import { formatCorrectAnswer, getAssessmentPassMark, gradeAssessment } from "./assessment.js";
import { buildExamResultDetails } from "./examGrading.js";
import { practiceSubmissionBody, summarizePracticeSubmission } from "./practice.js";
import { conceptPracticeSubmissionSchema, recordConceptPracticeSubmission } from "./concepts.js";
import { adminClient } from "./supabase.js";
import { buildStudyWindow } from "./studentAnalytics.js";
import {
  escapeLikePattern,
  getMonthBounds,
  studentNoteInputSchema,
  studentNoteMonthQuery,
  studentNoteRowSchema,
  studentNoteSearchQuery,
  toStudentNote,
} from "./studentNotes.js";
import {
  getLevel,
  hintRequestSchema,
  leaderboardSettingsSchema,
  streakFreezeRequestSchema,
} from "./gamification.js";

export const router = Router();
router.use(requireUser);

const hiddenTestSchema = z.array(z.object({
  stdin: z.string(),
  expected_stdout: z.string(),
})).min(1);
const dayParam = z.coerce.number().int().min(1).max(EXAM_DAY);
const uuidParam = z.string().uuid();
const answerBody = z.object({
  questionId: uuidParam,
  answer: z.string().max(20_000),
});
const sectionProgressBody = z.object({ sectionId: uuidParam }).strict();
const learningHeartbeatBody = z.object({
  sessionId: uuidParam,
  dayNumber: z.number().int().min(1).max(LEARNING_DAYS).nullable().optional(),
}).strict();
const calendarDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}, "Use a valid YYYY-MM-DD date.");
const calendarRangeQuery = z.object({
  from: calendarDate.optional(),
  to: calendarDate.optional(),
}).strict();
const analyticsQuery = calendarRangeQuery.extend({
  timeZone: z.string().min(1).max(64).optional(),
}).strict();
const calendarNoteBody = z.object({
  note: z.string().trim().min(1).max(2000),
}).strict();
const studentNoteId = z.string().uuid();
function logDatabaseFailure(operation: string, error: { code?: string; message: string }) {
  console.error(`Database operation failed: ${operation}`, {
    code: error.code ?? "DB_ERROR",
    message: error.message,
  });
}

async function validateStudentNoteLink(input: z.infer<typeof studentNoteInputSchema>) {
  if (input.linkedDay !== null && input.linkedDay !== undefined) {
    const { data, error } = await adminClient.from("days").select("day_number")
      .eq("day_number", input.linkedDay).eq("published", true).maybeSingle();
    if (error) throw new HttpError(500, "Could not verify the linked lesson.");
    if (!data) throw new HttpError(400, "Choose a published lesson to link.");
  }
  if (input.linkedConceptSlug !== null && input.linkedConceptSlug !== undefined) {
    const { data, error } = await adminClient.from("concepts").select("slug")
      .eq("slug", input.linkedConceptSlug).eq("published", true).maybeSingle();
    if (error) throw new HttpError(500, "Could not verify the linked concept.");
    if (!data) throw new HttpError(400, "Choose a published concept to link.");
  }
}
const quizProgressBody = z.object({
  quizId: uuidParam,
  answers: z.record(uuidParam, z.string().max(4000)),
}).strict();
const quizAnswerBody = z.object({
  quizId: uuidParam,
  questionId: uuidParam,
  answer: z.string().min(1).max(4000),
}).strict();
const codingProgressBody = z.object({
  codingProblemId: uuidParam,
  code: z.string().min(1).max(20_000),
}).strict();
const courseExampleProgressBody = z.object({ exampleId: uuidParam }).strict();
const courseChallengeSubmissionBody = z.object({
  challengeId: uuidParam,
  code: z.string().min(1).max(20_000),
}).strict();
const courseChallengeHintBody = z.object({
  level: z.number().int().min(1).max(3),
}).strict();
const assignmentSubmissionBody = z.object({
  assignmentId: uuidParam,
  response: z.string().trim().min(1).max(20_000),
}).strict();
const revisionReviewBody = z.object({ result: z.enum(["again", "got_it"]) }).strict();
const miniProjectSubmissionBody = z.object({ code: z.string().min(1).max(20_000) }).strict();

const pointsByCategory = Object.fromEntries(
  examComposition.map((item) => [item.category, item.pointsEach]),
);

async function getExamPayload(userId: string, attemptId: string): Promise<ExamAttempt> {
  const [
    { data: attempt, error: attemptError },
    { data: selected, error: selectedError },
    { data: saved, error: savedError },
    { data: result, error: resultError },
    { data: certificate, error: certificateError },
  ] =
    await Promise.all([
      adminClient
        .from("exam_attempts")
        .select("id,state,ends_at,score,passed")
        .eq("id", attemptId)
        .eq("user_id", userId)
        .single(),
      adminClient
        .from("exam_attempt_questions")
        .select("question_id,position")
        .eq("attempt_id", attemptId)
        .order("position"),
      adminClient.from("exam_answers").select("question_id,answer").eq("attempt_id", attemptId),
      adminClient.from("exam_results").select("details").eq("attempt_id", attemptId).maybeSingle(),
      adminClient.from("certificates").select("certificate_code").eq("user_id", userId).maybeSingle(),
    ]);

  if (attemptError || selectedError || savedError || resultError || certificateError || !attempt) {
    throw new HttpError(500, "Could not load the exam session.");
  }

  const questionIds = (selected ?? []).map((row) => row.question_id);
  const { data: questionRows, error: questionError } = questionIds.length
    ? await adminClient
      .from("exam_questions")
      .select("id,category,prompt,options")
      .in("id", questionIds)
    : { data: [], error: null };
  if (questionError) throw new HttpError(500, "Could not load the exam questions.");

  const questionById = new Map((questionRows ?? []).map((question) => [question.id, question]));
  const questions: ExamQuestion[] = (selected ?? []).flatMap(({ question_id: questionId }) => {
    const question = questionById.get(questionId);
    if (!question) return [];
    return [{
      id: question.id,
      category: question.category,
      prompt: question.prompt,
      options: Array.isArray(question.options) && question.options.every((option) => typeof option === "string")
        ? question.options
        : null,
      points: pointsByCategory[question.category] ?? 0,
    }];
  });

  return {
    id: attempt.id,
    state: attempt.state,
    endsAt: attempt.ends_at,
    questions: attempt.state === "submitted" ? [] : questions,
    savedAnswers: Object.fromEntries((saved ?? []).map((row) => [row.question_id, row.answer])),
    score: attempt.score,
    passed: attempt.passed,
    certificateId: certificate?.certificate_code ?? null,
    resultDetails: (result?.details as ExamResultDetails | null) ?? null,
  };
}

async function finalizeExam(attemptId: string, userId: string, forceSubmit: boolean) {
  const { data: claim, error: claimError } = await adminClient.rpc("claim_exam_submission", {
    requested_attempt: attemptId,
    requested_user: userId,
    force_submit: forceSubmit,
  });
  if (claimError) {
    if (claimError.code === "P0002") throw new HttpError(404, "Exam attempt not found.");
    if (claimError.code === "P0001") throw new HttpError(409, "The exam is still in progress.");
    throw new HttpError(500, "Could not submit the exam.");
  }

  const result = claim as { state: string; questions?: Array<{
    id: string;
    category: string;
    correctAnswer: unknown;
    hiddenTests: HiddenTest[] | null;
    answer: string | null;
  }> };
  if (result.state === "submitted" || !result.questions) return;

  const codingResults = new Map<string, { passed: boolean; passedTests: number; totalTests: number }>();
  for (const question of result.questions ?? []) {
    const answer = question.answer ?? "";
    if (question.category === "coding") {
      const tests = hiddenTestSchema.safeParse(question.hiddenTests);
      if (!tests.success) {
        throw new HttpError(500, "This exam question has invalid sandbox test data.");
      }
      const outcomes = answer
        ? await runHiddenTests(answer, tests.data)
        : tests.data.map(() => ({ passed: false }));
      const passedTests = outcomes.filter((outcome) => outcome.passed).length;
      codingResults.set(question.id, {
        passed: passedTests === outcomes.length,
        passedTests,
        totalTests: outcomes.length,
      });
    }
  }

  const { data: promptRows, error: promptError } = await adminClient
    .from("exam_questions")
    .select("id,prompt")
    .in("id", result.questions.map((question) => question.id));
  if (promptError) throw new HttpError(500, "Could not load the exam review.");
  const prompts = new Map((promptRows ?? []).map((question) => [question.id, question.prompt]));
  const gradedQuestions = result.questions.map((question) => {
    const prompt = prompts.get(question.id);
    if (!prompt) throw new HttpError(500, "An exam question is missing from the review.");
    return { ...question, prompt };
  });
  const graded = buildExamResultDetails(gradedQuestions, codingResults);
  const { error: saveError } = await adminClient.rpc("finish_exam_submission", {
    requested_attempt: attemptId,
    requested_user: userId,
    final_score: graded.totalScore,
    result_details: graded.details,
  });
  if (saveError) throw new HttpError(500, "The exam was graded but the result could not be saved.");
}

router.get("/roadmap", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const publishedDays = await getPublishedDays();
  const days = await Promise.all(
    publishedDays
      .filter((day) => day.dayNumber < EXAM_DAY)
      .map(async (day) => ({
        ...day,
        unlocked: await isDayUnlocked(user.id, day.dayNumber),
        completionPercent: await getCompletionPercent(user.id, day.dayNumber),
      })),
  );
  const examUnlocked = await isDayUnlocked(user.id, EXAM_DAY);
  res.json(examUnlocked ? { days, examAvailable: true } : { days });
}));

router.get("/dashboard", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const [publishedDays, streakResult, submissionResult, quizResult, learningResult, examResult, certificateResult] = await Promise.all([
    getPublishedDays(),
    adminClient.from("streaks").select("current_streak,longest_streak").eq("user_id", user.id).maybeSingle(),
    adminClient.from("coding_submissions").select("coding_problem_id").eq("user_id", user.id).eq("passed", true),
    adminClient
      .from("quiz_attempts")
      .select("score_percent,quizzes!inner(quiz_type)")
      .eq("user_id", user.id)
      .eq("quizzes.quiz_type", "quiz"),
    adminClient.from("learning_sessions").select("active_seconds").eq("user_id", user.id),
    adminClient.from("exam_attempts").select("state,passed,score").eq("user_id", user.id).maybeSingle(),
    adminClient.from("certificates").select("certificate_code").eq("user_id", user.id).maybeSingle(),
  ]);
  if (streakResult.error || submissionResult.error || quizResult.error || learningResult.error || examResult.error || certificateResult.error) {
    throw new HttpError(500, "Could not load your learning statistics.");
  }

  const completionByDay = new Map<number, number>();
  const completionResults = await Promise.all(
    Array.from({ length: LEARNING_DAYS }, async (_, index) => {
      const dayNumber = index + 1;
      return [dayNumber, await getCompletionPercent(user.id, dayNumber)] as const;
    }),
  );
  for (const [dayNumber, completionPercent] of completionResults) {
    completionByDay.set(dayNumber, completionPercent);
  }
  const currentDay = publishedDays.find(
    (day) => completionByDay.get(day.dayNumber) !== 100 && (day.dayNumber === 1 || completionByDay.get(day.dayNumber - 1) === 100),
  )?.dayNumber ?? null;
  const problemsSolved = new Set((submissionResult.data ?? []).map((submission) => submission.coding_problem_id)).size;
  const quizScores = (quizResult.data ?? []).map((attempt) => attempt.score_percent);
  const learningTimeSeconds = (learningResult.data ?? []).reduce((total, entry) => total + entry.active_seconds, 0);
  const examUnlocked = await isDayUnlocked(user.id, EXAM_DAY);
  const examStatus = examResult.data
    ? examResult.data.state === "submitted"
      ? examResult.data.passed ? "passed" : "failed"
      : examResult.data.state
    : examUnlocked ? "available" : "locked";

  res.json({
    currentDay,
    currentDayCompletionPercent: currentDay === null ? null : completionByDay.get(currentDay) ?? 0,
    completedDays: [...completionByDay.values()].filter((percent) => percent === 100).length,
    courseProgressPercent: Math.floor([...completionByDay.values()].reduce((total, percent) => total + percent, 0) / LEARNING_DAYS),
    streakDays: streakResult.data?.current_streak ?? 0,
    longestStreakDays: streakResult.data?.longest_streak ?? 0,
    problemsSolved,
    quizAveragePercent: quizScores.length
      ? Math.round(quizScores.reduce((total, score) => total + score, 0) / quizScores.length)
      : null,
    quizAttempts: quizScores.length,
    learningTimeSeconds,
    examStatus,
    examScore: examResult.data?.state === "submitted" ? examResult.data.score : null,
    certificateId: certificateResult.data?.certificate_code ?? null,
  });
}));

router.get("/analytics/progress", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const requestedRange = analyticsQuery.parse(req.query);
  const timeZone = requestedRange.timeZone ?? "UTC";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
  } catch {
    throw new HttpError(400, "Choose a valid time zone.");
  }
  const today = new Date().toISOString().slice(0, 10);
  const rangeEnd = requestedRange.to ?? today;
  const rangeStart = requestedRange.from ?? new Date(Date.now() - 29 * 86_400_000).toISOString().slice(0, 10);
  const startTime = Date.parse(`${rangeStart}T00:00:00.000Z`);
  const endTime = Date.parse(`${rangeEnd}T00:00:00.000Z`);
  const rangeDays = Math.floor((endTime - startTime) / 86_400_000) + 1;
  if (rangeDays < 1 || rangeDays > 90) {
    throw new HttpError(400, "Choose an analytics range of 1–90 days.");
  }

  const sessionRangeStart = new Date(startTime - 86_400_000).toISOString();
  const sessionRangeEnd = new Date(endTime + 2 * 86_400_000).toISOString();
  const publishedDays = await getPublishedDays();
  const dayNumbers = publishedDays.map((day) => day.dayNumber);
  const [
    lessonsResult,
    examplesResult,
    challengesResult,
    assignmentsResult,
    quizzesResult,
    dailyActivityResult,
    sessionSummaryResult,
    streakResult,
    xpResult,
    completedAtResult,
    sessionWindowResult,
  ] = await Promise.all([
    adminClient.from("lessons").select("id,day_number")
      .eq("curriculum_version", CURRICULUM_VERSION).eq("published", true),
    adminClient.from("course_day_examples").select("id,day_number")
      .eq("curriculum_version", CURRICULUM_VERSION).in("day_number", dayNumbers),
    adminClient.from("course_day_challenges").select("id,day_number")
      .eq("curriculum_version", CURRICULUM_VERSION).in("day_number", dayNumbers),
    adminClient.from("lesson_assignments").select("id,day_number")
      .eq("curriculum_version", CURRICULUM_VERSION).eq("published", true),
    adminClient.from("quizzes").select("id,day_number,quiz_type,title")
      .eq("curriculum_version", CURRICULUM_VERSION).eq("published", true),
    adminClient.from("daily_goals")
      .select("goal_date,active_seconds,coding_problems_solved,activity_count,completed_at")
      .eq("user_id", user.id)
      .gte("goal_date", rangeStart)
      .lte("goal_date", rangeEnd)
      .order("goal_date"),
    adminClient.rpc("get_student_learning_session_summary", {
      requested_user: user.id,
      requested_time_zone: timeZone,
    }),
    adminClient.from("streaks").select("current_streak,longest_streak")
      .eq("user_id", user.id).maybeSingle(),
    adminClient.rpc("get_total_xp", { requested_user: user.id }),
    adminClient.from("day_progress").select("day_number,completed_at")
      .eq("user_id", user.id).not("completed_at", "is", null),
    adminClient.rpc("get_student_learning_sessions", {
      requested_user: user.id,
      range_start: sessionRangeStart,
      range_end: sessionRangeEnd,
    }),
  ]);
  if (
    lessonsResult.error || examplesResult.error || challengesResult.error
    || assignmentsResult.error || quizzesResult.error || dailyActivityResult.error
    || sessionSummaryResult.error
    || streakResult.error || xpResult.error || completedAtResult.error
    || sessionWindowResult.error
  ) {
    for (const [operation, error] of [
      ["analytics.lessons", lessonsResult.error],
      ["analytics.examples", examplesResult.error],
      ["analytics.challenges", challengesResult.error],
      ["analytics.assignments", assignmentsResult.error],
      ["analytics.quizzes", quizzesResult.error],
      ["analytics.daily_goals", dailyActivityResult.error],
      ["analytics.session_summary", sessionSummaryResult.error],
      ["analytics.streaks", streakResult.error],
      ["analytics.total_xp", xpResult.error],
      ["analytics.day_progress", completedAtResult.error],
      ["analytics.session_window", sessionWindowResult.error],
    ] as const) {
      if (error) logDatabaseFailure(operation, error);
    }
    throw new HttpError(500, "Could not load your private progress analytics.");
  }
  const sessionSummary = z.object({
    totalActiveSeconds: z.number().int().nonnegative(),
    activeDays: z.number().int().nonnegative(),
    dayTotals: z.array(z.object({
      dayNumber: z.number().int().min(1).max(LEARNING_DAYS),
      activeSeconds: z.number().int().nonnegative(),
    })),
  }).safeParse(sessionSummaryResult.data);
  if (!sessionSummary.success) throw new HttpError(500, "The study summary response was invalid.");
  const perDayMinutes = new Map(
    sessionSummary.data.dayTotals.map((row) => [row.dayNumber, row.activeSeconds / 60]),
  );

  const lessonIds = (lessonsResult.data ?? []).map((lesson) => lesson.id);
  const [
    sectionsResult,
    sectionProgressResult,
    exampleProgressResult,
    challengeSubmissionsResult,
    assignmentSubmissionsResult,
    quizAttemptsResult,
  ] = await Promise.all([
    lessonIds.length
      ? adminClient.from("lesson_sections").select("id,day_number")
        .in("lesson_id", lessonIds).eq("published", true)
      : Promise.resolve({ data: [], error: null }),
    adminClient.from("user_section_progress").select("section_id").eq("user_id", user.id),
    adminClient.from("user_course_example_progress").select("course_day_example_id").eq("user_id", user.id),
    adminClient.from("course_challenge_submissions").select("course_day_challenge_id,submitted_at")
      .eq("user_id", user.id).eq("passed", true),
    adminClient.from("user_assignment_submissions").select("assignment_id,submitted_at")
      .eq("user_id", user.id),
    adminClient.from("quiz_attempts").select("quiz_id,score_percent,passed,submitted_at")
      .eq("user_id", user.id).order("submitted_at", { ascending: false }).limit(2000),
  ]);
  if (
    sectionsResult.error || sectionProgressResult.error || exampleProgressResult.error
    || challengeSubmissionsResult.error || assignmentSubmissionsResult.error || quizAttemptsResult.error
  ) {
    for (const [operation, error] of [
      ["analytics.lesson_sections", sectionsResult.error],
      ["analytics.user_section_progress", sectionProgressResult.error],
      ["analytics.user_course_example_progress", exampleProgressResult.error],
      ["analytics.course_challenge_submissions", challengeSubmissionsResult.error],
      ["analytics.user_assignment_submissions", assignmentSubmissionsResult.error],
      ["analytics.quiz_attempts", quizAttemptsResult.error],
    ] as const) {
      if (error) logDatabaseFailure(operation, error);
    }
    throw new HttpError(500, "Could not load your private activity details.");
  }

  const sections = sectionsResult.data ?? [];
  const readSectionIds = new Set((sectionProgressResult.data ?? []).map((row) => row.section_id));
  const examples = examplesResult.data ?? [];
  const exampleIds = new Set(examples.map((example) => example.id));
  const completedExampleIds = new Set(
    (exampleProgressResult.data ?? [])
      .map((row) => row.course_day_example_id)
      .filter((id) => exampleIds.has(id)),
  );
  const challenges = challengesResult.data ?? [];
  const challengeIds = new Set(challenges.map((challenge) => challenge.id));
  const completedChallengeIds = new Set(
    (challengeSubmissionsResult.data ?? [])
      .map((row) => row.course_day_challenge_id)
      .filter((id) => challengeIds.has(id)),
  );
  const assignments = assignmentsResult.data ?? [];
  const assignmentIds = new Set(assignments.map((assignment) => assignment.id));
  const completedAssignmentIds = new Set(
    (assignmentSubmissionsResult.data ?? [])
      .map((row) => row.assignment_id)
      .filter((id) => assignmentIds.has(id)),
  );
  const quizzes = quizzesResult.data ?? [];
  const quizById = new Map(quizzes.map((quiz) => [quiz.id, quiz]));
  const quizActivityRows = quizzes.filter((quiz) => quiz.quiz_type !== "day_test");
  const testRows = quizzes.filter((quiz) => quiz.quiz_type === "day_test");
  const attempts = quizAttemptsResult.data ?? [];
  const passedQuizIds = new Set(attempts.filter((attempt) => attempt.passed).map((attempt) => attempt.quiz_id));
  const activitiesByDay = new Map<number, { total: number; completed: number }>();
  const addActivity = (dayNumber: number, done: boolean) => {
    const activity = activitiesByDay.get(dayNumber) ?? { total: 0, completed: 0 };
    activity.total += 1;
    if (done) activity.completed += 1;
    activitiesByDay.set(dayNumber, activity);
  };
  for (const section of sections) addActivity(section.day_number, readSectionIds.has(section.id));
  for (const example of examples) addActivity(example.day_number, completedExampleIds.has(example.id));
  for (const challenge of challenges) addActivity(challenge.day_number, completedChallengeIds.has(challenge.id));
  for (const assignment of assignments) addActivity(assignment.day_number, completedAssignmentIds.has(assignment.id));
  for (const quiz of quizzes) addActivity(quiz.day_number, passedQuizIds.has(quiz.id));

  const theoryDone = sections.filter((section) => readSectionIds.has(section.id)).length;
  const practiceTotal = examples.length + challenges.length + assignments.length;
  const practiceDone = completedExampleIds.size + completedChallengeIds.size + completedAssignmentIds.size;
  const quizTotal = quizActivityRows.length;
  const quizDone = quizActivityRows.filter((quiz) => passedQuizIds.has(quiz.id)).length;
  const testTotal = testRows.length;
  const testDone = testRows.filter((quiz) => passedQuizIds.has(quiz.id)).length;
  const totalActivities = sections.length + practiceTotal + quizTotal + testTotal;
  const completedActivities = theoryDone + practiceDone + quizDone + testDone;
  const activityBreakdown = [
    { type: "theory", label: "Theory", completed: theoryDone, total: sections.length },
    { type: "practice", label: "Practice", completed: practiceDone, total: practiceTotal },
    { type: "quizzes", label: "Quizzes", completed: quizDone, total: quizTotal },
    { type: "tests", label: "Tests", completed: testDone, total: testTotal },
  ];

  const completionByDay = await Promise.all(Array.from({ length: LEARNING_DAYS }, async (_, index) => ({
    dayNumber: index + 1,
    completionPercent: await getCompletionPercent(user.id, index + 1),
  })));
  const completedLearningDays = completionByDay.filter((day) => day.completionPercent === 100).length;
  const overallCompletionPercent = Math.round(
    completionByDay.reduce((total, day) => total + day.completionPercent, 0) / LEARNING_DAYS,
  );
  const publishedDayByNumber = new Map(publishedDays.map((day) => [day.dayNumber, day]));
  const completedAtByDay = new Map((completedAtResult.data ?? []).map((row) => [row.day_number, row.completed_at]));
  const latestQuizByDay = new Map<number, number>();
  const quizScoresByDay = new Map<number, number[]>();
  const quizTrend = attempts.flatMap((attempt) => {
    const quiz = quizById.get(attempt.quiz_id);
    if (!quiz || quiz.quiz_type !== "quiz") return [];
    if (!latestQuizByDay.has(quiz.day_number)) latestQuizByDay.set(quiz.day_number, attempt.score_percent);
    const scores = quizScoresByDay.get(quiz.day_number) ?? [];
    scores.push(attempt.score_percent);
    quizScoresByDay.set(quiz.day_number, scores);
    const submittedAt = Date.parse(attempt.submitted_at);
    return submittedAt >= startTime && submittedAt < endTime + 86_400_000
      ? [{
        scorePercent: attempt.score_percent,
        submittedAt: attempt.submitted_at,
        dayNumber: quiz.day_number,
        title: quiz.title,
      }]
      : [];
  }).reverse().slice(-60);
  const allQuizScores = attempts.flatMap((attempt) => {
    const quiz = quizById.get(attempt.quiz_id);
    return quiz?.quiz_type === "quiz" ? [attempt.score_percent] : [];
  });
  const weakestTopics = [...quizScoresByDay.entries()]
    .map(([dayNumber, scores]) => ({
      dayNumber,
      title: publishedDayByNumber.get(dayNumber)?.title ?? `Day ${dayNumber}`,
      averageScore: Math.round(scores.reduce((total, score) => total + score, 0) / scores.length),
      attempts: scores.length,
    }))
    .sort((left, right) => left.averageScore - right.averageScore || left.dayNumber - right.dayNumber)
    .slice(0, 5);
  const dayProgress = completionByDay.map((day): StudentAnalyticsPayload["dayProgress"][number] => ({
    dayNumber: day.dayNumber,
    title: publishedDayByNumber.get(day.dayNumber)?.title ?? `Day ${day.dayNumber}`,
    status: day.completionPercent === 100 ? "done" : day.completionPercent > 0 ? "in_progress" : "not_started",
    completionPercent: day.completionPercent,
    studyMinutes: Math.round(perDayMinutes.get(day.dayNumber) ?? 0),
    quizScore: latestQuizByDay.get(day.dayNumber) ?? null,
    completedAt: completedAtByDay.get(day.dayNumber) ?? null,
  }));
  let cumulativeActivities = 0;
  const cumulativeProgress = dayProgress.map((day) => {
    cumulativeActivities += activitiesByDay.get(day.dayNumber)?.completed ?? 0;
    return {
      dayNumber: day.dayNumber,
      title: day.title,
      percent: totalActivities ? Math.round(cumulativeActivities / totalActivities * 100) : 0,
    };
  });
  const totalXp = Number(xpResult.data ?? 0);
  const sessionRows = z.array(z.object({
    session_id: uuidParam,
    day_number: z.number().int().nullable(),
    started_at: z.string(),
    ended_at: z.string().nullable(),
    last_heartbeat_at: z.string(),
    active_seconds: z.number().int().nonnegative(),
  })).safeParse(sessionWindowResult.data);
  if (!sessionRows.success) throw new HttpError(500, "The study-session response was invalid.");
  const studyWindow = buildStudyWindow(sessionRows.data, rangeStart, rangeEnd, timeZone);
  const analyticsPayload: StudentAnalyticsPayload = {
    from: rangeStart,
    to: rangeEnd,
    timeZone,
    completedLearningDays,
    overallCompletionPercent,
    summary: {
      completedDays: completedLearningDays,
      totalDays: LEARNING_DAYS,
      activitiesDone: completedActivities,
      activitiesRemaining: Math.max(0, totalActivities - completedActivities),
      activitiesTotal: totalActivities,
      overallCompletionPercent,
      currentStreak: streakResult.data?.current_streak ?? 0,
      longestStreak: streakResult.data?.longest_streak ?? 0,
      totalXp,
      level: getLevel(totalXp),
      totalStudyMinutes: Math.round(sessionSummary.data.totalActiveSeconds / 60),
      averageStudyMinutesPerActiveDay: sessionSummary.data.activeDays
        ? Math.round(sessionSummary.data.totalActiveSeconds / 60 / sessionSummary.data.activeDays)
        : 0,
      activeDays: sessionSummary.data.activeDays,
      averageQuizScore: allQuizScores.length
        ? Math.round(allQuizScores.reduce((total, score) => total + score, 0) / allQuizScores.length)
        : null,
    },
    activityBreakdown,
    dailyActivity: dailyActivityResult.data ?? [],
    studyMinutesByDate: studyWindow.studyMinutesByDate,
    studySessions: studyWindow.studySessions,
    studyHeatmap: studyWindow.studyHeatmap,
    dayProgress,
    cumulativeProgress,
    quizScores: quizTrend,
    weakestTopics,
  };
  res.json(analyticsPayload);
}));

router.get("/calendar/notes", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const requestedRange = calendarRangeQuery.parse(req.query);
  const today = new Date().toISOString().slice(0, 10);
  const rangeEnd = requestedRange.to ?? today;
  const rangeStart = requestedRange.from ?? new Date(Date.now() - 34 * 86_400_000).toISOString().slice(0, 10);
  const startTime = Date.parse(`${rangeStart}T00:00:00.000Z`);
  const endTime = Date.parse(`${rangeEnd}T00:00:00.000Z`);
  const rangeDays = Math.floor((endTime - startTime) / 86_400_000) + 1;
  if (rangeDays < 1 || rangeDays > 93) {
    throw new HttpError(400, "Choose a calendar range of 1–93 days.");
  }
  const { data, error } = await adminClient.from("student_calendar_notes")
    .select("note_date,note,updated_at")
    .eq("user_id", user.id)
    .gte("note_date", rangeStart)
    .lte("note_date", rangeEnd)
    .order("note_date");
  if (error) {
    logDatabaseFailure("calendar.student_calendar_notes", error);
    throw new HttpError(500, "Could not load your calendar notes.");
  }
  res.json({ notes: data ?? [] });
}));

router.put("/calendar/notes/:date", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const noteDate = calendarDate.parse(req.params.date);
  const { note } = calendarNoteBody.parse(req.body);
  const { data, error } = await adminClient.from("student_calendar_notes")
    .upsert({
      user_id: user.id,
      note_date: noteDate,
      note,
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id,note_date" })
    .select("note_date,note,updated_at")
    .single();
  if (error || !data) {
    if (error) logDatabaseFailure("calendar.student_calendar_notes.upsert", error);
    throw new HttpError(500, "Could not save your private calendar note.");
  }
  res.json({ note: data });
}));

router.delete("/calendar/notes/:date", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const noteDate = calendarDate.parse(req.params.date);
  const { error } = await adminClient.from("student_calendar_notes")
    .delete()
    .eq("user_id", user.id)
    .eq("note_date", noteDate);
  if (error) {
    logDatabaseFailure("calendar.student_calendar_notes.delete", error);
    throw new HttpError(500, "Could not delete your private calendar note.");
  }
  res.json({ deleted: true });
}));

router.get("/student-notes/search", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const { q } = studentNoteSearchQuery.parse(req.query);
  const pattern = `%${escapeLikePattern(q)}%`;
  const baseQuery = () => adminClient.from("student_notes")
    .select("id,note_date,title,body,tag,pinned,reminder_date,linked_day,linked_concept_slug,created_at,updated_at")
    .eq("user_id", user.id);
  const [titleResult, bodyResult] = await Promise.all([
    baseQuery().ilike("title", pattern).order("note_date", { ascending: false }).limit(50),
    baseQuery().ilike("body", pattern).order("note_date", { ascending: false }).limit(50),
  ]);
  if (titleResult.error || bodyResult.error) {
    if (titleResult.error) logDatabaseFailure("student_notes.search_title", titleResult.error);
    if (bodyResult.error) logDatabaseFailure("student_notes.search_body", bodyResult.error);
    throw new HttpError(500, "Could not search your private notes.");
  }
  const rows = new Map<string, unknown>();
  for (const row of [...(titleResult.data ?? []), ...(bodyResult.data ?? [])]) rows.set(row.id, row);
  const notes = [...rows.values()].map((row) => {
    const parsed = studentNoteRowSchema.safeParse(row);
    if (!parsed.success) throw new HttpError(500, "A saved note could not be read.");
    return toStudentNote(parsed.data);
  });
  res.json({ notes });
}));

router.get("/student-notes/upcoming", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const today = new Date().toISOString().slice(0, 10);
  const selectNotes = () => adminClient.from("student_notes")
    .select("id,note_date,title,body,tag,pinned,reminder_date,linked_day,linked_concept_slug,created_at,updated_at")
    .eq("user_id", user.id);
  const [pinnedResult, reminderResult] = await Promise.all([
    selectNotes().eq("pinned", true).order("note_date", { ascending: false }).limit(8),
    selectNotes().not("reminder_date", "is", null).gte("reminder_date", today)
      .order("reminder_date", { ascending: true }).limit(8),
  ]);
  if (pinnedResult.error || reminderResult.error) {
    if (pinnedResult.error) logDatabaseFailure("student_notes.upcoming_pinned", pinnedResult.error);
    if (reminderResult.error) logDatabaseFailure("student_notes.upcoming_reminders", reminderResult.error);
    throw new HttpError(500, "Could not load your upcoming notes.");
  }
  const mapRows = (rows: unknown[]) => rows.map((row) => {
    const parsed = studentNoteRowSchema.safeParse(row);
    if (!parsed.success) throw new HttpError(500, "A saved note could not be read.");
    return toStudentNote(parsed.data);
  });
  const pinnedNotes = mapRows(pinnedResult.data ?? []);
  const reminders = mapRows(reminderResult.data ?? []);
  const notesById = new Map([...pinnedNotes, ...reminders].map((note) => [note.id, note]));
  const notes: StudentNote[] = [];
  for (let index = 0; index < Math.max(pinnedNotes.length, reminders.length); index += 1) {
    const reminder = reminders[index];
    const pinned = pinnedNotes[index];
    if (reminder && notesById.has(reminder.id)) {
      notes.push(reminder);
      notesById.delete(reminder.id);
    }
    if (pinned && notesById.has(pinned.id)) {
      notes.push(pinned);
      notesById.delete(pinned.id);
    }
  }
  res.json({ notes });
}));

router.get("/student-notes/highlights", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const { data, error } = await adminClient.from("student_notes")
    .select("id,note_date,title,body,tag,pinned,reminder_date,linked_day,linked_concept_slug,created_at,updated_at")
    .eq("user_id", user.id)
    .or("pinned.eq.true,tag.eq.Important")
    .order("pinned", { ascending: false })
    .order("note_date", { ascending: false })
    .limit(50);
  if (error) {
    logDatabaseFailure("student_notes.highlights", error);
    throw new HttpError(500, "Could not load your pinned and important notes.");
  }
  const notes = (data ?? []).map((row) => {
    const parsed = studentNoteRowSchema.safeParse(row);
    if (!parsed.success) throw new HttpError(500, "A saved note could not be read.");
    return toStudentNote(parsed.data);
  });
  res.json({ notes });
}));

router.get("/student-notes", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const { month } = studentNoteMonthQuery.parse(req.query);
  const { start, end } = getMonthBounds(month);
  const { data, error } = await adminClient.from("student_notes")
    .select("id,note_date,title,body,tag,pinned,reminder_date,linked_day,linked_concept_slug,created_at,updated_at")
    .eq("user_id", user.id)
    .or(`and(note_date.gte.${start},note_date.lte.${end}),and(reminder_date.gte.${start},reminder_date.lte.${end})`)
    .order("pinned", { ascending: false })
    .order("note_date", { ascending: true })
    .limit(500);
  if (error) {
    logDatabaseFailure("student_notes.month", error);
    throw new HttpError(500, "Could not load your notes for this month.");
  }
  const notes = (data ?? []).map((row) => {
    const parsed = studentNoteRowSchema.safeParse(row);
    if (!parsed.success) throw new HttpError(500, "A saved note could not be read.");
    return toStudentNote(parsed.data);
  });
  res.json({ notes });
}));

router.post("/student-notes", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const input = studentNoteInputSchema.parse(req.body);
  await validateStudentNoteLink(input);
  const { data, error } = await adminClient.from("student_notes")
    .insert({
      user_id: user.id,
      note_date: input.noteDate,
      title: input.title,
      body: input.body,
      tag: input.tag,
      pinned: input.pinned,
      reminder_date: input.reminderDate ?? null,
      linked_day: input.linkedDay ?? null,
      linked_concept_slug: input.linkedConceptSlug ?? null,
    })
    .select("id,note_date,title,body,tag,pinned,reminder_date,linked_day,linked_concept_slug,created_at,updated_at")
    .single();
  if (error || !data) {
    if (error) logDatabaseFailure("student_notes.create", error);
    throw new HttpError(500, "Could not save your private note.");
  }
  const parsed = studentNoteRowSchema.safeParse(data);
  if (!parsed.success) throw new HttpError(500, "The saved note could not be read.");
  res.status(201).json({ note: toStudentNote(parsed.data) });
}));

router.put("/student-notes/:id", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const id = studentNoteId.parse(req.params.id);
  const input = studentNoteInputSchema.parse(req.body);
  await validateStudentNoteLink(input);
  const { data, error } = await adminClient.from("student_notes")
    .update({
      note_date: input.noteDate,
      title: input.title,
      body: input.body,
      tag: input.tag,
      pinned: input.pinned,
      reminder_date: input.reminderDate ?? null,
      linked_day: input.linkedDay ?? null,
      linked_concept_slug: input.linkedConceptSlug ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id,note_date,title,body,tag,pinned,reminder_date,linked_day,linked_concept_slug,created_at,updated_at")
    .maybeSingle();
  if (error) {
    logDatabaseFailure("student_notes.update", error);
    throw new HttpError(500, "Could not update your private note.");
  }
  if (!data) throw new HttpError(404, "That note was not found.");
  const parsed = studentNoteRowSchema.safeParse(data);
  if (!parsed.success) throw new HttpError(500, "The updated note could not be read.");
  res.json({ note: toStudentNote(parsed.data) });
}));

router.delete("/student-notes/:id", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const id = studentNoteId.parse(req.params.id);
  const { data, error } = await adminClient.from("student_notes")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id")
    .maybeSingle();
  if (error) {
    logDatabaseFailure("student_notes.delete", error);
    throw new HttpError(500, "Could not delete your private note.");
  }
  if (!data) throw new HttpError(404, "That note was not found.");
  res.json({ deleted: true });
}));

router.get("/gamification", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const today = new Date().toISOString().slice(0, 10);
  const calendarStart = new Date(Date.now() - 34 * 86_400_000).toISOString().slice(0, 10);
  const weekStart = new Date(`${today}T00:00:00.000Z`);
  weekStart.setUTCDate(weekStart.getUTCDate() - ((weekStart.getUTCDay() + 6) % 7));
  const weekStartDate = weekStart.toISOString().slice(0, 10);
  const [xpResult, streakResult, badgeResult, earnedResult, goalResult, calendarResult, profileResult] = await Promise.all([
    adminClient.rpc("get_total_xp", { requested_user: user.id }),
    adminClient.from("streaks")
      .select("current_streak,longest_streak,last_activity_date,freeze_week_start,freeze_date")
      .eq("user_id", user.id)
      .maybeSingle(),
    adminClient.from("badges").select("code,title,description").eq("active", true).order("title"),
    adminClient.from("user_badges").select("badge_code,unlocked_at").eq("user_id", user.id),
    adminClient.from("daily_goals").select("coding_problems_solved,active_seconds,completed_at")
      .eq("user_id", user.id).eq("goal_date", today).maybeSingle(),
    adminClient.from("daily_goals").select("goal_date,coding_problems_solved,active_seconds,completed_at")
      .eq("user_id", user.id).gte("goal_date", calendarStart).lte("goal_date", today).order("goal_date"),
    adminClient.from("profiles").select("leaderboard_opt_out").eq("user_id", user.id).single(),
  ]);
  if (
    xpResult.error || streakResult.error || badgeResult.error || earnedResult.error
    || goalResult.error || calendarResult.error || profileResult.error
  ) {
    throw new HttpError(500, "Could not load your rewards and daily activity.");
  }

  const totalXp = Number(xpResult.data ?? 0);
  const streak = streakResult.data;
  const earned = new Map((earnedResult.data ?? []).map((badge) => [badge.badge_code, badge.unlocked_at]));
  const goal = goalResult.data;
  res.json({
    totalXp,
    level: getLevel(totalXp),
    streak: {
      current: streak?.current_streak ?? 0,
      longest: streak?.longest_streak ?? 0,
      freezeAvailable: Boolean(
        streak?.last_activity_date === new Date(Date.parse(`${today}T00:00:00.000Z`) - 86_400_000).toISOString().slice(0, 10)
        && streak?.freeze_week_start !== weekStartDate,
      ),
    },
    dailyGoal: {
      codingProblemsSolved: goal?.coding_problems_solved ?? 0,
      activeSeconds: goal?.active_seconds ?? 0,
      targetSeconds: 1200,
      completed: Boolean(goal?.completed_at),
    },
    calendar: (calendarResult.data ?? []).map((day) => ({
      date: day.goal_date,
      completed: Boolean(day.completed_at),
      codingProblemsSolved: day.coding_problems_solved,
      activeSeconds: day.active_seconds,
    })),
    badges: (badgeResult.data ?? []).map((badge) => ({
      ...badge,
      unlockedAt: earned.get(badge.code) ?? null,
    })),
    leaderboardOptOut: profileResult.data.leaderboard_opt_out,
  });
}));

router.get("/leaderboard", asyncRoute(async (_req, res) => {
  const { data, error } = await adminClient
    .from("weekly_leaderboard")
    .select("rank,username,level,weekly_xp")
    .order("rank")
    .limit(50);
  if (error) throw new HttpError(500, "Could not load the weekly leaderboard.");
  res.json({ entries: data ?? [] });
}));

router.post("/settings/leaderboard", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const { optOut } = leaderboardSettingsSchema.parse(req.body);
  const { error } = await adminClient
    .from("profiles")
    .update({ leaderboard_opt_out: optOut })
    .eq("user_id", user.id);
  if (error) throw new HttpError(500, "Could not update leaderboard settings.");
  res.json({ leaderboardOptOut: optOut });
}));

router.post("/streak/freeze", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  streakFreezeRequestSchema.parse(req.body ?? {});
  const { data, error } = await adminClient.rpc("use_streak_freeze", {
    requested_user: user.id,
  });
  if (error?.code === "P0001") throw new HttpError(409, error.message);
  if (error) throw new HttpError(500, "Could not use your streak freeze.");
  res.json({ freezeDate: data });
}));

router.get("/revision", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const { data: cards, error: cardError } = await adminClient
    .from("revision_cards")
    .select("question_id,due_at,interval_days,repetitions")
    .eq("user_id", user.id)
    .lte("due_at", new Date().toISOString())
    .order("due_at")
    .limit(20);
  if (cardError) throw new HttpError(500, "Could not load your revision deck.");
  const ids = (cards ?? []).map((card) => card.question_id);
  const { data: questions, error: questionError } = ids.length
    ? await adminClient.from("questions")
      .select("id,quiz_id,prompt,options,correct_answer,explanation")
      .in("id", ids)
      .eq("published", true)
    : { data: [], error: null };
  if (questionError) throw new HttpError(500, "Could not load revision questions.");
  const quizIds = [...new Set((questions ?? []).map((question) => question.quiz_id))];
  const { data: quizzes, error: quizError } = quizIds.length
    ? await adminClient.from("quizzes").select("id,day_number").in("id", quizIds)
    : { data: [], error: null };
  if (quizError) throw new HttpError(500, "Could not load revision topics.");
  const questionById = new Map((questions ?? []).map((question) => [question.id, question]));
  const dayByQuizId = new Map((quizzes ?? []).map((quiz) => [quiz.id, quiz.day_number]));
  res.json({
    cards: (cards ?? []).flatMap((card) => {
      const question = questionById.get(card.question_id);
      if (!question) return [];
      const options = z.array(z.string()).safeParse(question.options);
      return [{
        questionId: card.question_id,
        dayNumber: dayByQuizId.get(question.quiz_id) ?? null,
        prompt: question.prompt,
        options: options.success ? options.data : [],
        answer: formatCorrectAnswer(question.correct_answer),
        explanation: question.explanation,
        dueAt: card.due_at,
        intervalDays: card.interval_days,
        repetitions: card.repetitions,
      }];
    }),
  });
}));

router.post("/revision/:questionId/review", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const questionId = uuidParam.parse(req.params.questionId);
  const { result } = revisionReviewBody.parse(req.body);
  const { data: card, error: cardError } = await adminClient
    .from("revision_cards")
    .select("interval_days,repetitions")
    .eq("user_id", user.id)
    .eq("question_id", questionId)
    .maybeSingle();
  if (cardError) throw new HttpError(500, "Could not update this revision card.");
  if (!card) throw new HttpError(404, "Revision card not found.");
  const intervalDays = result === "again"
    ? 1
    : card.repetitions === 0 ? 1 : card.repetitions === 1 ? 3 : Math.min(30, Math.ceil(card.interval_days * 2));
  const repetitions = result === "again" ? 0 : card.repetitions + 1;
  const dueAt = new Date(Date.now() + intervalDays * 86_400_000).toISOString();
  const { error: updateError } = await adminClient
    .from("revision_cards")
    .update({ interval_days: intervalDays, repetitions, last_quality: result, due_at: dueAt, updated_at: new Date().toISOString() })
    .eq("user_id", user.id)
    .eq("question_id", questionId);
  if (updateError) throw new HttpError(500, "Could not schedule this revision card.");
  res.json({ questionId, dueAt, intervalDays });
}));

router.post("/learning-time/heartbeat", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const { sessionId, dayNumber } = learningHeartbeatBody.parse(req.body);
  const { data, error } = await adminClient.rpc("record_learning_heartbeat_v2", {
    requested_session: sessionId,
    requested_user: user.id,
    requested_day: dayNumber ?? null,
  });
  if (error) {
    logDatabaseFailure("learning_sessions.record_heartbeat_v2", error);
    throw new HttpError(500, "Could not record learning time.");
  }
  const heartbeat = z.object({
    sessionId: uuidParam,
    activeSeconds: z.number().int().nonnegative(),
  }).safeParse(data);
  if (!heartbeat.success) throw new HttpError(500, "The learning-time response was invalid.");
  res.json(heartbeat.data);
}));

router.post("/practice/submissions", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  if (typeof req.body === "object" && req.body !== null && "problemId" in req.body) {
    const body = conceptPracticeSubmissionSchema.parse(req.body);
    res.status(201).json(await recordConceptPracticeSubmission(user.id, body));
    return;
  }
  const body = practiceSubmissionBody.parse(req.body);
  const summary = summarizePracticeSubmission(body.testResults);
  const { data, error } = await adminClient
    .from("practice_submissions")
    .insert({
      user_id: user.id,
      challenge_key: body.challengeKey,
      source_code: body.code,
      test_results: summary.testResults,
      passed_tests: summary.passedTests,
      total_tests: summary.totalTests,
      execution_status: body.executionStatus,
    })
    .select("id,passed_tests,total_tests,execution_status,submitted_at")
    .single();
  if (error || !data) throw new HttpError(500, "Could not record this practice run.");
  res.status(201).json({
    id: data.id,
    passedTests: data.passed_tests,
    totalTests: data.total_tests,
    executionStatus: data.execution_status,
    submittedAt: data.submitted_at,
  });
}));

router.get("/day/:dayNumber", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const dayNumber = dayParam.parse(req.params.dayNumber);
  await requireUnlockedDay(user.id, dayNumber);
  if (dayNumber === EXAM_DAY) throw new HttpError(404, "The final exam is not a course day.");

  const [
    { data: day, error: dayError },
    { data: lessons, error: lessonsError },
    { data: challengeLinks, error: challengeLinksError },
    { data: exampleLinks, error: exampleLinksError },
    { data: assignment, error: assignmentError },
  ] =
    await Promise.all([
      adminClient.from("days")
        .select("day_number,title,summary,curriculum_version,week_number,is_checkpoint,today_goal,build_summary,warmup_minutes,theory_minutes,examples_minutes,coding_minutes,quiz_minutes,day_test_minutes,assignment_minutes,estimated_minutes")
        .eq("day_number", dayNumber).eq("published", true).eq("curriculum_version", CURRICULUM_VERSION).maybeSingle(),
      adminClient.from("lessons").select("id")
        .eq("day_number", dayNumber).eq("curriculum_version", CURRICULUM_VERSION).eq("published", true),
      adminClient.from("course_day_challenges").select("id,practice_problem_id,position,estimated_minutes")
        .eq("day_number", dayNumber).eq("curriculum_version", CURRICULUM_VERSION).order("position"),
      adminClient.from("course_day_examples").select("id,concept_example_id,position,estimated_minutes")
        .eq("day_number", dayNumber).eq("curriculum_version", CURRICULUM_VERSION).order("position"),
      adminClient.from("lesson_assignments")
        .select("id,title,prompt,checklist,cheat_sheet,estimated_minutes")
        .eq("day_number", dayNumber).eq("curriculum_version", CURRICULUM_VERSION).eq("published", true).maybeSingle(),
    ]);

  if (dayError || lessonsError || challengeLinksError || exampleLinksError || assignmentError) {
    throw new HttpError(500, "Could not load this day's content.");
  }
  if (!day) throw new HttpError(404, "Day not found.");
  if (!assignment) throw new HttpError(503, "This day's assignment is not published.");

  const lessonIds = (lessons ?? []).map((lesson) => lesson.id);
  const challengeIds = (challengeLinks ?? []).map((challenge) => challenge.id);
  const problemIds = (challengeLinks ?? []).map((challenge) => challenge.practice_problem_id);
  const courseExampleIds = (exampleLinks ?? []).map((example) => example.id);
  const conceptExampleIds = (exampleLinks ?? []).map((example) => example.concept_example_id);
  const [
    { data: sections, error: sectionsError },
    { data: problems, error: problemsError },
    { data: visibleTestData, error: visibleTestsError },
    { data: examples, error: examplesError },
    { data: sectionProgress, error: sectionProgressError },
    { data: exampleProgress, error: exampleProgressError },
    { data: submissions, error: submissionsError },
    { data: assignmentSubmission, error: assignmentSubmissionError },
  ] =
    await Promise.all([
      lessonIds.length
        ? adminClient.from("lesson_sections")
          .select("id,title,body,in_short,analogy,syntax_code,syntax_notes,common_mistakes,why_it_matters,position,estimated_minutes")
          .in("lesson_id", lessonIds).eq("published", true).order("position")
        : Promise.resolve({ data: [], error: null }),
      problemIds.length
        ? adminClient.from("practice_problems")
          .select("id,title,statement,starter_code,difficulty,input_format,output_format,constraints,position")
          .in("id", problemIds).eq("published", true)
        : Promise.resolve({ data: [], error: null }),
      problemIds.length
        ? adminClient.from("practice_test_cases")
          .select("problem_id,stdin,expected_stdout,position")
          .in("problem_id", problemIds).eq("is_visible", true).order("position")
        : Promise.resolve({ data: [], error: null }),
      conceptExampleIds.length
        ? adminClient.from("concept_examples")
          .select("id,title,code,stdin,expected_output,runnable,run_local_note")
          .in("id", conceptExampleIds)
        : Promise.resolve({ data: [], error: null }),
      adminClient.from("user_section_progress").select("section_id").eq("user_id", user.id),
      courseExampleIds.length
        ? adminClient.from("user_course_example_progress").select("course_day_example_id")
          .eq("user_id", user.id).in("course_day_example_id", courseExampleIds)
        : Promise.resolve({ data: [], error: null }),
      challengeIds.length
        ? adminClient.from("course_challenge_submissions").select("course_day_challenge_id")
          .eq("user_id", user.id).eq("passed", true).in("course_day_challenge_id", challengeIds)
        : Promise.resolve({ data: [], error: null }),
      adminClient.from("user_assignment_submissions").select("response")
        .eq("user_id", user.id).eq("assignment_id", assignment.id).maybeSingle(),
    ]);

  if (sectionsError || problemsError || visibleTestsError || examplesError || sectionProgressError
    || exampleProgressError || submissionsError || assignmentSubmissionError) {
    throw new HttpError(500, "Could not load this day's activities and progress.");
  }
  const completedSections = new Set((sectionProgress ?? []).map((item) => item.section_id));
  const completedExamples = new Set((exampleProgress ?? []).map((item) => item.course_day_example_id));
  const passedChallenges = new Set((submissions ?? []).map((item) => item.course_day_challenge_id));
  const problemById = new Map((problems ?? []).map((problem) => [problem.id, problem]));
  const exampleById = new Map((examples ?? []).map((example) => [example.id, example]));
  const progress = await getCompletionPercent(user.id, dayNumber);
  const totalMinutes = day.warmup_minutes + day.theory_minutes + day.examples_minutes
    + day.coding_minutes + day.quiz_minutes + day.day_test_minutes + day.assignment_minutes;
  if (totalMinutes !== day.estimated_minutes || totalMinutes < 100 || totalMinutes > 140) {
    throw new HttpError(503, "This day's published time plan is invalid.");
  }

  const payload: CourseDayDetail = {
    dayNumber: day.day_number,
    title: day.title,
    summary: day.summary,
    unlocked: true,
    completionPercent: progress,
    week: day.week_number,
    goal: day.today_goal,
    build: day.build_summary,
    isCheckpoint: day.is_checkpoint,
    plan: {
      warmupMinutes: day.warmup_minutes,
      theoryMinutes: day.theory_minutes,
      examplesMinutes: day.examples_minutes,
      codingMinutes: day.coding_minutes,
      quizMinutes: day.quiz_minutes,
      dayTestMinutes: day.day_test_minutes,
      assignmentMinutes: day.assignment_minutes,
      estimatedMinutes: day.estimated_minutes,
    },
    sections: (sections ?? []).map((section) => ({
      id: section.id,
      title: section.title,
      body: section.body,
      inShort: section.in_short,
      analogy: section.analogy,
      syntax: section.syntax_code,
      syntaxNotes: section.syntax_notes,
      commonMistakes: section.common_mistakes,
      whyItMatters: section.why_it_matters,
      position: section.position,
      estimatedMinutes: section.estimated_minutes,
      read: completedSections.has(section.id),
    })),
    exercises: (challengeLinks ?? []).map((challenge) => {
      const exercise = problemById.get(challenge.practice_problem_id);
      if (!exercise) throw new HttpError(503, "A linked course challenge is missing.");
      const samples = (visibleTestData ?? [])
        .filter((test) => test.problem_id === exercise.id)
        .map((test) => ({ input: test.stdin, expectedOutput: test.expected_stdout }));
      if (samples.length < 3) throw new HttpError(503, `Challenge "${exercise.title}" needs three published sample tests.`);
      return {
        id: challenge.id,
        title: exercise.title,
        prompt: exercise.statement,
        starterCode: exercise.starter_code,
        position: challenge.position,
        passed: passedChallenges.has(challenge.id),
        difficulty: exercise.difficulty,
        inputFormat: exercise.input_format,
        outputFormat: exercise.output_format,
        constraints: exercise.constraints,
        estimatedMinutes: challenge.estimated_minutes,
        visibleTests: samples,
      };
    }),
    examples: (exampleLinks ?? []).map((link) => {
      const example = exampleById.get(link.concept_example_id);
      if (!example) throw new HttpError(503, "A linked course example is missing.");
      return {
        id: link.id,
        title: example.title,
        code: example.code,
        stdin: example.stdin,
        expectedOutput: example.expected_output,
        runnable: example.runnable,
        runLocalNote: example.run_local_note,
        estimatedMinutes: link.estimated_minutes,
        completed: completedExamples.has(link.id),
      };
    }),
    assignment: {
      id: assignment.id,
      title: assignment.title,
      prompt: assignment.prompt,
      checklist: z.array(z.string()).parse(assignment.checklist),
      cheatSheet: assignment.cheat_sheet,
      estimatedMinutes: assignment.estimated_minutes,
      submitted: Boolean(assignmentSubmission),
      response: assignmentSubmission?.response ?? null,
    },
  };
  res.json(payload);
}));

router.post("/progress/section", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const { sectionId } = sectionProgressBody.parse(req.body);
  const { data: section, error } = await adminClient
    .from("lesson_sections")
    .select("id,lesson_id")
    .eq("id", sectionId)
    .eq("published", true)
    .maybeSingle();
  if (error) throw new HttpError(500, "Could not verify this theory section.");
  if (!section) throw new HttpError(404, "Theory section not found.");
  const { data: lesson, error: lessonError } = await adminClient
    .from("lessons")
    .select("day_number")
    .eq("id", section.lesson_id)
    .eq("curriculum_version", CURRICULUM_VERSION)
    .eq("published", true)
    .maybeSingle();
  if (lessonError) throw new HttpError(500, "Could not verify this theory section's lesson.");
  if (!lesson) throw new HttpError(404, "Theory section not found.");
  const dayNumber = lesson.day_number;
  await requireUnlockedDay(user.id, dayNumber);
  await requirePublishedDay(dayNumber);
  await writeActivityCompletion(user.id, sectionId);
  res.json({ completionPercent: await getCompletionPercent(user.id, dayNumber) });
}));

router.post("/progress/example", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const { exampleId } = courseExampleProgressBody.parse(req.body);
  const { data: example, error } = await adminClient.from("course_day_examples")
    .select("id,day_number")
    .eq("id", exampleId)
    .eq("curriculum_version", CURRICULUM_VERSION)
    .maybeSingle();
  if (error) throw new HttpError(500, "Could not verify this course example.");
  if (!example) throw new HttpError(404, "Course example not found.");
  await requireUnlockedDay(user.id, example.day_number);
  await requirePublishedDay(example.day_number);
  const { error: saveError } = await adminClient.from("user_course_example_progress").upsert({
    user_id: user.id,
    course_day_example_id: example.id,
  }, { onConflict: "user_id,course_day_example_id" });
  if (saveError) throw new HttpError(500, "Could not save your example progress.");
  res.json({ completionPercent: await getCompletionPercent(user.id, example.day_number) });
}));

router.post("/progress/course-challenge", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const { challengeId, code } = courseChallengeSubmissionBody.parse(req.body);
  const { data: challenge, error } = await adminClient.from("course_day_challenges")
    .select("id,day_number,practice_problem_id")
    .eq("id", challengeId)
    .eq("curriculum_version", CURRICULUM_VERSION)
    .maybeSingle();
  if (error) throw new HttpError(500, "Could not load this course challenge.");
  if (!challenge) throw new HttpError(404, "Course challenge not found.");
  await requireUnlockedDay(user.id, challenge.day_number);
  await requirePublishedDay(challenge.day_number);

  const { data: tests, error: testsError } = await adminClient.from("practice_test_cases")
    .select("stdin,expected_stdout")
    .eq("problem_id", challenge.practice_problem_id)
    .eq("is_visible", false)
    .order("position");
  if (testsError) throw new HttpError(500, "Could not load hidden challenge tests.");
  const hiddenTests = hiddenTestSchema.length(3).safeParse(tests);
  if (!hiddenTests.success) throw new HttpError(503, "This challenge needs three valid hidden tests.");
  const outcomes = await runHiddenTests(code, hiddenTests.data);
  const passed = outcomes.every((outcome) => outcome.passed);
  const { error: saveError } = await adminClient.from("course_challenge_submissions").insert({
    user_id: user.id,
    course_day_challenge_id: challenge.id,
    source_code: code,
    passed,
  });
  if (saveError) throw new HttpError(500, "Could not save your challenge attempt.");
  res.json({ passed, completionPercent: await getCompletionPercent(user.id, challenge.day_number) });
}));

router.post("/course-challenges/:challengeId/hint", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const challengeId = uuidParam.parse(req.params.challengeId);
  const { level } = courseChallengeHintBody.parse(req.body);
  const { data: challenge, error } = await adminClient.from("course_day_challenges")
    .select("id,day_number,practice_problem_id")
    .eq("id", challengeId)
    .eq("curriculum_version", CURRICULUM_VERSION)
    .maybeSingle();
  if (error) throw new HttpError(500, "Could not load this course challenge.");
  if (!challenge) throw new HttpError(404, "Course challenge not found.");
  await requireUnlockedDay(user.id, challenge.day_number);
  const { data: problem, error: problemError } = await adminClient.from("practice_problems")
    .select("hint_ladder,reference_solution")
    .eq("id", challenge.practice_problem_id)
    .eq("published", true)
    .maybeSingle();
  if (problemError) throw new HttpError(500, "Could not load this challenge's hint.");
  if (!problem) throw new HttpError(404, "Practice challenge not found.");
  const hints = z.array(z.string().min(1)).length(3).safeParse(problem.hint_ladder);
  if (!hints.success) throw new HttpError(503, "This challenge does not have a complete hint ladder.");
  const revealedContent = level === 3 ? problem.reference_solution : hints.data[level - 1];
  if (!revealedContent) throw new HttpError(503, level === 3
    ? "This challenge does not have a reference solution."
    : "This challenge does not have a complete hint ladder.");
  const { data: charged, error: claimError } = await adminClient.rpc("claim_course_hint_credit", {
    requested_user: user.id,
    requested_challenge: challenge.id,
    requested_level: level,
  });
  if (claimError?.code === "P0001") throw new HttpError(409, claimError.message);
  if (claimError) throw new HttpError(500, "Could not record hint usage.");
  res.json({ level, hint: revealedContent, xpCost: charged ? 5 : 0 });
}));

router.post("/progress/assignment", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const { assignmentId, response } = assignmentSubmissionBody.parse(req.body);
  const { data: assignment, error } = await adminClient.from("lesson_assignments")
    .select("id,day_number")
    .eq("id", assignmentId)
    .eq("curriculum_version", CURRICULUM_VERSION)
    .eq("published", true)
    .maybeSingle();
  if (error) throw new HttpError(500, "Could not verify this assignment.");
  if (!assignment) throw new HttpError(404, "Assignment not found.");
  await requireUnlockedDay(user.id, assignment.day_number);
  await requirePublishedDay(assignment.day_number);
  const { error: saveError } = await adminClient.from("user_assignment_submissions").upsert({
    user_id: user.id,
    assignment_id: assignment.id,
    response,
    submitted_at: new Date().toISOString(),
  }, { onConflict: "user_id,assignment_id" });
  if (saveError) throw new HttpError(500, "Could not save your assignment.");
  res.json({ completionPercent: await getCompletionPercent(user.id, assignment.day_number) });
}));

router.get("/day/:dayNumber/assessments", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const dayNumber = dayParam.parse(req.params.dayNumber);
  await requireUnlockedDay(user.id, dayNumber);
  const { data: assessments, error: assessmentError } = await adminClient
    .from("quizzes")
    .select("id,quiz_type,title,pass_percent,estimated_minutes,timer_minutes")
    .eq("day_number", dayNumber)
    .eq("curriculum_version", CURRICULUM_VERSION)
    .eq("published", true)
    .order("quiz_type");
  if (assessmentError) throw new HttpError(500, "Could not load this day's assessments.");

  const ids = (assessments ?? []).map((assessment) => assessment.id);
  const { data: questions, error: questionError } = ids.length
    ? await adminClient
      .from("questions")
      .select("id,quiz_id,position,prompt,options,points,difficulty")
      .in("quiz_id", ids)
      .eq("published", true)
      .order("position")
    : { data: [], error: null };
  const { data: attempts, error: attemptsError } = ids.length
    ? await adminClient
      .from("quiz_attempts")
      .select("quiz_id,passed")
      .eq("user_id", user.id)
      .in("quiz_id", ids)
    : { data: [], error: null };
  if (questionError || attemptsError) throw new HttpError(500, "Could not load assessment questions and progress.");
  const passedQuizIds = new Set((attempts ?? []).filter((attempt) => attempt.passed).map((attempt) => attempt.quiz_id));
  const assessmentsWithQuestions = (assessments ?? []).map((assessment) => {
    const assessmentQuestions = (questions ?? [])
      .filter((question) => question.quiz_id === assessment.id)
      .map((question) => {
        const options = z.array(z.string()).length(4).safeParse(question.options);
        if (!options.success) throw new HttpError(500, "This assessment has a question without four valid options.");
        if (!["easy", "medium", "hard"].includes(question.difficulty)) {
          throw new HttpError(500, "This assessment has a question with an invalid difficulty.");
        }
        return {
          id: question.id,
          position: question.position,
          prompt: question.prompt,
          options: options.data,
          points: question.points,
          difficulty: question.difficulty,
        };
      });
    if (assessment.quiz_type === "quiz" && assessmentQuestions.length !== 10) {
      throw new HttpError(500, "This published quiz must contain exactly ten questions.");
    }
    if (assessment.quiz_type === "warmup" && assessmentQuestions.length !== 5) {
      throw new HttpError(500, "This warm-up must contain exactly five recap questions.");
    }
    if (assessment.quiz_type === "day_test") {
      const expectedCount = dayNumber === 11 || dayNumber === 20 ? 25 : dayNumber === 29 ? 50 : 5;
      if (assessmentQuestions.length !== expectedCount) {
        throw new HttpError(500, `This day test must contain ${expectedCount} questions.`);
      }
    }
    return {
      id: assessment.id,
      type: assessment.quiz_type,
      title: assessment.title,
      passPercent: getAssessmentPassMark(assessment.quiz_type, assessment.pass_percent),
      estimatedMinutes: assessment.estimated_minutes,
      timerMinutes: assessment.timer_minutes,
      passed: passedQuizIds.has(assessment.id),
      questions: assessmentQuestions,
    };
  });
  const response: CourseAssessmentsResponse = { assessments: assessmentsWithQuestions };
  res.json(response);
}));

router.post("/progress/quiz/answer", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const { quizId, questionId, answer } = quizAnswerBody.parse(req.body);
  const { data: assessment, error: assessmentError } = await adminClient
    .from("quizzes")
    .select("id,day_number,curriculum_version")
    .eq("id", quizId)
    .eq("published", true)
    .eq("curriculum_version", CURRICULUM_VERSION)
    .maybeSingle();
  if (assessmentError) throw new HttpError(500, "Could not verify this assessment.");
  if (!assessment) throw new HttpError(404, "Assessment not found.");
  await requireUnlockedDay(user.id, assessment.day_number);
  await requirePublishedDay(assessment.day_number);

  const { data: question, error: questionError } = await adminClient
    .from("questions")
    .select("id,options,correct_answer,explanation")
    .eq("id", questionId)
    .eq("quiz_id", quizId)
    .eq("published", true)
    .maybeSingle();
  if (questionError) throw new HttpError(500, "Could not check this answer.");
  if (!question) throw new HttpError(404, "Question not found in this assessment.");
  const options = z.array(z.string()).length(4).safeParse(question.options);
  if (!options.success) throw new HttpError(500, "This question does not have four valid options.");
  if (!options.data.includes(answer)) throw new HttpError(400, "Choose one of the four answer options.");
  const correctAnswer = formatCorrectAnswer(question.correct_answer);
  res.json({
    questionId,
    correct: answer.trim() === correctAnswer,
    correctAnswer,
    explanation: question.explanation,
  });
}));

router.post("/progress/quiz", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const { quizId, answers } = quizProgressBody.parse(req.body);

  const { data: assessment, error: assessmentError } = await adminClient
    .from("quizzes")
    .select("id,quiz_type,pass_percent,day_number,curriculum_version")
    .eq("id", quizId)
    .eq("published", true)
    .eq("curriculum_version", CURRICULUM_VERSION)
    .maybeSingle();
  if (assessmentError) throw new HttpError(500, "Could not verify this assessment.");
  if (!assessment) throw new HttpError(404, "Assessment not found.");
  const dayNumber = assessment.day_number;
  await requireUnlockedDay(user.id, dayNumber);
  await requirePublishedDay(dayNumber);

  const { data: questions, error: questionError } = await adminClient
    .from("questions")
    .select("id,correct_answer,points,explanation")
    .eq("quiz_id", quizId)
    .eq("published", true);
  if (questionError) throw new HttpError(500, "Could not grade this assessment.");
  if (!questions?.length) throw new HttpError(503, "This assessment has no published questions.");
  const questionIds = new Set(questions.map((question) => question.id));
  if (Object.keys(answers).length !== questions.length) {
    throw new HttpError(400, "Answer every question before submitting the assessment.");
  }
  if (Object.keys(answers).some((questionId) => !questionIds.has(questionId))) {
    throw new HttpError(400, "An answer does not belong to this assessment.");
  }
  const passMark = getAssessmentPassMark(assessment.quiz_type, assessment.pass_percent);
  const { scorePercent, passed } = gradeAssessment(questions, answers, passMark);
  let previouslyEarnedQuizXp = false;
  if (passed) {
    const { data: previousXpEvent, error: previousXpError } = await adminClient
      .from("xp_events")
      .select("id")
      .eq("user_id", user.id)
      .eq("event_type", "quiz_passed")
      .eq("activity_key", quizId)
      .maybeSingle();
    if (previousXpError) throw new HttpError(500, "Could not verify quiz rewards.");
    previouslyEarnedQuizXp = Boolean(previousXpEvent);
  }
  const { error: saveError } = await adminClient.from("quiz_attempts").insert({
    user_id: user.id,
    quiz_id: quizId,
    score_percent: scorePercent,
    passed,
  });
  if (saveError) throw new HttpError(500, "Could not save your assessment result.");
  const incorrectQuestionIds = questions
    .filter((question) => answers[question.id]?.trim() !== formatCorrectAnswer(question.correct_answer))
    .map((question) => question.id);
  if (incorrectQuestionIds.length) {
    const { data: existingCards, error: existingCardsError } = await adminClient
      .from("revision_cards")
      .select("question_id")
      .eq("user_id", user.id)
      .in("question_id", incorrectQuestionIds);
    if (existingCardsError) throw new HttpError(500, "The result was saved but revision cards could not be loaded.");
    const existingIds = new Set((existingCards ?? []).map((card) => card.question_id));
    const newCards = incorrectQuestionIds
      .filter((questionId) => !existingIds.has(questionId))
      .map((questionId) => ({ user_id: user.id, question_id: questionId }));
    if (newCards.length) {
      const { error: revisionError } = await adminClient.from("revision_cards").insert(newCards);
      if (revisionError) throw new HttpError(500, "The result was saved but revision cards could not be recorded.");
    }
  }
  const review = questions.map((question) => {
    const correctAnswer = formatCorrectAnswer(question.correct_answer);
    return {
      questionId: question.id,
      correct: answers[question.id]?.trim() === correctAnswer,
      correctAnswer,
      explanation: question.explanation,
    };
  });
  let xpEarned = 0;
  if (passed && !previouslyEarnedQuizXp) {
    const { data: xpEvent, error: xpEventError } = await adminClient
      .from("xp_events")
      .select("amount")
      .eq("user_id", user.id)
      .eq("event_type", "quiz_passed")
      .eq("activity_key", quizId)
      .maybeSingle();
    if (xpEventError) throw new HttpError(500, "The quiz result was saved, but its XP reward could not be loaded.");
    xpEarned = xpEvent?.amount ?? 0;
  }
  res.json({
    scorePercent,
    passed,
    passPercent: passMark,
    xpEarned,
    completionPercent: await getCompletionPercent(user.id, dayNumber),
    review,
  });
}));

router.post("/progress/coding", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const { codingProblemId, code } = codingProgressBody.parse(req.body);

  const { data: exercise, error } = await adminClient
    .from("coding_problems")
    .select("id,day_number")
    .eq("id", codingProblemId)
    .eq("published", true)
    .maybeSingle();
  if (error) throw new HttpError(500, "Could not load the exercise.");
  if (!exercise) throw new HttpError(404, "Exercise not found.");
  const dayNumber = exercise.day_number;
  await requireUnlockedDay(user.id, dayNumber);
  await requirePublishedDay(dayNumber);

  const { data: testData, error: testError } = await adminClient
    .from("test_cases")
    .select("stdin,expected_stdout")
    .eq("coding_problem_id", exercise.id)
    .order("position");
  if (testError) throw new HttpError(500, "Could not load the exercise tests.");
  if (!testData?.length) throw new HttpError(503, "This exercise has no configured test cases.");
  const tests = hiddenTestSchema.safeParse(testData);
  if (!tests.success) throw new HttpError(500, "This exercise has invalid sandbox test data.");
  const passed = await passesHiddenTests(code, tests.data);
  const { error: attemptError } = await adminClient.from("coding_submissions").insert({
    user_id: user.id,
    coding_problem_id: exercise.id,
    source_code: code,
    passed,
  });
  if (attemptError) throw new HttpError(500, "Could not save your exercise attempt.");
  res.json({ passed, completionPercent: await getCompletionPercent(user.id, dayNumber) });
}));

router.post("/coding/:problemId/hint", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const problemId = uuidParam.parse(req.params.problemId);
  const { level } = hintRequestSchema.parse(req.body);
  const { data: problem, error } = await adminClient
    .from("coding_problems")
    .select("id,day_number,hint_nudge,hint_bigger,hint_solution")
    .eq("id", problemId)
    .eq("published", true)
    .maybeSingle();
  if (error) throw new HttpError(500, "Could not load this coding problem.");
  if (!problem) throw new HttpError(404, "Coding problem not found.");
  await requireUnlockedDay(user.id, problem.day_number);
  const hint = level === 1 ? problem.hint_nudge : level === 2 ? problem.hint_bigger : problem.hint_solution;
  if (!hint) throw new HttpError(404, "A hint has not been published for this problem yet.");

  const { data: charged, error: claimError } = await adminClient.rpc("claim_hint_credit", {
    requested_user: user.id,
    requested_problem: problem.id,
    requested_level: level,
  });
  if (claimError?.code === "P0001") throw new HttpError(409, claimError.message);
  if (claimError) throw new HttpError(500, "Could not record hint usage.");
  res.json({ level, hint, xpCost: charged ? 5 : 0 });
}));

router.get("/day/:dayNumber/mini-project", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const dayNumber = dayParam.parse(req.params.dayNumber);
  if (![5, 9, 14].includes(dayNumber)) throw new HttpError(404, "No mini project is published for this day.");
  await requireUnlockedDay(user.id, dayNumber);
  const { data: project, error } = await adminClient
    .from("mini_projects")
    .select("id,day_number,title,instructions,starter_code,test_cases")
    .eq("day_number", dayNumber)
    .eq("published", true)
    .maybeSingle();
  if (error) throw new HttpError(500, "Could not load this mini project.");
  if (!project) throw new HttpError(404, "No mini project is published for this day.");
  const tests = hiddenTestSchema.safeParse(project.test_cases);
  if (!tests.success) throw new HttpError(500, "This mini project has invalid visible test cases.");
  const { data: latest, error: submissionError } = await adminClient
    .from("mini_project_submissions")
    .select("passed,submitted_at")
    .eq("user_id", user.id)
    .eq("mini_project_id", project.id)
    .order("submitted_at", { ascending: false })
    .limit(1);
  if (submissionError) throw new HttpError(500, "Could not load mini project progress.");
  res.json({
    id: project.id,
    dayNumber: project.day_number,
    title: project.title,
    instructions: project.instructions,
    starterCode: project.starter_code,
    testCases: tests.data,
    passed: latest?.[0]?.passed ?? false,
  });
}));

router.post("/mini-projects/:projectId/submissions", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const projectId = uuidParam.parse(req.params.projectId);
  const { code } = miniProjectSubmissionBody.parse(req.body);
  const { data: project, error } = await adminClient
    .from("mini_projects")
    .select("id,day_number,test_cases")
    .eq("id", projectId)
    .eq("published", true)
    .maybeSingle();
  if (error) throw new HttpError(500, "Could not load this mini project.");
  if (!project) throw new HttpError(404, "Mini project not found.");
  await requireUnlockedDay(user.id, project.day_number);
  const tests = hiddenTestSchema.safeParse(project.test_cases);
  if (!tests.success) throw new HttpError(500, "This mini project has invalid test cases.");
  const passed = await passesHiddenTests(code, tests.data);
  const { data, error: saveError } = await adminClient
    .from("mini_project_submissions")
    .insert({
      user_id: user.id,
      mini_project_id: project.id,
      source_code: code,
      passed,
    })
    .select("id,passed,submitted_at")
    .single();
  if (saveError || !data) throw new HttpError(500, "Could not record your mini project submission.");
  res.status(201).json({ id: data.id, passed: data.passed, submittedAt: data.submitted_at });
}));

router.get("/exams/final/eligibility", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const [unlocked, publishedDays] = await Promise.all([
    isDayUnlocked(user.id, EXAM_DAY),
    getPublishedDays(),
  ]);
  const titles = new Map(publishedDays.map((day) => [day.dayNumber, day.title]));
  const progress = await Promise.all(
    Array.from({ length: LEARNING_DAYS }, async (_, index) => {
      const dayNumber = index + 1;
      return {
        dayNumber,
        title: titles.get(dayNumber) ?? `Day ${dayNumber}`,
        completionPercent: await getCompletionPercent(user.id, dayNumber),
      };
    }),
  );
  const completedDays = progress.filter((day) => day.completionPercent === 100).length;
  const remainingDays = progress.filter((day) => day.completionPercent < 100);
  res.json({
    eligible: unlocked,
    completedDays,
    totalDays: LEARNING_DAYS,
    remainingProgressPercent: 100 - Math.floor(
      progress.reduce((sum, day) => sum + day.completionPercent, 0) / LEARNING_DAYS,
    ),
    remainingDays,
  });
}));

router.post("/exams/final/start", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  if (!(await isDayUnlocked(user.id, EXAM_DAY))) {
    throw new HttpError(403, `Complete Days 1–${LEARNING_DAYS} before starting the final exam.`);
  }
  const { data, error } = await adminClient.rpc("start_final_exam", { requested_user: user.id });
  if (error) {
    if (error.code === "42501") throw new HttpError(403, `Complete Days 1–${LEARNING_DAYS} before starting the final exam.`);
    if (error.code === "23505") throw new HttpError(409, "Your one allowed exam attempt has already started.");
    if (error.code === "P0001") throw new HttpError(503, "The exam is not available until its question bank is fully published.");
    throw new HttpError(500, "Could not start the final exam.");
  }
  const attempt = data as { id: string };
  res.status(201).json(await getExamPayload(user.id, attempt.id));
}));

router.get("/exams/final/current", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const { data: attempt, error } = await adminClient
    .from("exam_attempts")
    .select("id,state,ends_at")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw new HttpError(500, "Could not load your exam status.");
  if (!attempt) {
    res.json({ attempt: null });
    return;
  }
  if (attempt.state === "in_progress" && Date.now() >= Date.parse(attempt.ends_at)) {
    await finalizeExam(attempt.id, user.id, false);
  } else if (attempt.state === "grading") {
    await finalizeExam(attempt.id, user.id, false);
  }
  res.json({ attempt: await getExamPayload(user.id, attempt.id) });
}));

router.put("/exams/final/:attemptId/answers", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const attemptId = uuidParam.parse(req.params.attemptId);
  const { questionId, answer } = answerBody.parse(req.body);
  const { data: attempt, error: attemptError } = await adminClient
    .from("exam_attempts")
    .select("state,ends_at")
    .eq("id", attemptId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (attemptError) throw new HttpError(500, "Could not verify the exam session.");
  if (!attempt) throw new HttpError(404, "Exam attempt not found.");
  if (attempt.state !== "in_progress" || Date.now() >= Date.parse(attempt.ends_at)) {
    throw new HttpError(409, "The exam is no longer accepting answers.");
  }

  const { error } = await adminClient.rpc("save_exam_response", {
    requested_attempt: attemptId,
    requested_user: user.id,
    requested_question: questionId,
    submitted_answer: answer,
  });
  if (error) {
    if (error.code === "P0002") throw new HttpError(404, "Exam attempt not found.");
    if (error.code === "P0001") throw new HttpError(409, "The exam is no longer accepting answers.");
    if (error.code === "23503") throw new HttpError(400, "That question is not part of this exam.");
    throw new HttpError(500, "Could not save your answer.");
  }
  res.json({ saved: true });
}));

router.post("/exams/final/:attemptId/submit", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const attemptId = uuidParam.parse(req.params.attemptId);
  await finalizeExam(attemptId, user.id, true);
  res.json({ attempt: await getExamPayload(user.id, attemptId) });
}));

export async function submitExpiredExams() {
  const { data: attempts, error } = await adminClient
    .from("exam_attempts")
    .select("id,user_id")
    .in("state", ["in_progress", "grading"])
    .lte("ends_at", new Date().toISOString())
    .limit(50);
  if (error) {
    console.error("Could not find expired exams for auto-submission", error);
    return;
  }
  for (const attempt of attempts ?? []) {
    try {
      await finalizeExam(attempt.id, attempt.user_id, false);
    } catch (error) {
      console.error(`Could not auto-submit exam ${attempt.id}`, error);
    }
  }
}
