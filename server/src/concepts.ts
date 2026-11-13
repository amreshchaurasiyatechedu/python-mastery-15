import { Router } from "express";
import { z } from "zod";
import { CURRICULUM_VERSION, LEARNING_DAYS } from "@python-mastery/contracts";
import { asyncRoute, currentUser, HttpError, requireUser } from "./http.js";
import { isDayUnlocked } from "./progress.js";
import { adminClient } from "./supabase.js";
import { runPracticeTests } from "./judge0.js";

export const conceptsRouter = Router();
conceptsRouter.use(requireUser);

const slugSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const problemIdSchema = z.string().uuid();
const learningSearchSchema = z.object({
  q: z.string().trim().min(2).max(100),
}).strict();
const listQuerySchema = z.object({
  day: z.coerce.number().int().min(1).max(LEARNING_DAYS).optional(),
  concept: slugSchema.optional(),
  difficulty: z.enum(["Easy", "Medium", "Hard"]).optional(),
  status: z.enum(["not-started", "solved"]).optional(),
  track: z.enum(["core", "beyond"]).optional(),
  search: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
}).strict();
export const conceptPracticeSubmissionSchema = z.object({
  problemId: problemIdSchema,
  code: z.string().min(1).max(20_000),
}).strict();

function failOnQuery(error: { message: string } | null, message: string) {
  if (error) throw new HttpError(500, message);
}

conceptsRouter.get("/concepts", asyncRoute(async (req, res) => {
  const { data: rows, error } = await adminClient
    .from("concepts")
    .select("id,slug,title,difficulty,track,course_day_number,summary,position")
    .eq("published", true)
    .order("track")
    .order("course_day_number")
    .order("position")
    .order("slug");
  failOnQuery(error, "Could not load concepts.");

  const user = currentUser(req);
  const dayNumbers = [...new Set((rows ?? [])
    .map((row) => row.course_day_number)
    .filter((day): day is number => day !== null))];
  const unlocks = await Promise.all(dayNumbers.map(async (day) => [day, await isDayUnlocked(user.id, day)] as const));
  const unlockedDays = new Map(unlocks);
  res.json({
    concepts: (rows ?? []).map((row) => ({
      id: row.id,
      slug: row.slug,
      title: row.title,
      difficulty: row.difficulty,
      track: row.track,
      dayNumber: row.course_day_number,
      summary: row.summary,
      unlocked: row.track === "beyond"
        || (row.course_day_number !== null && unlockedDays.get(row.course_day_number) === true),
    })),
  });
}));

conceptsRouter.get("/search", asyncRoute(async (req, res) => {
  const { q } = learningSearchSchema.parse(req.query);
  const search = q.toLocaleLowerCase();
  const [
    { data: days, error: daysError },
    { data: conceptRows, error: conceptsError },
    { data: courseModules, error: courseModulesError },
    { data: courseTopics, error: courseTopicsError },
  ] = await Promise.all([
    adminClient.from("days")
      .select("day_number,title,summary")
      .eq("published", true).eq("curriculum_version", CURRICULUM_VERSION).order("day_number"),
    adminClient.from("concepts")
      .select("id,slug,title,summary,explanation,track,course_day_number")
      .eq("published", true).order("track").order("course_day_number").order("position"),
    adminClient.from("complete_course_modules")
      .select("id,slug,title,published").eq("published", true).order("position"),
    adminClient.from("complete_course_topics")
      .select("id,module_id,slug,title,summary,content,published")
      .eq("published", true).order("position"),
  ]);
  failOnQuery(daysError || conceptsError || courseModulesError || courseTopicsError, "Could not load learning search content.");

  const user = currentUser(req);
  const dayNumbers = [...new Set((days ?? []).map((day) => day.day_number))];
  const conceptDays = [...new Set((conceptRows ?? [])
    .map((concept) => concept.course_day_number)
    .filter((day): day is number => day !== null))];
  const [dayAccess, conceptAccess] = await Promise.all([
    Promise.all(dayNumbers.map(async (day) => [day, await isDayUnlocked(user.id, day)] as const)),
    Promise.all(conceptDays.map(async (day) => [day, await isDayUnlocked(user.id, day)] as const)),
  ]);
  const unlockedDays = new Map(dayAccess);
  const unlockedConceptDays = new Map(conceptAccess);
  const visibleConcepts = (conceptRows ?? []).filter((concept) => concept.track === "beyond"
    || (concept.course_day_number !== null && unlockedConceptDays.get(concept.course_day_number) === true));
  const visibleDayNumbers = dayNumbers.filter((day) => unlockedDays.get(day) === true);
  const visibleConceptIds = visibleConcepts.map((concept) => concept.id);
  const courseModuleIds = new Set((courseModules ?? []).map((module) => module.id));

  const [
    { data: lessons, error: lessonsError },
    { data: examples, error: examplesError },
    { data: dayExampleMappings, error: dayExamplesError },
  ] = await Promise.all([
    visibleDayNumbers.length
      ? adminClient.from("lessons").select("id,day_number,title,summary")
        .eq("curriculum_version", CURRICULUM_VERSION).eq("published", true).in("day_number", visibleDayNumbers)
      : Promise.resolve({ data: [], error: null }),
    visibleConceptIds.length
      ? adminClient.from("concept_examples")
        .select("id,concept_id,title,code,stdin,expected_output,runnable,run_local_note")
        .in("concept_id", visibleConceptIds)
      : Promise.resolve({ data: [], error: null }),
    visibleDayNumbers.length
      ? adminClient.from("course_day_examples")
        .select("id,day_number,concept_example_id")
        .eq("curriculum_version", CURRICULUM_VERSION).in("day_number", visibleDayNumbers)
      : Promise.resolve({ data: [], error: null }),
  ]);
  failOnQuery(lessonsError || examplesError || dayExamplesError, "Could not load unlocked search results.");

  const mappedExampleIds = [...new Set((dayExampleMappings ?? []).map((mapping) => mapping.concept_example_id))];
  const { data: mappedExamples, error: mappedExamplesError } = mappedExampleIds.length
    ? await adminClient.from("concept_examples")
      .select("id,concept_id,title,code,stdin,expected_output,runnable,run_local_note")
      .in("id", mappedExampleIds)
    : { data: [], error: null };
  failOnQuery(mappedExamplesError, "Could not load unlocked day examples.");

  const lessonIds = (lessons ?? []).map((lesson) => lesson.id);
  const { data: sections, error: sectionsError } = lessonIds.length
    ? await adminClient.from("lesson_sections").select("id,lesson_id,title,body,syntax_code")
      .eq("published", true).in("lesson_id", lessonIds)
    : { data: [], error: null };
  failOnQuery(sectionsError, "Could not load lesson search results.");

  const lessonDayById = new Map((lessons ?? []).map((lesson) => [lesson.id, lesson.day_number]));
  const conceptById = new Map((conceptRows ?? []).map((concept) => [concept.id, concept]));
  const results: Array<{
    id: string;
    type: "lesson" | "concept" | "example" | "course-topic";
    title: string;
    description: string;
    dayNumber: number | null;
    locked: boolean;
    targetId?: string;
    conceptSlug?: string;
    code?: string;
    input?: string;
    expectedOutput?: string;
    runnable?: boolean;
    runLocalNote?: string | null;
    moduleSlug?: string;
    topicSlug?: string;
  }> = [];
  const addResult = (result: typeof results[number], searchableText: string) => {
    if (searchableText.toLocaleLowerCase().includes(search)) results.push(result);
  };

  for (const day of days ?? []) {
    addResult({
      id: `day-${day.day_number}`,
      type: "lesson",
      title: day.title,
      description: day.summary,
      dayNumber: day.day_number,
      locked: unlockedDays.get(day.day_number) !== true,
    }, `${day.title} ${day.summary}`);
  }
  for (const concept of conceptRows ?? []) {
    const unlocked = concept.track === "beyond"
      || (concept.course_day_number !== null && unlockedConceptDays.get(concept.course_day_number) === true);
    addResult({
      id: concept.slug,
      type: "concept",
      title: concept.title,
      description: concept.summary,
      dayNumber: concept.course_day_number,
      locked: !unlocked,
      conceptSlug: concept.slug,
    }, `${concept.title} ${concept.summary}`);
  }
  for (const section of sections ?? []) {
    const dayNumber = lessonDayById.get(section.lesson_id) ?? null;
    addResult({
      id: `section-${section.id}`,
      type: "lesson",
      title: section.title,
      description: section.body.slice(0, 180),
      dayNumber,
      locked: false,
      targetId: `section-${section.id}`,
    }, `${section.title} ${section.body} ${section.syntax_code}`);
  }
  for (const example of examples ?? []) {
    const concept = conceptById.get(example.concept_id);
    if (!concept) continue;
    addResult({
      id: `example-${example.id}`,
      type: "example",
      title: example.title,
      description: concept.title,
      dayNumber: concept.course_day_number,
      locked: false,
      conceptSlug: concept.slug,
      code: example.code ?? "",
      input: example.stdin ?? "",
      expectedOutput: example.expected_output ?? "",
      runnable: example.runnable !== false,
      runLocalNote: example.run_local_note,
    }, `${example.title} ${concept.title} ${example.code} ${example.stdin} ${example.expected_output}`);
  }
  const mappedExampleById = new Map((mappedExamples ?? []).map((example) => [example.id, example]));
  for (const mapping of dayExampleMappings ?? []) {
    const example = mappedExampleById.get(mapping.concept_example_id);
    if (!example) continue;
    const concept = conceptById.get(example.concept_id);
    addResult({
      id: `day-example-${mapping.id}`,
      type: "example",
      title: example.title,
      description: concept?.title ?? `Day ${mapping.day_number} example`,
      dayNumber: mapping.day_number,
      locked: false,
      conceptSlug: concept?.slug,
      code: example.code ?? "",
      input: example.stdin ?? "",
      expectedOutput: example.expected_output ?? "",
      runnable: example.runnable !== false,
      runLocalNote: example.run_local_note,
    }, `${example.title} ${concept?.title ?? ""} ${example.code} ${example.stdin} ${example.expected_output}`);
  }
  const courseModuleById = new Map((courseModules ?? []).map((module) => [module.id, module]));
  for (const topic of courseTopics ?? []) {
    if (!courseModuleIds.has(topic.module_id)) continue;
    const module = courseModuleById.get(topic.module_id);
    if (!module) continue;
    const content = typeof topic.content === "object" && topic.content !== null
      ? topic.content as Record<string, unknown> : {};
    const examples = Array.isArray(content.examples) ? content.examples : [];
    const exampleText = examples.flatMap((example) => (
      typeof example === "object" && example !== null && !Array.isArray(example)
        ? Object.values(example as Record<string, unknown>).filter((value): value is string => typeof value === "string")
        : []
    )).join(" ");
    addResult({
      id: `complete-course-${topic.id}`,
      type: "course-topic",
      title: topic.title,
      description: `${module.title} · ${topic.summary}`,
      dayNumber: null,
      locked: false,
      moduleSlug: module.slug,
      topicSlug: topic.slug,
    }, `${module.title} ${topic.title} ${topic.summary} ${JSON.stringify(content)} ${exampleText}`);
  }

  res.json({
    results: results.sort((left, right) => {
      const leftTitle = left.title.toLocaleLowerCase().startsWith(search) ? 0 : 1;
      const rightTitle = right.title.toLocaleLowerCase().startsWith(search) ? 0 : 1;
      return leftTitle - rightTitle || left.title.localeCompare(right.title);
    }).slice(0, 50),
  });
}));

conceptsRouter.get("/concepts/:slug", asyncRoute(async (req, res) => {
  const slug = slugSchema.parse(req.params.slug);
  const { data: concept, error } = await adminClient
    .from("concepts")
    .select("id,slug,title,difficulty,track,course_day_number,summary,explanation,analogy,syntax_code,syntax_notes,common_mistakes")
    .eq("slug", slug)
    .eq("published", true)
    .maybeSingle();
  failOnQuery(error, "Could not load this concept.");
  if (!concept) throw new HttpError(404, "Concept not found.");
  if (concept.track === "core" && concept.course_day_number !== null) {
    await requireOpenConceptDay(currentUser(req).id, concept.course_day_number);
  }

  const [
    { data: examples, error: examplesError },
    { data: quiz, error: quizError },
    { data: problems, error: problemsError },
  ] = await Promise.all([
    adminClient.from("concept_examples").select("id,title,code,stdin,expected_output,runnable,run_local_note,position")
      .eq("concept_id", concept.id).order("position"),
    adminClient.from("concept_quiz_questions").select("id,prompt,options,correct_index,explanation,position")
      .eq("concept_id", concept.id).order("position"),
    adminClient.from("practice_problems")
      .select("id,slug,title,statement,input_format,output_format,constraints,difficulty,starter_code,hint_ladder,position")
      .eq("concept_id", concept.id).eq("published", true).order("position"),
  ]);
  failOnQuery(examplesError || quizError || problemsError, "Could not load concept learning content.");

  const problemIds = (problems ?? []).map((problem) => problem.id);
  const { data: tests, error: testsError } = problemIds.length
    ? await adminClient.from("practice_test_cases")
      .select("problem_id,stdin,expected_stdout,position")
      .in("problem_id", problemIds).eq("is_visible", true).order("position")
    : { data: [], error: null };
  failOnQuery(testsError, "Could not load visible practice tests.");
  const testsByProblem = new Map<string, Array<{ input: string; expectedOutput: string }>>();
  for (const test of tests ?? []) {
    const items = testsByProblem.get(test.problem_id) ?? [];
    items.push({ input: test.stdin, expectedOutput: test.expected_stdout });
    testsByProblem.set(test.problem_id, items);
  }

  res.json({
    concept: {
      id: concept.id,
      slug: concept.slug,
      title: concept.title,
      difficulty: concept.difficulty,
      track: concept.track,
      dayNumber: concept.course_day_number,
      summary: concept.summary,
      explanation: concept.explanation,
      analogy: concept.analogy,
      syntax: concept.syntax_code,
      syntaxNotes: concept.syntax_notes,
      commonMistakes: concept.common_mistakes,
      examples: (examples ?? []).map((example) => ({
        id: example.id,
        title: example.title,
        code: example.code,
        stdin: example.stdin,
        expectedOutput: example.expected_output,
        runnable: example.runnable,
        runLocalNote: example.run_local_note,
      })),
      quiz: (quiz ?? []).map((question) => ({
        id: question.id,
        prompt: question.prompt,
        options: question.options,
        correctIndex: question.correct_index,
        explanation: question.explanation,
      })),
      problems: (problems ?? []).map((problem) => ({
        id: problem.id,
        slug: problem.slug,
        title: problem.title,
        statement: problem.statement,
        inputFormat: problem.input_format,
        outputFormat: problem.output_format,
        constraints: problem.constraints,
        difficulty: problem.difficulty,
        starterCode: problem.starter_code,
        hints: problem.hint_ladder,
        visibleTests: testsByProblem.get(problem.id) ?? [],
      })),
    },
  });
}));

conceptsRouter.get("/practice/problems", asyncRoute(async (req, res) => {
  const query = listQuerySchema.parse(req.query);
  const user = currentUser(req);
  const [{ data: problems, error }, { data: concepts, error: conceptsError }, { data: progress, error: progressError }] = await Promise.all([
    adminClient.from("practice_problems")
      .select("id,slug,concept_id,track,course_day_number,title,statement,difficulty,position,published")
      .eq("published", true).order("track").order("course_day_number").order("position").order("slug"),
    adminClient.from("concepts").select("id,slug,title").eq("published", true),
    adminClient.from("user_concept_progress").select("concept_id,solved_problem_ids").eq("user_id", user.id),
  ]);
  failOnQuery(error || conceptsError || progressError, "Could not load the practice problem bank.");

  const conceptById = new Map((concepts ?? []).map((concept) => [concept.id, concept]));
  const solvedIds = new Set((progress ?? []).flatMap((row) => row.solved_problem_ids));
  const unlockedDays = new Map<number, boolean>();
  const coreDays = [...new Set((problems ?? []).map((row) => row.course_day_number).filter((day): day is number => day !== null))];
  await Promise.all(coreDays.map(async (day) => unlockedDays.set(day, await isDayUnlocked(user.id, day))));
  const search = query.search?.toLocaleLowerCase();
  const filtered = (problems ?? []).flatMap((row) => {
    const concept = conceptById.get(row.concept_id);
    if (!concept) return [];
    const solved = solvedIds.has(row.id);
    const visible = row.track === "beyond" || (row.course_day_number !== null && unlockedDays.get(row.course_day_number) === true);
    if (!visible || (query.day !== undefined && row.course_day_number !== query.day)
      || (query.concept && concept.slug !== query.concept)
      || (query.difficulty && row.difficulty !== query.difficulty)
      || (query.track && row.track !== query.track)
      || (query.status === "solved" && !solved)
      || (query.status === "not-started" && solved)) return [];
    if (search && !`${row.title} ${row.statement} ${concept.title}`.toLocaleLowerCase().includes(search)) return [];
    return [{
      id: row.id,
      slug: row.slug,
      title: row.title,
      statement: row.statement,
      difficulty: row.difficulty,
      track: row.track,
      dayNumber: row.course_day_number,
      concept: { slug: concept.slug, title: concept.title },
      status: solved ? "solved" : "not-started",
    }];
  });
  const start = (query.page - 1) * query.pageSize;
  const conceptProgress = (concepts ?? []).flatMap((concept) => {
    const conceptProblems = (problems ?? []).filter((problem) => {
      if (problem.concept_id !== concept.id || !problem.published) return false;
      const unlocked = problem.track === "beyond"
        || (problem.course_day_number !== null && unlockedDays.get(problem.course_day_number) === true);
      return unlocked;
    });
    if (!conceptProblems.length) return [];
    return [{
      slug: concept.slug,
      title: concept.title,
      solved: conceptProblems.filter((problem) => solvedIds.has(problem.id)).length,
      total: conceptProblems.length,
    }];
  });
  res.json({
    items: filtered.slice(start, start + query.pageSize),
    page: query.page,
    pageSize: query.pageSize,
    total: filtered.length,
    solvedCount: solvedIds.size,
    conceptProgress,
  });
}));

conceptsRouter.get("/practice/problems/:id", asyncRoute(async (req, res) => {
  const rawId = z.string().min(1).max(80).parse(req.params.id);
  const query = problemIdSchema.safeParse(rawId)
    ? adminClient.from("practice_problems").select("id,slug,concept_id,track,course_day_number,title,statement,input_format,output_format,constraints,difficulty,starter_code,hint_ladder")
      .eq("id", rawId).eq("published", true).maybeSingle()
    : adminClient.from("practice_problems").select("id,slug,concept_id,track,course_day_number,title,statement,input_format,output_format,constraints,difficulty,starter_code,hint_ladder")
      .eq("slug", slugSchema.parse(rawId)).eq("published", true).maybeSingle();
  const { data: problem, error } = await query;
  failOnQuery(error, "Could not load this practice problem.");
  if (!problem) throw new HttpError(404, "Practice problem not found.");
  const { data: concept, error: conceptError } = await adminClient.from("concepts")
    .select("slug,title").eq("id", problem.concept_id).maybeSingle();
  failOnQuery(conceptError, "Could not load this problem's concept.");
  if (!concept) throw new HttpError(500, "This practice problem has no published concept.");
  if (problem.track === "core" && problem.course_day_number !== null) {
    await requireOpenConceptDay(currentUser(req).id, problem.course_day_number);
  }
  const { data: visibleTests, error: testsError } = await adminClient.from("practice_test_cases")
    .select("stdin,expected_stdout").eq("problem_id", problem.id).eq("is_visible", true).order("position");
  failOnQuery(testsError, "Could not load visible practice tests.");
  res.json({
    problem: {
      id: problem.id,
      slug: problem.slug,
      title: problem.title,
      statement: problem.statement,
      inputFormat: problem.input_format,
      outputFormat: problem.output_format,
      constraints: problem.constraints,
      difficulty: problem.difficulty,
      starterCode: problem.starter_code,
      hints: problem.hint_ladder,
      concept: { slug: concept.slug, title: concept.title },
      visibleTests: (visibleTests ?? []).map((test) => ({ input: test.stdin, expectedOutput: test.expected_stdout })),
    },
  });
}));

export async function recordConceptPracticeSubmission(
  userId: string,
  parsed: z.infer<typeof conceptPracticeSubmissionSchema>,
) {
  const { data: problem, error } = await adminClient.from("practice_problems")
    .select("id,slug,concept_id,track,course_day_number").eq("id", parsed.problemId).eq("published", true).maybeSingle();
  failOnQuery(error, "Could not verify this practice problem.");
  if (!problem) throw new HttpError(404, "Practice problem not found.");
  if (problem.track === "core" && problem.course_day_number !== null) {
    await requireOpenConceptDay(userId, problem.course_day_number);
  }
  const { data: tests, error: testsError } = await adminClient.from("practice_test_cases")
    .select("stdin,expected_stdout").eq("problem_id", problem.id).eq("is_visible", true).order("position");
  failOnQuery(testsError, "Could not load visible practice tests.");
  if (!tests?.length || tests.length > 10) throw new HttpError(400, "This problem has no valid visible test cases.");
  const outcomes = await runPracticeTests(parsed.code, tests);
  const testResults = outcomes.map((result, index) => ({
    input: tests[index].stdin,
    expected: tests[index].expected_stdout,
    passed: result.passed,
  }));
  const passedTests = testResults.filter((test) => test.passed).length;
  const { data: saved, error: saveError } = await adminClient.from("practice_submissions").insert({
    user_id: userId,
    challenge_key: problem.slug,
    source_code: parsed.code,
    test_results: testResults,
    passed_tests: passedTests,
    total_tests: testResults.length,
    execution_status: "completed",
  }).select("id,submitted_at").single();
  failOnQuery(saveError, "Could not save your practice history.");
  if (!saved) throw new HttpError(500, "Could not save your practice history.");
  if (passedTests === testResults.length) {
    const { error: progressError } = await adminClient.rpc("record_concept_practice_solve", {
      requested_user: userId,
      requested_problem: problem.id,
    });
    failOnQuery(progressError, "The solution was recorded, but concept progress could not be updated.");
  }
  return {
    submissionId: saved.id,
    submittedAt: saved.submitted_at,
    passedTests,
    totalTests: testResults.length,
    passed: passedTests === testResults.length,
    testResults,
  };
}

async function requireOpenConceptDay(userId: string, dayNumber: number) {
  if (!(await isDayUnlocked(userId, dayNumber))) {
    throw new HttpError(403, "Complete the previous day to unlock this concept.");
  }
}
