import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";
import { readdir, readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { LEARNING_DAYS } from "../../packages/contracts/dist/index.js";

const root = resolve(fileURLToPath(new URL("../../", import.meta.url)));
const seedsDirectory = resolve(root, "supabase/seeds");
const conceptCourseDays = JSON.parse(
  await readFile(resolve(seedsDirectory, "concept_course_days.json"), "utf8"),
);
const curriculumPlan = JSON.parse(
  await readFile(resolve(seedsDirectory, "curriculum_plan_30_days.json"), "utf8"),
);
const curriculumBatches = [[1, 5], [6, 10], [11, 15], [16, 20], [21, 25], [26, 29]];
const curriculumBatchArgument = process.argv.find((argument) => argument.startsWith("--course-batch="));
const curriculumBatchNumber = curriculumBatchArgument
  ? Number(curriculumBatchArgument.slice("--course-batch=".length))
  : null;
const seedFiles = (await readdir(seedsDirectory))
  .filter((name) => /^concepts_.+\.json$/.test(name))
  .sort();
if (!seedFiles.length) throw new Error("No concept seed batches were found in supabase/seeds.");
const sourceBatches = await Promise.all(seedFiles.map(async (name) => (
  JSON.parse(await readFile(resolve(seedsDirectory, name), "utf8"))
)));
function normalizeProblem(problem) {
  if (Array.isArray(problem.testCases)) return problem;
  if (!Array.isArray(problem.cases)) return problem;
  return {
    ...problem,
    position: problem.position ?? (problem.difficulty === "Medium" ? 4 : 5),
    testCases: problem.cases.map(([stdin, expectedOutput], index) => ({
      stdin,
      expectedOutput,
      visible: index < 3,
    })),
  };
}
const batches = sourceBatches.map((batch) => ({
  ...batch,
  problems: [
    ...(Array.isArray(batch.problems) ? batch.problems : []),
    ...(Array.isArray(batch.additionalProblems) ? batch.additionalProblems : []),
  ].map(normalizeProblem),
}));
if (batches.some((batch) => !Array.isArray(batch.concepts)
  || !Array.isArray(batch.problems)
  || !Array.isArray(batch.additionalProblems ?? []))) {
  throw new Error("Every concept seed batch must contain concepts and problems arrays.");
}
const concepts = batches.flatMap((batch) => batch.concepts);
const conceptsBySlug = new Map(concepts.map((concept) => [concept.slug, concept]));
for (const concept of concepts) {
  const mappedDay = conceptCourseDays[concept.slug];
  if ((concept.track ?? "core") === "core") {
    assert(Number.isInteger(mappedDay) && mappedDay >= 1 && mappedDay <= LEARNING_DAYS,
      `${concept.slug} needs a course-day mapping between 1 and ${LEARNING_DAYS}.`);
  } else {
    assert(mappedDay === undefined, `${concept.slug} is Beyond content and cannot map to a course day.`);
  }
}
const problems = batches.flatMap((batch) => batch.problems).map((problem) => {
  const concept = conceptsBySlug.get(problem.conceptSlug);
  return {
    ...problem,
    track: problem.track ?? concept?.track ?? "core",
    dayNumber: problem.dayNumber ?? concept?.dayNumber,
    courseDayNumber: conceptCourseDays[problem.conceptSlug] ?? null,
  };
});
if (!concepts.length) throw new Error("Concept seed batches cannot be empty.");

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

assert(curriculumBatchNumber === null || (
  Number.isInteger(curriculumBatchNumber)
  && curriculumBatchNumber >= 1
  && curriculumBatchNumber <= curriculumBatches.length
  && process.argv.includes("--validate-only")
), `Choose a course validation batch between 1 and ${curriculumBatches.length} and use --validate-only.`);
const selectedConceptSlugs = curriculumBatchNumber === null
  ? null
  : new Set(curriculumPlan.days
    .filter((day) => {
      const [firstDay, lastDay] = curriculumBatches[curriculumBatchNumber - 1];
      return day.dayNumber >= firstDay && day.dayNumber <= lastDay;
    })
    .flatMap((day) => [...day.concepts, ...day.examples, ...day.challengeConcepts]));

const seenConceptSlugs = new Set();
function runPython(code, stdin, context) {
  const command = process.env.PYTHON || "python";
  const result = spawnSync(command, ["-I", "-c", code], {
    input: stdin,
    encoding: "utf8",
    timeout: 5_000,
    windowsHide: true,
  });
  if (result.error || result.status !== 0) {
    throw new Error(`${context} failed to run: ${result.stderr || result.error?.message || "Python exited unsuccessfully."}`);
  }
  return result.stdout.replace(/\r\n/g, "\n").replace(/(?:\r?\n)+$/, "");
}

for (const concept of concepts) {
  const track = concept.track ?? "core";
  assert(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(concept.slug) && !seenConceptSlugs.has(concept.slug), `Invalid or duplicate concept slug: ${concept.slug}`);
  seenConceptSlugs.add(concept.slug);
  assert(track === "core" || track === "beyond", `${concept.slug} has an invalid track.`);
  if (track === "core") {
    assert(Number.isInteger(concept.dayNumber) && concept.dayNumber >= 1 && concept.dayNumber <= LEARNING_DAYS, `${concept.slug} has an invalid day.`);
  } else {
    assert(concept.dayNumber === null, `${concept.slug} Beyond concepts must use a null day.`);
  }
  assert(concept.title && concept.explanation && concept.realWorldAnalogy && concept.syntax && concept.exampleCode
    && typeof concept.expectedOutput === "string", `${concept.slug} is missing required lesson content.`);
  assert(Array.isArray(concept.syntaxNotes) && concept.syntaxNotes.length > 0, `${concept.slug} has no syntax notes.`);
  assert(concept.syntaxNotes.every((note) => note.part && (note.note || note.explanation)), `${concept.slug} has an incomplete syntax note.`);
  assert(Array.isArray(concept.mistakes) && concept.mistakes.length >= 2 && concept.mistakes.length <= 3, `${concept.slug} needs two or three common mistakes.`);
  assert(concept.mistakes.every((mistake) => mistake.wrong && mistake.correct && mistake.explanation), `${concept.slug} has an incomplete common mistake.`);
  assert(Array.isArray(concept.mcqs) && concept.mcqs.length === 4, `${concept.slug} must have four quick-quiz questions.`);
  for (const [index, question] of concept.mcqs.entries()) {
    assert(question.options?.length === 4 && Number.isInteger(question.correctIndex) && question.correctIndex >= 0 && question.correctIndex < 4 && question.explanation,
      `${concept.slug} quiz question ${index + 1} is incomplete.`);
  }
  if (concept.runnable === false) {
    assert(typeof concept.runLocalNote === "string" && concept.runLocalNote.trim(), `${concept.slug} needs Run locally instructions.`);
  } else if (!selectedConceptSlugs || selectedConceptSlugs.has(concept.slug)) {
    const output = runPython(concept.exampleCode, concept.exampleStdin ?? "", `${concept.slug} example`);
    const expected = String(concept.expectedOutput).replace(/\r\n/g, "\n").replace(/(?:\r?\n)+$/, "");
    assert(output === expected, `${concept.slug} example output does not match expectedOutput.`);
  }
}
console.info(`Validated ${concepts.length} concept records and runnable examples.`);

const seenProblemSlugs = new Set();
for (const [index, problem] of problems.entries()) {
  assert(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(problem.slug) && !seenProblemSlugs.has(problem.slug), `Invalid or duplicate practice slug at row ${index + 1}.`);
  seenProblemSlugs.add(problem.slug);
  const concept = conceptsBySlug.get(problem.conceptSlug);
  assert(concept, `${problem.slug} refers to a concept outside this seed batch.`);
  const conceptTrack = concept.track ?? "core";
  const problemTrack = problem.track ?? conceptTrack;
  assert(problemTrack === conceptTrack, `${problem.slug} track does not match its concept.`);
  assert(problem.dayNumber === concept.dayNumber, `${problem.slug} day does not match its concept.`);
  assert(Number.isInteger(problem.position) && problem.position >= 1, `${problem.slug} needs a positive position.`);
  assert(problem.title && problem.statement && problem.inputFormat && problem.outputFormat && problem.constraints && problem.referenceSolution,
    `${problem.slug} is missing required problem content.`);
  assert(["Easy", "Medium", "Hard"].includes(problem.difficulty), `${problem.slug} has invalid difficulty.`);
  assert(Array.isArray(problem.hints) && problem.hints.length === 3 && problem.hints.every(Boolean), `${problem.slug} needs three non-empty hints.`);
  assert(Array.isArray(problem.testCases) && problem.testCases.length === 6
    && problem.testCases.every((item) => typeof item.stdin === "string" && typeof item.expectedOutput === "string"),
  `${problem.slug} needs six valid test cases.`);
  const visible = problem.testCases.filter((item) => item.visible);
  const hidden = problem.testCases.filter((item) => !item.visible);
  assert(visible.length === 3 && hidden.length === 3, `${problem.slug} needs exactly three visible and three hidden test cases.`);
  if (!selectedConceptSlugs || selectedConceptSlugs.has(problem.conceptSlug)) {
    for (const [testIndex, testCase] of problem.testCases.entries()) {
      const output = runPython(problem.referenceSolution, testCase.stdin, `${problem.slug} reference test ${testIndex + 1}`);
      const expected = String(testCase.expectedOutput).replace(/\r\n/g, "\n").replace(/(?:\r?\n)+$/, "");
      assert(output === expected, `${problem.slug} reference solution failed test ${testIndex + 1}.`);
    }
  }
}

for (const concept of concepts) {
  const related = problems.filter((problem) => problem.conceptSlug === concept.slug);
  const difficultyCounts = Object.fromEntries(["Easy", "Medium", "Hard"].map((difficulty) => [
    difficulty,
    related.filter((problem) => problem.difficulty === difficulty).length,
  ]));
  assert(related.length === 5 && difficultyCounts.Easy === 1
    && difficultyCounts.Medium === 2 && difficultyCounts.Hard === 2,
  `${concept.slug} needs one Easy, two Medium, and two Hard practice problems before publishing.`);
  assert(concept.practiceSlugs?.length === 3
    && concept.practiceSlugs.every((slug) => related.some((problem) => problem.slug === slug)),
  `${concept.slug} practiceSlugs must match its original three seeded problems.`);
}
assert(problems.length >= 200, `The practice bank needs at least 200 problems; found ${problems.length}.`);
const conceptDays = new Set(concepts
  .filter((concept) => (concept.track ?? "core") === "core")
  .map((concept) => concept.dayNumber));
for (const day of conceptDays) {
  const count = problems.filter((problem) => problem.track === "core" && problem.dayNumber === day).length;
  assert(count >= 8, `Day ${day} needs at least eight practice problems; found ${count}.`);
}
const beyondCount = problems.filter((problem) => problem.track === "beyond").length;
assert(beyondCount >= 8, `The Beyond track needs at least eight practice problems; found ${beyondCount}.`);
const seededDays = new Set(concepts
  .filter((concept) => (concept.track ?? "core") === "core")
  .map((concept) => concept.dayNumber));
if (seededDays.size === LEARNING_DAYS) {
  assert(problems.length >= 200, `The full concept bank needs at least 200 problems; found ${problems.length}.`);
}

if (process.argv.includes("--validate-only")) {
  const counts = Object.fromEntries(Array.from(conceptDays).sort((a, b) => a - b).map((day) => {
    return [day, problems.filter((problem) => problem.dayNumber === day).length];
  }));
  const beyondCount = problems.filter((problem) => (problem.track ?? "core") === "beyond").length;
  const validationScope = selectedConceptSlugs
    ? `course batch ${curriculumBatchNumber} (${selectedConceptSlugs.size} concepts)`
    : "all course content";
  console.info(`Validated ${concepts.length} concepts and examples, ${problems.length} practice problems across ${seedFiles.length} batches; executed runnable examples and reference tests for ${validationScope}. Problems by day: ${JSON.stringify(counts)}; Beyond: ${beyondCount}.`);
  process.exit(0);
}

dotenv.config({ path: resolve(root, "server", ".env") });
dotenv.config({ path: resolve(root, ".env") });
const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured in server/.env or the root .env file.");
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function write(query, context) {
  const { error } = await query;
  if (error) throw new Error(`${context}: ${error.message}`);
}

const conceptRows = concepts.map((concept, index) => ({
  slug: concept.slug,
  title: concept.title,
  difficulty: concept.difficulty,
  track: concept.track ?? "core",
  day_number: concept.dayNumber,
  course_day_number: conceptCourseDays[concept.slug] ?? null,
  summary: concept.summary ?? concept.explanation.split(/[.!?]/, 1)[0],
  explanation: concept.explanation,
  analogy: concept.realWorldAnalogy,
  syntax_code: concept.syntax,
  syntax_notes: concept.syntaxNotes,
  common_mistakes: concept.mistakes,
  published: true,
  position: index + 1,
}));
const { data: savedConcepts, error: conceptsError } = await supabase
  .from("concepts").upsert(conceptRows, { onConflict: "slug" }).select("id,slug");
if (conceptsError || !savedConcepts) throw new Error(`Could not seed concepts: ${conceptsError?.message ?? "No concepts returned."}`);
const idBySlug = new Map(savedConcepts.map((row) => [row.slug, row.id]));

const exampleRows = concepts.map((concept, index) => ({
  concept_id: idBySlug.get(concept.slug),
  title: `${concept.title} example`,
  code: concept.exampleCode,
  stdin: concept.exampleStdin ?? "",
  expected_output: concept.expectedOutput,
  runnable: concept.runnable !== false,
  run_local_note: concept.runnable === false ? concept.runLocalNote : null,
  position: index + 1,
}));
await write(supabase.from("concept_examples").upsert(exampleRows, { onConflict: "concept_id,position" }), "Could not seed concept examples");

const quizRows = concepts.flatMap((concept) => concept.mcqs.map((question, index) => ({
  concept_id: idBySlug.get(concept.slug),
  prompt: question.prompt,
  options: question.options,
  correct_index: question.correctIndex,
  explanation: question.explanation,
  position: index + 1,
})));
await write(supabase.from("concept_quiz_questions").upsert(quizRows, { onConflict: "concept_id,position" }), "Could not seed concept quiz questions");

for (const problem of problems) {
  const { data: savedProblem, error } = await supabase.from("practice_problems").upsert({
    slug: problem.slug,
    concept_id: idBySlug.get(problem.conceptSlug),
    track: problem.track ?? conceptsBySlug.get(problem.conceptSlug).track ?? "core",
    day_number: problem.dayNumber,
    course_day_number: problem.courseDayNumber,
    title: problem.title,
    statement: problem.statement,
    input_format: problem.inputFormat,
    output_format: problem.outputFormat,
    constraints: problem.constraints,
    difficulty: problem.difficulty,
    starter_code: problem.starterCode ?? "",
    hint_ladder: problem.hints,
    reference_solution: problem.referenceSolution,
    published: true,
    position: problem.position,
  }, { onConflict: "slug" }).select("id").single();
  if (error || !savedProblem) throw new Error(`Could not seed ${problem.slug}: ${error?.message ?? "No problem returned."}`);
  const tests = problem.testCases.map((testCase, index) => ({
    problem_id: savedProblem.id,
    stdin: testCase.stdin,
    expected_stdout: testCase.expectedOutput,
    is_visible: testCase.visible,
    position: index + 1,
  }));
  await write(supabase.from("practice_test_cases").upsert(tests, { onConflict: "problem_id,position" }), `Could not seed ${problem.slug} tests`);
}

console.info(`Seeded ${concepts.length} concepts, ${exampleRows.length} examples, ${quizRows.length} quiz questions, and ${problems.length} practice problems.`);
