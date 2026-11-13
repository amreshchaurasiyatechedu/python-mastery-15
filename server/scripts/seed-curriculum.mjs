import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";
import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { CURRICULUM_VERSION, LEARNING_DAYS } from "../../packages/contracts/dist/index.js";
import { chooseSectionConcept, findSectionMismatches } from "./curriculum-content.mjs";

const root = resolve(fileURLToPath(new URL("../../", import.meta.url)));
const seedsDirectory = resolve(root, "supabase/seeds");
const plan = JSON.parse(await readFile(resolve(seedsDirectory, "curriculum_plan_30_days.json"), "utf8"));
const courseDayMap = JSON.parse(await readFile(resolve(seedsDirectory, "concept_course_days.json"), "utf8"));
const originalCurriculum = JSON.parse(await readFile(resolve(seedsDirectory, "curriculum.json"), "utf8"));
const extensionCurriculum = JSON.parse(await readFile(resolve(seedsDirectory, "curriculum_days15_29.json"), "utf8"));
const sectionCopy = JSON.parse(await readFile(resolve(seedsDirectory, "section_focus_copy.json"), "utf8"));
const legacyDays = new Map(
  [...originalCurriculum.days, ...extensionCurriculum.days].map((day) => [day.dayNumber, day]),
);
const expectedDayNumbers = Array.from({ length: LEARNING_DAYS }, (_, index) => index + 1);
const dayBatches = [
  [1, 5],
  [6, 10],
  [11, 15],
  [16, 20],
  [21, 25],
  [26, 29],
];
const batchArgument = process.argv.find((argument) => argument.startsWith("--batch="));
const batchNumber = batchArgument ? Number(batchArgument.slice("--batch=".length)) : null;
const conceptFiles = (await readdir(seedsDirectory))
  .filter((name) => /^concepts_.+\.json$/.test(name))
  .sort();
const conceptBatches = await Promise.all(conceptFiles.map(async (name) => (
  JSON.parse(await readFile(resolve(seedsDirectory, name), "utf8"))
)));
const concepts = conceptBatches.flatMap((batch) => batch.concepts ?? []);
const coreConcepts = concepts.filter((concept) => (concept.track ?? "core") === "core");
const conceptsBySlug = new Map(concepts.map((concept) => [concept.slug, concept]));
const practiceProblems = conceptBatches.flatMap((batch) => [
  ...(batch.problems ?? []),
  ...(batch.additionalProblems ?? []),
].map((problem) => {
  const testCases = problem.testCases ?? (problem.cases ?? []).map(([stdin, expectedOutput], index) => ({
    stdin,
    expectedOutput,
    visible: index < 3,
  }));
  return {
    ...problem,
    testCases,
    track: problem.track ?? conceptsBySlug.get(problem.conceptSlug)?.track ?? "core",
  };
}));

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

assert(batchNumber === null || (Number.isInteger(batchNumber) && batchNumber >= 1 && batchNumber <= dayBatches.length),
  `Choose a curriculum batch between 1 and ${dayBatches.length}.`);

function questionKey(question) {
  return String(question[0]).trim().toLocaleLowerCase();
}

function uniqueQuestions(...pools) {
  const found = new Set();
  return pools.flat().filter((question) => {
    const key = questionKey(question);
    if (!key || found.has(key)) return false;
    found.add(key);
    return true;
  });
}

function conceptQuestionPool(slugs) {
  return [...new Set(slugs)].flatMap((slug) => {
    const concept = conceptsBySlug.get(slug);
    return (concept?.mcqs ?? []).map((question) => [
      question.prompt,
      question.options,
      question.correctIndex,
      question.difficulty ?? "medium",
      question.explanation,
    ]);
  });
}

function legacyPool(days, types = ["quiz", "dayTest"]) {
  return days.flatMap((dayNumber) => {
    const day = legacyDays.get(dayNumber);
    if (!day) return [];
    return types.flatMap((type) => day[type] ?? []);
  });
}

function mapQuestion(question) {
  return [question[0], question[1], question[2], String(question[3]).toLowerCase(), question[4]];
}

function checkpointRange(dayNumber) {
  if (dayNumber === 11) return [1, 10];
  if (dayNumber === 20) return [12, 19];
  return [1, 28];
}

function conceptsInRange(firstDay, lastDay) {
  return concepts
    .filter((concept) => (concept.track ?? "core") === "core")
    .filter((concept) => {
      const mappedDay = courseDayMap[concept.slug];
      return Number.isInteger(mappedDay) && mappedDay >= firstDay && mappedDay <= lastDay;
    })
    .map((concept) => concept.slug);
}

function makeQuestions(day) {
  const dayNumber = day.dayNumber;
  const isCheckpoint = [11, 20, 29].includes(dayNumber);
  const priorConcepts = conceptsInRange(1, dayNumber - 1);
  const dayConcepts = day.concepts.length ? day.concepts : day.challengeConcepts;
  const quizPool = uniqueQuestions(
    conceptQuestionPool(dayConcepts),
    legacyPool(day.sourceDays, ["quiz"]),
    conceptQuestionPool(priorConcepts),
    legacyPool([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14], ["quiz"]),
  );
  const quiz = quizPool.slice(0, 10).map(mapQuestion);
  assert(quiz.length === 10, `Day ${dayNumber} needs ten unique quiz questions.`);

  let dayTestPool;
  let dayTestCount = 5;
  if (isCheckpoint) {
    const [rangeStart, rangeEnd] = checkpointRange(dayNumber);
    dayTestCount = dayNumber === 29 ? 50 : 25;
    dayTestPool = uniqueQuestions(
      conceptQuestionPool(conceptsInRange(rangeStart, rangeEnd)),
      legacyPool(day.sourceDays),
      legacyPool(Array.from({ length: 14 }, (_, index) => index + 1)),
    ).filter((question) => !quizPool.slice(0, 10).some((quizQuestion) => questionKey(quizQuestion) === questionKey(question)));
  } else {
    dayTestPool = uniqueQuestions(
      legacyPool(day.sourceDays, ["dayTest"]),
      conceptQuestionPool(dayConcepts),
      quizPool,
    );
  }
  const dayTest = dayTestPool.slice(0, dayTestCount).map(mapQuestion);
  assert(dayTest.length === dayTestCount, `Day ${dayNumber} needs ${dayTestCount} unique day-test questions.`);

  return { quiz, dayTest };
}

function shortParagraphs(text) {
  const sentences = String(text).replace(/\s+/g, " ").trim()
    .split(/(?<=[.!?])\s+(?=[A-Z0-9])/g)
    .filter(Boolean);
  const paragraphs = [];
  for (let index = 0; index < sentences.length; index += 3) {
    paragraphs.push(sentences.slice(index, index + 3).join(" "));
  }
  return paragraphs.join("\n\n");
}

function makeStudySections(day) {
  if ([11, 20, 29].includes(day.dayNumber)) return [];
  assert(day.sections.length >= 4 && day.sections.length <= 5, `Day ${day.dayNumber} needs four or five theory sections.`);

  return day.sections.map((title) => {
    const concept = chooseSectionConcept(title, coreConcepts);
    assert(concept, `Day ${day.dayNumber} section "${title}" needs a matching concept.`);
    const sectionKey = `${day.dayNumber}::${title}`;
    const focus = sectionCopy.sectionFocus[sectionKey];
    const body = shortParagraphs([focus, concept.explanation].filter(Boolean).join(" "));
    assert(sectionCopy.whyItMattersBySection[sectionKey], `Day ${day.dayNumber} section "${title}" needs authored "Why it matters" copy.`);
    const mistakes = (concept.mistakes ?? []).map((mistake) => ({
      wrong: mistake.wrong,
      correct: mistake.correct,
      explanation: mistake.explanation,
    }));
    return {
      title,
      body,
      inShort: concept.summary ?? concept.explanation.split(/[.!?]/, 1)[0],
      analogy: concept.realWorldAnalogy,
      syntax: concept.syntax,
      syntaxNotes: concept.syntaxNotes ?? [],
      commonMistakes: mistakes,
      whyItMatters: sectionCopy.whyItMattersBySection[sectionKey],
    };
  });
}

const usedChallengeSlugs = new Set();
function chooseChallenges(day) {
  const slugs = [...new Set(day.challengeConcepts)];
  const chosen = [];
  for (const difficulty of ["Easy", "Medium", "Hard"]) {
    const matchesDay = (candidate) =>
      candidate.track === "core"
      && slugs.includes(candidate.conceptSlug)
      && !usedChallengeSlugs.has(candidate.slug);
    const problem = practiceProblems.find((candidate) => matchesDay(candidate) && candidate.difficulty === difficulty)
      ?? practiceProblems.find(matchesDay);
    assert(problem, `Day ${day.dayNumber} needs an unused ${difficulty} challenge with hidden tests.`);
    assert((problem.testCases ?? []).length === 6
      && problem.testCases.filter((item) => item.visible).length === 3
      && problem.testCases.filter((item) => !item.visible).length === 3,
    `${problem.slug} must have three visible and three hidden tests.`);
    usedChallengeSlugs.add(problem.slug);
    chosen.push(problem.slug);
  }
  return chosen;
}

function activityPlan(dayNumber) {
  if (dayNumber === 1) {
    return { warmupMinutes: 0, theoryMinutes: 30, examplesMinutes: 20, codingMinutes: 30, quizMinutes: 15, dayTestMinutes: 10, assignmentMinutes: 10 };
  }
  if ([11, 20].includes(dayNumber)) {
    return { warmupMinutes: 10, theoryMinutes: 0, examplesMinutes: 20, codingMinutes: 25, quizMinutes: 15, dayTestMinutes: 50, assignmentMinutes: 10 };
  }
  if (dayNumber === 29) {
    return { warmupMinutes: 10, theoryMinutes: 0, examplesMinutes: 20, codingMinutes: 25, quizMinutes: 10, dayTestMinutes: 60, assignmentMinutes: 10 };
  }
  return { warmupMinutes: 10, theoryMinutes: 25, examplesMinutes: 20, codingMinutes: 30, quizMinutes: 15, dayTestMinutes: 10, assignmentMinutes: 10 };
}

function enrichDay(day) {
  const planMinutes = activityPlan(day.dayNumber);
  const estimatedMinutes = Object.values(planMinutes).reduce((total, value) => total + value, 0);
  assert(estimatedMinutes >= 100 && estimatedMinutes <= 140, `Day ${day.dayNumber} must estimate between 100 and 140 minutes.`);
  const questions = makeQuestions(day);
  const examples = day.examples.map((conceptSlug) => {
    assert(conceptsBySlug.has(conceptSlug), `Day ${day.dayNumber} references missing example concept ${conceptSlug}.`);
    return { conceptSlug, estimatedMinutes: Math.floor(planMinutes.examplesMinutes / day.examples.length) };
  });
  assert(examples.length > 0, `Day ${day.dayNumber} needs at least one linked example.`);
  return {
    ...day,
    isCheckpoint: [11, 20, 29].includes(day.dayNumber),
    plan: { ...planMinutes, estimatedMinutes },
    objectives: day.sections.length ? day.sections : ["Review prior learning", "Solve mixed problems", "Use test results to plan the next review"],
    theory: makeStudySections(day),
    examples,
    challengeSlugs: chooseChallenges(day),
    quiz: questions.quiz,
    dayTest: questions.dayTest,
    warmup: [],
  };
}

assert(plan.version === CURRICULUM_VERSION, `The course plan must use curriculum version ${CURRICULUM_VERSION}.`);
assert(plan.days.length === LEARNING_DAYS
  && plan.days.every((day, index) => day.dayNumber === expectedDayNumbers[index]),
`The course plan must contain exactly Days 1 through ${LEARNING_DAYS} in order.`);
assert(concepts.length === 47, `The shared Concept Library should contain 47 concepts; found ${concepts.length}.`);
assert(practiceProblems.length === 235, `The shared practice bank should contain 235 problems; found ${practiceProblems.length}.`);
assert(Object.keys(courseDayMap).every((slug) => conceptsBySlug.has(slug)), "The course-day map contains an unknown concept slug.");
assert(concepts.filter((concept) => (concept.track ?? "core") === "core")
  .every((concept) => Number.isInteger(courseDayMap[concept.slug]) && courseDayMap[concept.slug] >= 1 && courseDayMap[concept.slug] <= LEARNING_DAYS),
"Every core concept must map to a learning day.");
assert(concepts.filter((concept) => (concept.track ?? "core") === "beyond")
  .every((concept) => courseDayMap[concept.slug] === undefined),
"Beyond concepts must not map to course completion.");

const curriculumDays = plan.days.map((day) => enrichDay(day));
const sectionMismatches = findSectionMismatches(curriculumDays, (day, title) => (
  day.theory.find((section) => section.title === title)?.body ?? ""
));
if (sectionMismatches.length) {
  for (const mismatch of sectionMismatches) {
    console.error(`Day ${mismatch.dayNumber} section "${mismatch.title}" does not match its body.`);
  }
  throw new Error(`Curriculum validation found ${sectionMismatches.length} section/title mismatch(es).`);
}
const selectedRange = batchNumber === null ? [1, LEARNING_DAYS] : dayBatches[batchNumber - 1];
const selectedDays = curriculumDays.filter((day) => day.dayNumber >= selectedRange[0] && day.dayNumber <= selectedRange[1]);
for (const day of curriculumDays) {
  assert(day.quiz.length === 10, `Day ${day.dayNumber} must have ten quiz questions.`);
  assert(day.dayTest.length === ([11, 20, 29].includes(day.dayNumber) ? (day.dayNumber === 29 ? 50 : 25) : 5),
    `Day ${day.dayNumber} has the wrong day-test size.`);
  assert(day.challengeSlugs.length === 3, `Day ${day.dayNumber} must have three coding challenges.`);
  const { estimatedMinutes, ...activityMinutes } = day.plan;
  assert(estimatedMinutes === Object.values(activityMinutes).reduce((total, value) => total + value, 0),
  `Day ${day.dayNumber} plan minutes do not add up.`);
}
assert(curriculumDays[0].warmup.length === 0, "Day 1 must skip its warm-up recap.");
for (let index = 1; index < curriculumDays.length; index += 1) {
  curriculumDays[index].warmup = curriculumDays[index - 1].dayTest.slice(0, 5);
  assert(curriculumDays[index].warmup.length === 5, `Day ${curriculumDays[index].dayNumber} must have five recap questions.`);
}

if (process.argv.includes("--validate-only")) {
  const assessmentCount = selectedDays.reduce((total, day) => total + day.warmup.length + day.quiz.length + day.dayTest.length, 0);
  const batchLabel = batchNumber === null ? "all days" : `batch ${batchNumber}, Days ${selectedRange[0]}-${selectedRange[1]}`;
  console.info(`Validated curriculum v${CURRICULUM_VERSION} ${batchLabel}: ${selectedDays.length} days, ${assessmentCount} assessment questions, ${selectedDays.reduce((total, day) => total + day.challengeSlugs.length, 0)} linked practice challenges.`);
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

async function upsertRows(table, rows, onConflict, context) {
  if (rows.length === 0) return [];
  const { data, error } = await supabase.from(table).upsert(rows, { onConflict }).select();
  if (error) throw new Error(`${context}: ${error.message}`);
  return data ?? [];
}

const dayRows = selectedDays.map((day) => ({
  day_number: day.dayNumber,
  title: day.title,
  summary: `${day.summary}\n\nLearning objectives:\n${day.objectives.map((item) => `- ${item}`).join("\n")}`,
  curriculum_version: CURRICULUM_VERSION,
  week_number: day.week,
  is_checkpoint: day.isCheckpoint,
  today_goal: day.goal,
  build_summary: day.build,
  warmup_minutes: day.plan.warmupMinutes,
  theory_minutes: day.plan.theoryMinutes,
  examples_minutes: day.plan.examplesMinutes,
  coding_minutes: day.plan.codingMinutes,
  quiz_minutes: day.plan.quizMinutes,
  day_test_minutes: day.plan.dayTestMinutes,
  assignment_minutes: day.plan.assignmentMinutes,
  estimated_minutes: day.plan.estimatedMinutes,
  published: false,
}));
await upsertRows("days", dayRows, "day_number", "Could not stage curriculum days");

const exampleConceptSlugs = [...new Set(selectedDays.flatMap((day) => day.examples.map((example) => example.conceptSlug)))];
const challengeSlugs = [...new Set(selectedDays.flatMap((day) => day.challengeSlugs))];
const [{ data: conceptRows, error: conceptError }, { data: problemRows, error: problemError }] = await Promise.all([
  supabase.from("concepts").select("id,slug").in("slug", exampleConceptSlugs),
  supabase.from("practice_problems").select("id,slug").in("slug", challengeSlugs),
]);
if (conceptError || !conceptRows) throw new Error(`Could not resolve example concepts: ${conceptError?.message ?? "No concepts returned."}`);
if (problemError || !problemRows) throw new Error(`Could not resolve practice challenges: ${problemError?.message ?? "No problems returned."}`);
const conceptIdBySlug = new Map(conceptRows.map((row) => [row.slug, row.id]));
const problemIdBySlug = new Map(problemRows.map((row) => [row.slug, row.id]));
assert(exampleConceptSlugs.every((slug) => conceptIdBySlug.has(slug)), "Run npm run seed:concepts before seeding the curriculum.");
assert(challengeSlugs.every((slug) => problemIdBySlug.has(slug)), "Run npm run seed:concepts before seeding the curriculum.");

const exampleConceptIds = [...new Set([...conceptIdBySlug.values()])];
const { data: conceptExamples, error: examplesError } = await supabase
  .from("concept_examples").select("id,concept_id,position").in("concept_id", exampleConceptIds);
if (examplesError || !conceptExamples) throw new Error(`Could not resolve linked examples: ${examplesError?.message ?? "No examples returned."}`);
const exampleIdByConcept = new Map(conceptExamples.map((example) => [example.concept_id, example.id]));

for (const day of selectedDays) {
  const lesson = await upsertRows("lessons", [{
    day_number: day.dayNumber,
    curriculum_version: CURRICULUM_VERSION,
    title: day.title,
    summary: day.summary,
    position: 1,
    published: true,
  }], "day_number,curriculum_version,position", `Could not seed Day ${day.dayNumber} lesson`);
  const lessonId = lesson[0]?.id;
  if (!lessonId) throw new Error(`Day ${day.dayNumber} lesson was not returned.`);

  const sectionMinutes = day.theory.length
    ? Math.floor(day.plan.theoryMinutes / day.theory.length)
    : 0;
  const sectionRows = day.theory.map((section, index) => ({
    lesson_id: lessonId,
    day_number: day.dayNumber,
    title: section.title,
    body: section.body,
    in_short: section.inShort,
    analogy: section.analogy,
    syntax_code: section.syntax,
    syntax_notes: section.syntaxNotes,
    common_mistakes: section.commonMistakes,
    why_it_matters: section.whyItMatters,
    estimated_minutes: sectionMinutes + (index < day.plan.theoryMinutes % Math.max(day.theory.length, 1) ? 1 : 0),
    position: index + 1,
    published: true,
  }));
  await upsertRows("lesson_sections", sectionRows, "lesson_id,position", `Could not seed Day ${day.dayNumber} theory`);

  const assessmentRows = [
    ...(day.warmup.length ? [{
      type: "warmup",
      title: `Day ${day.dayNumber - 1} recap`,
      questions: day.warmup,
      recapDayNumber: day.dayNumber - 1,
      estimatedMinutes: day.plan.warmupMinutes,
      timerMinutes: null,
    }] : []),
    {
      type: "quiz",
      title: `${day.title}: 10-question quiz`,
      questions: day.quiz,
      recapDayNumber: null,
      estimatedMinutes: day.plan.quizMinutes,
      timerMinutes: null,
    },
    {
      type: "day_test",
      title: day.isCheckpoint ? `${day.title}: mixed checkpoint` : `${day.title}: completion test`,
      questions: day.dayTest,
      recapDayNumber: null,
      estimatedMinutes: day.plan.dayTestMinutes,
      timerMinutes: day.dayNumber === 11 || day.dayNumber === 20 ? 50 : day.dayNumber === 29 ? 60 : null,
    },
  ];

  for (const assessment of assessmentRows) {
    const quiz = await upsertRows("quizzes", [{
      day_number: day.dayNumber,
      curriculum_version: CURRICULUM_VERSION,
      quiz_type: assessment.type,
      recap_day_number: assessment.recapDayNumber,
      title: assessment.title,
      pass_percent: 70,
      estimated_minutes: assessment.estimatedMinutes,
      timer_minutes: assessment.timerMinutes,
      position: 1,
      published: true,
    }], "day_number,curriculum_version,quiz_type,position", `Could not seed Day ${day.dayNumber} ${assessment.type}`);
    const quizId = quiz[0]?.id;
    if (!quizId) throw new Error(`Day ${day.dayNumber} ${assessment.type} was not returned.`);
    const questionRows = assessment.questions.map(([prompt, options, correctIndex, difficulty, explanation], index) => ({
      quiz_id: quizId,
      position: index + 1,
      prompt,
      options,
      correct_answer: options[correctIndex],
      points: 1,
      difficulty,
      explanation,
      published: true,
    }));
    await upsertRows("questions", questionRows, "quiz_id,position", `Could not seed Day ${day.dayNumber} ${assessment.type} questions`);
  }

  const exampleRows = day.examples.map((example, index) => ({
    day_number: day.dayNumber,
    curriculum_version: CURRICULUM_VERSION,
    concept_example_id: exampleIdByConcept.get(conceptIdBySlug.get(example.conceptSlug)),
    position: index + 1,
    estimated_minutes: example.estimatedMinutes,
  }));
  await upsertRows("course_day_examples", exampleRows, "day_number,curriculum_version,position", `Could not link Day ${day.dayNumber} examples`);

  const challengeRows = day.challengeSlugs.map((slug, index) => ({
    day_number: day.dayNumber,
    curriculum_version: CURRICULUM_VERSION,
    practice_problem_id: problemIdBySlug.get(slug),
    position: index + 1,
    estimated_minutes: Math.floor(day.plan.codingMinutes / 3),
  }));
  await upsertRows("course_day_challenges", challengeRows, "day_number,curriculum_version,position", `Could not link Day ${day.dayNumber} challenges`);

  const assignment = await upsertRows("lesson_assignments", [{
    day_number: day.dayNumber,
    curriculum_version: CURRICULUM_VERSION,
    title: day.assignment.title,
    prompt: day.assignment.prompt,
    checklist: day.assignment.checklist,
    cheat_sheet: day.assignment.cheatSheet,
    estimated_minutes: day.plan.assignmentMinutes,
    published: true,
  }], "day_number,curriculum_version", `Could not seed Day ${day.dayNumber} assignment`);
  if (!assignment[0]?.id) throw new Error(`Day ${day.dayNumber} assignment was not returned.`);
}

for (const dayNumber of selectedDays.map((day) => day.dayNumber)) {
  await write(
    supabase.from("days").update({ published: true }).eq("day_number", dayNumber).eq("curriculum_version", CURRICULUM_VERSION),
    `Could not publish Day ${dayNumber}`,
  );
}

const assessmentCount = selectedDays.reduce((total, day) => total + day.warmup.length + day.quiz.length + day.dayTest.length, 0);
const batchLabel = batchNumber === null ? "all days" : `batch ${batchNumber}, Days ${selectedRange[0]}-${selectedRange[1]}`;
console.info(`Seeded and published curriculum v${CURRICULUM_VERSION} ${batchLabel}: ${selectedDays.length} days, ${challengeSlugs.length} linked challenges, and ${assessmentCount} assessment questions.`);
