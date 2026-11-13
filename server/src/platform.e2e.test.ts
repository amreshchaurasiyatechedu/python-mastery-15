import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { EXAM_DAY, LEARNING_DAYS } from "@python-mastery/contracts";
import dotenv from "dotenv";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

dotenv.config({ path: fileURLToPath(new URL("../.env", import.meta.url)) });
dotenv.config({ path: fileURLToPath(new URL("../../.env", import.meta.url)) });

const requiredEnvironment = [
  "E2E_DEDICATED_SUPABASE_PROJECT",
  "E2E_SUPABASE_URL",
  "E2E_SUPABASE_ANON_KEY",
  "E2E_SUPABASE_SERVICE_ROLE_KEY",
  "E2E_JUDGE0_URL",
] as const;
const missingEnvironment = requiredEnvironment.filter((name) => !process.env[name]);
const mutatingSuiteEnabled = process.env.E2E_DEDICATED_SUPABASE_PROJECT === "YES";

interface Account {
  id: string;
  email: string;
  accessToken: string;
}

interface ExamQuestionPayload {
  id: string;
  category: string;
  prompt: string;
  options: string[] | null;
  points: number;
}

async function assertDatabaseResult<T>(
  result: PromiseLike<{ data: T | null; error: { message: string } | null }>
    | { data: T | null; error: { message: string } | null },
  operation: string,
): Promise<NonNullable<T>> {
  const resolved = await result;
  if (resolved.error) throw new Error(`${operation}: ${resolved.error.message}`);
  assert.notEqual(resolved.data, null, `${operation} returned no data`);
  return resolved.data as NonNullable<T>;
}

async function createAccount(
  service: SupabaseClient,
  url: string,
  anonKey: string,
): Promise<Account> {
  const email = `python-mastery-e2e-${randomUUID()}@example.test`;
  const password = `Aa1!${randomBytes(24).toString("base64url")}`;
  const { data: created, error: createError } = await service.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: "E2E Learner" },
  });
  if (createError || !created.user) {
    throw new Error(`Could not create disposable integration account: ${createError?.message ?? "missing user"}`);
  }

  const browserClient = createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: signedIn, error: signInError } = await browserClient.auth.signInWithPassword({ email, password });
  if (signInError || !signedIn.session) {
    await service.auth.admin.deleteUser(created.user.id);
    throw new Error(`Could not authenticate disposable integration account: ${signInError?.message ?? "missing session"}`);
  }

  return { id: created.user.id, email, accessToken: signedIn.session.access_token };
}

async function requestJson<T>(
  baseUrl: string,
  account: Account,
  path: string,
  method = "GET",
  body?: unknown,
): Promise<{ status: number; payload: T }> {
  const response = await fetch(`${baseUrl}/api${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${account.accessToken}`,
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const payload = await response.json() as T;
  return { status: response.status, payload };
}

async function requireSeededDay(service: SupabaseClient, dayNumber: number) {
  const { data: day, error: dayError } = await service.from("days")
    .select("day_number,is_checkpoint,curriculum_version")
    .eq("day_number", dayNumber).eq("published", true).eq("curriculum_version", 2).maybeSingle();
  if (dayError) throw new Error(`Could not inspect Day ${dayNumber}: ${dayError.message}`);
  assert.ok(day, `Published curriculum-v2 Day ${dayNumber} is required`);
  const lessons = await assertDatabaseResult(
    await service.from("lessons").select("id")
      .eq("day_number", dayNumber).eq("curriculum_version", 2).eq("published", true),
    `Could not inspect Day ${dayNumber} lessons`,
  );
  const lessonIds = lessons.map((lesson) => lesson.id);
  const [sections, examples, challenges, quizzes, assignments] = await Promise.all([
    lessonIds.length
      ? assertDatabaseResult(
        service.from("lesson_sections").select("id").in("lesson_id", lessonIds).eq("published", true),
        `Could not inspect Day ${dayNumber} theory`,
      )
      : Promise.resolve([]),
    assertDatabaseResult(
      service.from("course_day_examples").select("id")
        .eq("day_number", dayNumber).eq("curriculum_version", 2),
      `Could not inspect Day ${dayNumber} examples`,
    ),
    assertDatabaseResult(
      service.from("course_day_challenges").select("id")
        .eq("day_number", dayNumber).eq("curriculum_version", 2),
      `Could not inspect Day ${dayNumber} challenges`,
    ),
    assertDatabaseResult(
      service.from("quizzes").select("id,quiz_type")
        .eq("day_number", dayNumber).eq("curriculum_version", 2).eq("published", true),
      `Could not inspect Day ${dayNumber} assessments`,
    ),
    assertDatabaseResult(
      service.from("lesson_assignments").select("id")
        .eq("day_number", dayNumber).eq("curriculum_version", 2).eq("published", true),
      `Could not inspect Day ${dayNumber} assignment`,
    ),
  ]);
  assert.equal(day.curriculum_version, 2);
  if (day.is_checkpoint) {
    assert.equal(sections.length, 0, `Checkpoint Day ${dayNumber} must not add theory`);
  } else {
    assert.ok(sections.length >= 4 && sections.length <= 5, `Day ${dayNumber} needs four or five theory sections`);
  }
  assert.ok(examples.length > 0, `Day ${dayNumber} needs a linked example`);
  assert.equal(challenges.length, 3, `Day ${dayNumber} needs exactly three challenges`);
  assert.equal(assignments.length, 1, `Day ${dayNumber} needs one published assignment`);

  const quizzesByType = new Map(quizzes.map((quiz) => [quiz.quiz_type, quiz.id]));
  const expectedQuizTypes = dayNumber === 1 ? ["quiz", "day_test"] : ["warmup", "quiz", "day_test"];
  assert.deepEqual(new Set(quizzesByType.keys()), new Set(expectedQuizTypes));
  const questionRows = await assertDatabaseResult(
    await service.from("questions").select("quiz_id")
      .in("quiz_id", quizzes.map((quiz) => quiz.id)).eq("published", true),
    `Could not inspect Day ${dayNumber} assessment questions`,
  );
  for (const [quizType, quizId] of quizzesByType) {
    const expectedCount = quizType === "quiz"
      ? 10
      : quizType === "warmup"
        ? 5
        : [11, 20, 29].includes(dayNumber)
          ? dayNumber === 29 ? 50 : 25
          : 5;
    assert.equal(
      questionRows.filter((question) => question.quiz_id === quizId).length,
      expectedCount,
      `Day ${dayNumber} ${quizType} must contain ${expectedCount} questions`,
    );
  }
  return { sections, examples, challenges, quizzes, assignments };
}

async function completeDayWithTrustedFixture(
  service: SupabaseClient,
  userId: string,
  dayNumber: number,
) {
  const activities = await requireSeededDay(service, dayNumber);
  const sectionRows = activities.sections.map(({ id }) => ({ user_id: userId, section_id: id }));
  const quizRows = activities.quizzes.map(({ id }) => ({
    user_id: userId,
    quiz_id: id,
    score_percent: 100,
    passed: true,
  }));
  const exampleRows = activities.examples.map(({ id }) => ({
    user_id: userId,
    course_day_example_id: id,
  }));
  const challengeRows = activities.challenges.map(({ id }) => ({
    user_id: userId,
    course_day_challenge_id: id,
    source_code: "print('trusted integration fixture')",
    passed: true,
  }));
  const assignmentRows = activities.assignments.map(({ id }) => ({
    user_id: userId,
    assignment_id: id,
    response: "Trusted integration fixture submission.",
  }));
  const [{ error: sectionsError }, { error: examplesError }, { error: quizzesError },
    { error: challengesError }, { error: assignmentsError }] = await Promise.all([
    sectionRows.length
      ? service.from("user_section_progress").upsert(sectionRows)
      : Promise.resolve({ error: null }),
    service.from("user_course_example_progress").upsert(exampleRows),
    service.from("quiz_attempts").upsert(quizRows),
    service.from("course_challenge_submissions").insert(challengeRows),
    service.from("user_assignment_submissions").upsert(assignmentRows),
  ]);
  if (sectionsError || examplesError || quizzesError || challengesError || assignmentsError) {
    throw new Error(
      `Could not prepare Day ${dayNumber} test activities: ${
        sectionsError?.message ?? examplesError?.message ?? quizzesError?.message ??
        challengesError?.message ?? assignmentsError?.message
      }`,
    );
  }
}

function answerText(answer: unknown) {
  return typeof answer === "string" ? answer : JSON.stringify(answer);
}

async function createExamQuestionBank(service: SupabaseClient) {
  const questionRows = [
    ...Array.from({ length: 20 }, (_, index) => ({ category: "mcq", prompt: `E2E MCQ ${index}`, options: ["A", "B", "C", "D"], correct_answer: "A", published: true })),
    ...Array.from({ length: 10 }, (_, index) => ({ category: "variables", prompt: `E2E variables ${index}`, options: ["A", "B", "C", "D"], correct_answer: "A", published: true })),
    ...Array.from({ length: 10 }, (_, index) => ({ category: "collections", prompt: `E2E collections ${index}`, options: ["A", "B", "C", "D"], correct_answer: "A", published: true })),
    ...Array.from({ length: 5 }, (_, index) => ({ category: "logic", prompt: `E2E logic ${index}`, options: ["A", "B", "C", "D"], correct_answer: "A", published: true })),
    ...Array.from({ length: 2 }, (_, index) => ({ category: "coding", prompt: `E2E coding ${index}`, options: null, correct_answer: null, published: true })),
  ];
  const questions = await assertDatabaseResult(
    await service.from("exam_questions").insert(questionRows).select("id,category"),
    "Could not create temporary exam questions",
  );
  const codingRows = questions
    .filter((question) => question.category === "coding")
    .map(({ id }) => ({ exam_question_id: id, stdin: "", expected_stdout: "done", position: 1 }));
  const cases = await service.from("test_cases").insert(codingRows).select("id");
  if (cases.error) {
    const cleanup = await service.from("exam_questions").delete().in("id", questions.map((question) => question.id));
    if (cleanup.error) {
      throw new Error(
        `Could not create temporary hidden tests (${cases.error.message}) or clean up exam questions (${cleanup.error.message})`,
      );
    }
    throw new Error(`Could not create temporary hidden tests: ${cases.error.message}`);
  }
  return {
    questionIds: questions.map((question) => question.id),
    testCaseIds: (cases.data ?? []).map((row) => row.id),
  };
}

async function completeExam(
  service: SupabaseClient,
  baseUrl: string,
  account: Account,
  expectPass: boolean,
) {
  const start = await requestJson<{ id: string; questions: ExamQuestionPayload[] }>(
    baseUrl, account, "/exams/final/start", "POST", {},
  );
  assert.equal(start.status, 201, "Eligible learner should be able to start one exam attempt");
  assert.equal(start.payload.questions.length, 47);
  assert.equal(start.payload.questions.reduce((total, question) => total + question.points, 0), 100);
  assert.ok(start.payload.questions.every((question) => !("correctAnswer" in question)), "Exam start must not reveal answer keys");

  const questionIds = start.payload.questions.map((question) => question.id);
  const correctAnswers = await assertDatabaseResult(
    await service.from("exam_questions").select("id,correct_answer").in("id", questionIds),
    "Could not inspect temporary exam answers",
  );
  const answerById = new Map(correctAnswers.map((question) => [question.id, answerText(question.correct_answer)]));
  for (const question of start.payload.questions) {
    if (question.category === "coding") continue;
    const correctAnswer = answerById.get(question.id);
    assert.ok(correctAnswer, `Exam question ${question.id} must have a correct answer`);
    const answer = expectPass
      ? correctAnswer
      : question.options?.find((option) => option !== correctAnswer);
    assert.ok(answer, `Exam question ${question.id} must have an incorrect answer choice`);
    const saved = await requestJson(
      baseUrl,
      account,
      `/exams/final/${start.payload.id}/answers`,
      "PUT",
      { questionId: question.id, answer },
    );
    assert.equal(saved.status, 200);
  }

  const submitted = await requestJson<{
    attempt: {
      state: string;
      score: number;
      passed: boolean;
      certificateId: string | null;
      resultDetails: { sections: Array<{ totalPoints: number; earnedPoints: number }> };
      review: Array<{ category: string; correct: boolean }>;
    };
  }>(baseUrl, account, `/exams/final/${start.payload.id}/submit`, "POST", {});
  assert.equal(submitted.status, 200);
  assert.equal(submitted.payload.attempt.state, "submitted");
  assert.equal(submitted.payload.attempt.passed, expectPass);
  assert.equal(
    submitted.payload.attempt.resultDetails.sections.reduce((sum, section) => sum + section.totalPoints, 0),
    100,
  );
  assert.equal(
    submitted.payload.attempt.resultDetails.sections.reduce((sum, section) => sum + section.earnedPoints, 0),
    submitted.payload.attempt.score,
  );
  assert.deepEqual(
    submitted.payload.attempt.resultDetails.sections.map((section) => section.totalPoints),
    [20, 20, 20, 20, 20],
  );
  assert.equal(submitted.payload.attempt.review.length, 47);
  assert.equal(
    submitted.payload.attempt.review.filter((item) => item.category !== "coding" && item.correct).length,
    expectPass ? 45 : 0,
  );
  assert.equal(
    submitted.payload.attempt.review.filter((item) => item.category === "coding" && item.correct).length,
    0,
  );
  assert.equal(submitted.payload.attempt.score, expectPass ? 80 : 0);
  assert.equal(Boolean(submitted.payload.attempt.certificateId), expectPass);
  return submitted.payload.attempt.certificateId;
}

test("course unlocks, final exam grading, and pass-only certificates work end to end", {
  skip: missingEnvironment.length
    ? `Set up a dedicated Supabase/Judge0 integration environment (missing: ${missingEnvironment.join(", ")})`
    : !mutatingSuiteEnabled
      ? "Set E2E_DEDICATED_SUPABASE_PROJECT=YES only for a disposable Supabase project"
      : false,
}, async () => {
  const supabaseUrl = process.env.E2E_SUPABASE_URL!;
  const anonKey = process.env.E2E_SUPABASE_ANON_KEY!;
  const serviceKey = process.env.E2E_SUPABASE_SERVICE_ROLE_KEY!;
  process.env.SUPABASE_URL = supabaseUrl;
  process.env.SUPABASE_ANON_KEY = anonKey;
  process.env.SUPABASE_SERVICE_ROLE_KEY = serviceKey;
  process.env.API_PORT = "3001";
  process.env.WEB_ORIGIN = "http://localhost:5173";
  process.env.JUDGE0_URL = process.env.E2E_JUDGE0_URL!;
  process.env.JUDGE0_API_KEY = process.env.E2E_JUDGE0_API_KEY ?? "";
  process.env.JUDGE0_RAPIDAPI_HOST = process.env.E2E_JUDGE0_RAPIDAPI_HOST ?? "";

  const service = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const accounts: Account[] = [];
  let temporaryBank: Awaited<ReturnType<typeof createExamQuestionBank>> | null = null;
  let listener: import("node:http").Server | null = null;
  try {
    const { app } = await import("./app.js");
    listener = app.listen(0, "127.0.0.1");
    await new Promise<void>((resolve, reject) => {
      listener!.once("listening", resolve);
      listener!.once("error", reject);
    });
    const address = listener.address();
    assert.ok(address && typeof address !== "string");
    const baseUrl = `http://127.0.0.1:${address.port}`;

    const days = await assertDatabaseResult(
      await service.from("days").select("day_number").eq("published", true)
        .eq("curriculum_version", 2).order("day_number"),
      "Could not inspect published days",
    );
    assert.deepEqual(days.map(({ day_number }) => day_number), Array.from({ length: LEARNING_DAYS }, (_, index) => index + 1),
      `The integration database must have all ${LEARNING_DAYS} published course days`);

    const learner = await createAccount(service, supabaseUrl, anonKey);
    accounts.push(learner);
    const initialRoadmap = await requestJson<{ days: Array<{ dayNumber: number; unlocked: boolean }>; examAvailable?: boolean }>(
      baseUrl, learner, "/roadmap",
    );
    assert.equal(initialRoadmap.status, 200);
    assert.equal(initialRoadmap.payload.days.find((day) => day.dayNumber === 1)?.unlocked, true);
    assert.equal(initialRoadmap.payload.days.find((day) => day.dayNumber === 2)?.unlocked, false);
    assert.equal("examAvailable" in initialRoadmap.payload, false);
    assert.equal((await requestJson(baseUrl, learner, "/day/2")).status, 403);
    assert.equal((await requestJson(baseUrl, learner, `/day/${EXAM_DAY}`)).status, 403);
    assert.equal((await requestJson(baseUrl, learner, "/exams/final/start", "POST", {})).status, 403);
    const initialEligibility = await requestJson<{ eligible: boolean }>(baseUrl, learner, "/exams/final/eligibility");
    assert.equal(initialEligibility.payload.eligible, false);

    const dayOne = await requestJson<{
      sections: Array<{ id: string }>;
      exercises: Array<{ id: string; title: string }>;
      examples: Array<{ id: string }>;
      assignment: { id: string };
    }>(baseUrl, learner, "/day/1");
    assert.equal(dayOne.status, 200);
    const assessments = await requestJson<{
      assessments: Array<{ id: string; type: "warmup" | "quiz" | "day_test"; questions: Array<{ id: string }> }>;
    }>(baseUrl, learner, "/day/1/assessments");
    assert.equal(assessments.status, 200);
    const quiz = assessments.payload.assessments.find((assessment) => assessment.type === "quiz");
    assert.ok(quiz);

    const forgedProgressRequests: Array<{ path: string; body: Record<string, unknown> }> = [
      { path: "/progress/section", body: { sectionId: dayOne.payload.sections[0]?.id, completionPercent: 100 } },
      { path: "/progress/example", body: { exampleId: dayOne.payload.examples[0]?.id, completionPercent: 100 } },
      { path: "/progress/course-challenge", body: { challengeId: dayOne.payload.exercises[0]?.id, code: "print('x')", completionPercent: 100 } },
      { path: "/progress/quiz", body: { quizId: quiz.id, answers: {}, completionPercent: 100 } },
      { path: "/progress/assignment", body: { assignmentId: dayOne.payload.assignment.id, response: "forged", completionPercent: 100 } },
    ];
    for (const { path, body } of forgedProgressRequests) {
      const forged = await requestJson<{ error?: string }>(baseUrl, learner, path, "POST", body);
      assert.equal(forged.status, 400, `${path} must reject a client-supplied completion percentage`);
    }

    for (const section of dayOne.payload.sections) {
      const read = await requestJson(baseUrl, learner, "/progress/section", "POST", { sectionId: section.id });
      assert.equal(read.status, 200);
    }
    const theoryOnly = await requestJson<{ completionPercent: number }>(baseUrl, learner, "/day/1");
    assert.ok(theoryOnly.payload.completionPercent < 100);
    assert.equal((await requestJson(baseUrl, learner, "/day/2")).status, 403,
      "Reading all Day 1 theory alone must not unlock Day 2");

    for (const assessment of assessments.payload.assessments) {
      const questions = await assertDatabaseResult(
        await service.from("questions").select("id,correct_answer").eq("quiz_id", assessment.id).eq("published", true),
        `Could not inspect Day 1 ${assessment.type} answers`,
      );
      const answers = Object.fromEntries(questions.map((question) => [question.id, answerText(question.correct_answer)]));
      const result = await requestJson<{ passed: boolean; scorePercent: number }>(
        baseUrl, learner, "/progress/quiz", "POST", { quizId: assessment.id, answers },
      );
      assert.equal(result.status, 200);
      assert.equal(result.payload.passed, true);
      assert.equal(result.payload.scorePercent, 100);
    }
    assert.deepEqual(
      new Set(assessments.payload.assessments.map((assessment) => assessment.type)),
      new Set(["quiz", "day_test"]),
    );

    const challengeLinks = await assertDatabaseResult(
      await service.from("course_day_challenges").select("id,practice_problem_id")
        .in("id", dayOne.payload.exercises.map((exercise) => exercise.id)),
      "Could not inspect Day 1 challenge links",
    );
    const referenceSolutions = await assertDatabaseResult(
      await service.from("practice_problems").select("id,reference_solution")
        .in("id", challengeLinks.map((challenge) => challenge.practice_problem_id)),
      "Could not inspect Day 1 reference solutions",
    );
    const solutionByProblemId = new Map(referenceSolutions.map((problem) => [problem.id, problem.reference_solution]));
    assert.equal(dayOne.payload.exercises.length, 3, "Day 1 must expose all three curriculum challenges");
    for (const exercise of dayOne.payload.exercises) {
      const challenge = challengeLinks.find((item) => item.id === exercise.id);
      assert.ok(challenge, `Day 1 challenge "${exercise.title}" must have a linked practice problem`);
      const code = solutionByProblemId.get(challenge.practice_problem_id);
      assert.ok(code, `Day 1 challenge "${exercise.title}" must have a server-side reference solution`);
      const result = await requestJson<{ passed: boolean }>(
        baseUrl, learner, "/progress/course-challenge", "POST", { challengeId: exercise.id, code },
      );
      assert.equal(result.status, 200);
      assert.equal(result.payload.passed, true, `Day 1 coding challenge "${exercise.title}" should pass the sandbox`);
    }
    for (const example of dayOne.payload.examples) {
      const result = await requestJson(baseUrl, learner, "/progress/example", "POST", { exampleId: example.id });
      assert.equal(result.status, 200);
    }
    const assignment = await requestJson(baseUrl, learner, "/progress/assignment", "POST", {
      assignmentId: dayOne.payload.assignment.id,
      response: "Completed the trusted end-to-end assignment fixture.",
    });
    assert.equal(assignment.status, 200);
    const completedDayOne = await requestJson<{ completionPercent: number }>(baseUrl, learner, "/day/1");
    assert.equal(completedDayOne.payload.completionPercent, 100);
    assert.equal((await requestJson(baseUrl, learner, "/day/2")).status, 200);
    const afterDayOne = await requestJson<{ days: Array<{ dayNumber: number; unlocked: boolean }>; examAvailable?: boolean }>(
      baseUrl, learner, "/roadmap",
    );
    assert.equal(afterDayOne.payload.days.find((day) => day.dayNumber === 3)?.unlocked, false);
    assert.equal("examAvailable" in afterDayOne.payload, false);

    for (let dayNumber = 2; dayNumber <= LEARNING_DAYS; dayNumber += 1) {
      assert.equal((await requestJson(baseUrl, learner, `/day/${dayNumber}`)).status, 200);
      if (dayNumber < LEARNING_DAYS) {
        assert.equal((await requestJson(baseUrl, learner, `/day/${dayNumber + 1}`)).status, 403);
      }
      await completeDayWithTrustedFixture(service, learner.id, dayNumber);
      assert.equal(
        await assertDatabaseResult(
          await service.rpc("day_completion_percent", { requested_user: learner.id, requested_day: dayNumber }),
          `Could not verify Day ${dayNumber} completion`,
        ),
        100,
      );
      if (dayNumber < LEARNING_DAYS) {
        assert.equal((await requestJson(baseUrl, learner, `/day/${dayNumber + 1}`)).status, 200);
      }
    }

    const eligible = await requestJson<{ eligible: boolean; completedDays: number }>(
      baseUrl, learner, "/exams/final/eligibility",
    );
    assert.equal(eligible.payload.eligible, true);
    assert.equal(eligible.payload.completedDays, LEARNING_DAYS);
    assert.equal((await requestJson(baseUrl, learner, `/day/${EXAM_DAY}`)).status, 404);
    const roadmapWithExam = await requestJson<{ examAvailable?: boolean }>(baseUrl, learner, "/roadmap");
    assert.equal(roadmapWithExam.payload.examAvailable, true);
    const dashboardBeforeExam = await requestJson<{ certificateId: string | null }>(baseUrl, learner, "/dashboard");
    assert.equal(dashboardBeforeExam.payload.certificateId, null);

    const failingLearner = await createAccount(service, supabaseUrl, anonKey);
    accounts.push(failingLearner);
    for (let dayNumber = 1; dayNumber <= LEARNING_DAYS; dayNumber += 1) {
      await completeDayWithTrustedFixture(service, failingLearner.id, dayNumber);
    }

    temporaryBank = await createExamQuestionBank(service);
    const failedCertificate = await completeExam(service, baseUrl, failingLearner, false);
    assert.equal(failedCertificate, null, "A failing exam must not issue a certificate");
    const failedCertificates = await service.from("certificates").select("id").eq("user_id", failingLearner.id);
    if (failedCertificates.error) throw new Error(failedCertificates.error.message);
    assert.equal(failedCertificates.data?.length, 0);

    const certificateId = await completeExam(service, baseUrl, learner, true);
    assert.ok(certificateId, "A passing exam must issue a certificate");
    const verification = await fetch(`${baseUrl}/api/verify/${certificateId}`);
    assert.equal(verification.status, 200);
    const verificationResult = await verification.json() as { verified: boolean; score: number };
    assert.equal(verificationResult.verified, true);
    assert.equal(verificationResult.score, 80);
  } finally {
    const cleanupErrors: string[] = [];
    if (listener) {
      try {
        await new Promise<void>((resolve, reject) => listener!.close((error) => error ? reject(error) : resolve()));
      } catch (error) {
        cleanupErrors.push(error instanceof Error ? error.message : String(error));
      }
    }
    for (const account of accounts) {
      const { error } = await service.auth.admin.deleteUser(account.id);
      if (error) cleanupErrors.push(`Could not delete disposable account ${account.id}: ${error.message}`);
    }
    if (temporaryBank) {
      if (temporaryBank.testCaseIds.length) {
        const { error } = await service.from("test_cases").delete().in("id", temporaryBank.testCaseIds);
        if (error) cleanupErrors.push(`Could not remove temporary exam tests: ${error.message}`);
      }
      if (temporaryBank.questionIds.length) {
        const { error } = await service.from("exam_questions").delete().in("id", temporaryBank.questionIds);
        if (error) cleanupErrors.push(`Could not remove temporary exam questions: ${error.message}`);
      }
    }
    if (cleanupErrors.length) throw new Error(`End-to-end cleanup failed:\n${cleanupErrors.join("\n")}`);
  }
});

test("private notes and study sessions are isolated between students", {
  skip: missingEnvironment.length
    ? `Set up a dedicated Supabase/Judge0 integration environment (missing: ${missingEnvironment.join(", ")})`
    : !mutatingSuiteEnabled
      ? "Set E2E_DEDICATED_SUPABASE_PROJECT=YES only for a disposable Supabase project"
      : false,
}, async () => {
  const supabaseUrl = process.env.E2E_SUPABASE_URL!;
  const anonKey = process.env.E2E_SUPABASE_ANON_KEY!;
  const serviceKey = process.env.E2E_SUPABASE_SERVICE_ROLE_KEY!;
  process.env.SUPABASE_URL = supabaseUrl;
  process.env.SUPABASE_ANON_KEY = anonKey;
  process.env.SUPABASE_SERVICE_ROLE_KEY = serviceKey;
  process.env.API_PORT = "3001";
  process.env.WEB_ORIGIN = "http://localhost:5173";
  process.env.JUDGE0_URL = process.env.E2E_JUDGE0_URL!;
  process.env.JUDGE0_API_KEY = process.env.E2E_JUDGE0_API_KEY ?? "";
  process.env.JUDGE0_RAPIDAPI_HOST = process.env.E2E_JUDGE0_RAPIDAPI_HOST ?? "";

  const service = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const accounts: Account[] = [];
  let listener: import("node:http").Server | null = null;
  try {
    const { app } = await import("./app.js");
    listener = app.listen(0, "127.0.0.1");
    await new Promise<void>((resolve, reject) => {
      listener!.once("listening", resolve);
      listener!.once("error", reject);
    });
    const address = listener.address();
    assert.ok(address && typeof address !== "string");
    const baseUrl = `http://127.0.0.1:${address.port}`;
    const studentA = await createAccount(service, supabaseUrl, anonKey);
    const studentB = await createAccount(service, supabaseUrl, anonKey);
    accounts.push(studentA, studentB);

    const now = new Date();
    const today = now.toISOString().slice(0, 10);
    const noteMarker = `private-note-${randomUUID()}`;
    const created = await requestJson<{ note: { id: string } }>(
      baseUrl,
      studentA,
      "/student-notes",
      "POST",
      {
        noteDate: today,
        title: noteMarker,
        body: "A private study reminder.",
        tag: "Revision",
        pinned: true,
        reminderDate: today,
      },
    );
    assert.equal(created.status, 201);

    const sessionId = randomUUID();
    const heartbeat = await requestJson<{ sessionId: string }>(
      baseUrl,
      studentA,
      "/learning-time/heartbeat",
      "POST",
      { sessionId, dayNumber: null },
    );
    assert.equal(heartbeat.status, 200);
    const ownedSessionId = heartbeat.payload.sessionId;

    const ownNotes = await requestJson<{ notes: Array<{ id: string; title: string }> }>(
      baseUrl,
      studentA,
      `/student-notes?month=${today.slice(0, 7)}`,
    );
    assert.ok(ownNotes.payload.notes.some((note) => note.id === created.payload.note.id && note.title === noteMarker));

    const otherNotes = await requestJson<{ notes: Array<{ id: string; title: string }> }>(
      baseUrl,
      studentB,
      `/student-notes?month=${today.slice(0, 7)}`,
    );
    assert.equal(otherNotes.status, 200);
    assert.equal(otherNotes.payload.notes.some((note) => note.id === created.payload.note.id), false);
    const invalidNote = await requestJson(
      baseUrl,
      studentA,
      "/student-notes",
      "POST",
      {
        noteDate: today,
        title: "<script>remove</script>",
        body: "This should fail after sanitization.",
        tag: "Revision",
        pinned: false,
      },
    );
    assert.equal(invalidNote.status, 400);
    const otherSearch = await requestJson<{ notes: Array<{ id: string }> }>(
      baseUrl,
      studentB,
      `/student-notes/search?q=${encodeURIComponent(noteMarker)}`,
    );
    assert.equal(otherSearch.payload.notes.length, 0);
    const otherUpcoming = await requestJson<{ notes: Array<{ id: string }> }>(
      baseUrl,
      studentB,
      "/student-notes/upcoming",
    );
    const otherHighlights = await requestJson<{ notes: Array<{ id: string }> }>(
      baseUrl,
      studentB,
      "/student-notes/highlights",
    );
    assert.equal(otherUpcoming.status, 200);
    assert.equal(otherUpcoming.payload.notes.some((note) => note.id === created.payload.note.id), false);
    assert.equal(otherHighlights.status, 200);
    assert.equal(otherHighlights.payload.notes.some((note) => note.id === created.payload.note.id), false);
    const foreignUpdate = await requestJson(
      baseUrl,
      studentB,
      `/student-notes/${created.payload.note.id}`,
      "PUT",
      {
        noteDate: today,
        title: "Not owned",
        body: "Not allowed.",
        tag: "Revision",
        pinned: false,
      },
    );
    assert.equal(foreignUpdate.status, 404);
    assert.equal(
      (await requestJson(baseUrl, studentB, `/student-notes/${created.payload.note.id}`, "DELETE")).status,
      404,
    );

    const analyticsPath = `/analytics/progress?from=${today}&to=${today}&timeZone=UTC`;
    const ownAnalytics = await requestJson<{ studySessions: Array<{ sessionId: string }> }>(
      baseUrl,
      studentA,
      analyticsPath,
    );
    assert.equal(ownAnalytics.status, 200);
    assert.ok(ownAnalytics.payload.studySessions.some((session) => session.sessionId === ownedSessionId));
    const otherAnalytics = await requestJson<{ studySessions: Array<{ sessionId: string }> }>(
      baseUrl,
      studentB,
      analyticsPath,
    );
    assert.equal(otherAnalytics.status, 200);
    assert.equal(otherAnalytics.payload.studySessions.some((session) => session.sessionId === ownedSessionId), false);

    const updatedNote = await requestJson<{ note: { title: string } }>(
      baseUrl,
      studentA,
      `/student-notes/${created.payload.note.id}`,
      "PUT",
      {
        noteDate: today,
        title: `${noteMarker}-updated`,
        body: "Updated private note.",
        tag: "Important",
        pinned: true,
        reminderDate: today,
      },
    );
    assert.equal(updatedNote.status, 200);
    assert.equal(updatedNote.payload.note.title, `${noteMarker}-updated`);
    assert.equal((await requestJson(baseUrl, studentA, `/student-notes/${created.payload.note.id}`, "DELETE")).status, 200);
  } finally {
    const cleanupErrors: string[] = [];
    if (listener) {
      try {
        await new Promise<void>((resolve, reject) => listener!.close((error) => error ? reject(error) : resolve()));
      } catch (error) {
        cleanupErrors.push(error instanceof Error ? error.message : String(error));
      }
    }
    for (const account of accounts) {
      const { error } = await service.auth.admin.deleteUser(account.id);
      if (error) cleanupErrors.push(`Could not delete disposable account ${account.id}: ${error.message}`);
    }
    if (cleanupErrors.length) throw new Error(`End-to-end cleanup failed:\n${cleanupErrors.join("\n")}`);
  }
});
