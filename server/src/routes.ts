import { Router } from "express";
import { z } from "zod";
import type { CourseDayDetail, ExamAttempt, ExamQuestion, ExamResultDetails } from "@python-mastery/contracts";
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
import { adminClient } from "./supabase.js";

export const router = Router();
router.use(requireUser);

const hiddenTestSchema = z.array(z.object({
  stdin: z.string(),
  expected_stdout: z.string(),
})).min(1);
const dayParam = z.coerce.number().int().min(1).max(15);
const uuidParam = z.string().uuid();
const answerBody = z.object({
  questionId: uuidParam,
  answer: z.string().max(20_000),
});
const sectionProgressBody = z.object({ sectionId: uuidParam }).strict();
const learningHeartbeatBody = z.object({
  sessionId: uuidParam,
  dayNumber: z.number().int().min(1).max(14).nullable().optional(),
}).strict();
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
      .filter((day) => day.dayNumber < 15)
      .map(async (day) => ({
        ...day,
        unlocked: await isDayUnlocked(user.id, day.dayNumber),
        completionPercent: await getCompletionPercent(user.id, day.dayNumber),
      })),
  );
  const examUnlocked = await isDayUnlocked(user.id, 15);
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
    Array.from({ length: 14 }, async (_, index) => {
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
  const examUnlocked = await isDayUnlocked(user.id, 15);
  const examStatus = examResult.data
    ? examResult.data.state === "submitted"
      ? examResult.data.passed ? "passed" : "failed"
      : examResult.data.state
    : examUnlocked ? "available" : "locked";

  res.json({
    currentDay,
    currentDayCompletionPercent: currentDay === null ? null : completionByDay.get(currentDay) ?? 0,
    completedDays: [...completionByDay.values()].filter((percent) => percent === 100).length,
    courseProgressPercent: Math.floor([...completionByDay.values()].reduce((total, percent) => total + percent, 0) / 14),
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

router.post("/learning-time/heartbeat", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const { sessionId, dayNumber } = learningHeartbeatBody.parse(req.body);
  const { data, error } = await adminClient.rpc("record_learning_heartbeat", {
    requested_session: sessionId,
    requested_user: user.id,
    requested_day: dayNumber ?? null,
  });
  if (error) throw new HttpError(500, "Could not record learning time.");
  res.json({ activeSeconds: data });
}));

router.post("/practice/submissions", asyncRoute(async (req, res) => {
  const user = currentUser(req);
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
  if (dayNumber === 15) throw new HttpError(404, "The final exam is not a course day.");

  const [{ data: day, error: dayError }, { data: lessons, error: lessonsError }, { data: exercises, error: exercisesError }] =
    await Promise.all([
      adminClient.from("days").select("day_number,title,summary").eq("day_number", dayNumber).eq("published", true).maybeSingle(),
      adminClient.from("lessons").select("id").eq("day_number", dayNumber).eq("published", true),
      adminClient.from("coding_problems").select("id,title,prompt,starter_code,position").eq("day_number", dayNumber).eq("published", true).order("position"),
    ]);

  if (dayError || lessonsError || exercisesError) throw new HttpError(500, "Could not load this day's content.");
  if (!day) throw new HttpError(404, "Day not found.");

  const lessonIds = (lessons ?? []).map((lesson) => lesson.id);
  const { data: sections, error: sectionsError } = lessonIds.length
    ? await adminClient
      .from("lesson_sections")
      .select("id,title,body,position")
      .in("lesson_id", lessonIds)
      .eq("published", true)
      .order("position")
    : { data: [], error: null };
  if (sectionsError) throw new HttpError(500, "Could not load this day's lesson sections.");

  const [{ data: sectionProgress, error: sectionProgressError }, { data: submissions, error: submissionsError }] =
    await Promise.all([
      adminClient.from("user_section_progress").select("section_id").eq("user_id", user.id),
      adminClient.from("coding_submissions").select("coding_problem_id,passed").eq("user_id", user.id).eq("passed", true),
    ]);
  if (sectionProgressError || submissionsError) throw new HttpError(500, "Could not load activity progress.");
  const completedSections = new Set((sectionProgress ?? []).map((item) => item.section_id));
  const passedProblems = new Set((submissions ?? []).map((item) => item.coding_problem_id));
  const progress = await getCompletionPercent(user.id, dayNumber);

  const payload: CourseDayDetail = {
    dayNumber: day.day_number,
    title: day.title,
    summary: day.summary,
    unlocked: true,
    completionPercent: progress,
    sections: (sections ?? []).map((section) => ({
      id: section.id,
      title: section.title,
      body: section.body,
      position: section.position,
      read: completedSections.has(section.id),
    })),
    exercises: (exercises ?? []).map((exercise) => ({
      id: exercise.id,
      title: exercise.title,
      prompt: exercise.prompt,
      starterCode: exercise.starter_code,
      position: exercise.position,
      passed: passedProblems.has(exercise.id),
    })),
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

router.get("/day/:dayNumber/assessments", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const dayNumber = dayParam.parse(req.params.dayNumber);
  await requireUnlockedDay(user.id, dayNumber);
  const { data: assessments, error: assessmentError } = await adminClient
    .from("quizzes")
    .select("id,quiz_type,title,pass_percent")
    .eq("day_number", dayNumber)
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
  if (questionError) throw new HttpError(500, "Could not load assessment questions.");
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
    return {
      id: assessment.id,
      type: assessment.quiz_type,
      title: assessment.title,
      passPercent: getAssessmentPassMark(assessment.quiz_type, assessment.pass_percent),
      questions: assessmentQuestions,
    };
  });
  res.json({ assessments: assessmentsWithQuestions });
}));

router.post("/progress/quiz/answer", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const { quizId, questionId, answer } = quizAnswerBody.parse(req.body);
  const { data: assessment, error: assessmentError } = await adminClient
    .from("quizzes")
    .select("id,day_number")
    .eq("id", quizId)
    .eq("published", true)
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
    .select("id,quiz_type,pass_percent,day_number")
    .eq("id", quizId)
    .eq("published", true)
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
  const { error: saveError } = await adminClient.from("quiz_attempts").insert({
    user_id: user.id,
    quiz_id: quizId,
    score_percent: scorePercent,
    passed,
  });
  if (saveError) throw new HttpError(500, "Could not save your assessment result.");
  const review = questions.map((question) => {
    const correctAnswer = formatCorrectAnswer(question.correct_answer);
    return {
      questionId: question.id,
      correct: answers[question.id]?.trim() === correctAnswer,
      correctAnswer,
      explanation: question.explanation,
    };
  });
  res.json({
    scorePercent,
    passed,
    passPercent: passMark,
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

router.get("/exams/final/eligibility", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const [unlocked, publishedDays] = await Promise.all([
    isDayUnlocked(user.id, 15),
    getPublishedDays(),
  ]);
  const titles = new Map(publishedDays.map((day) => [day.dayNumber, day.title]));
  const progress = await Promise.all(
    Array.from({ length: 14 }, async (_, index) => {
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
    totalDays: 14,
    remainingProgressPercent: 100 - Math.floor(
      progress.reduce((sum, day) => sum + day.completionPercent, 0) / 14,
    ),
    remainingDays,
  });
}));

router.post("/exams/final/start", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  if (!(await isDayUnlocked(user.id, 15))) {
    throw new HttpError(403, "Complete Days 1–14 before starting the final exam.");
  }
  const { data, error } = await adminClient.rpc("start_final_exam", { requested_user: user.id });
  if (error) {
    if (error.code === "42501") throw new HttpError(403, "Complete Days 1–14 before starting the final exam.");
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
