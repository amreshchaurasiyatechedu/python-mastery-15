import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";
import { readdir, readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("../../", import.meta.url)));
const seedsDirectory = resolve(root, "supabase/seeds");
const bank = JSON.parse(await readFile(resolve(seedsDirectory, "exam_bank_30_days.json"), "utf8"));
const conceptFiles = (await readdir(seedsDirectory)).filter((name) => /^concepts_.+\.json$/.test(name)).sort();
const conceptBatches = await Promise.all(conceptFiles.map(async (name) => (
  JSON.parse(await readFile(resolve(seedsDirectory, name), "utf8"))
)));
const concepts = conceptBatches.flatMap((batch) => batch.concepts ?? []);
const conceptsBySlug = new Map(concepts.map((concept) => [concept.slug, concept]));
const composition = { mcq: 20, variables: 10, collections: 10, logic: 5, coding: 2 };

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function stableUuid(key) {
  const digest = Buffer.from(createHash("sha1").update(`python-mastery-exam-bank-v1:${key}`).digest("hex").slice(0, 32), "hex");
  digest[6] = (digest[6] & 0x0f) | 0x50;
  digest[8] = (digest[8] & 0x3f) | 0x80;
  const hex = digest.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function runPython(code, stdin, context) {
  const result = spawnSync(process.env.PYTHON || "python", ["-I", "-c", code], {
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

assert(bank.version === 1, "The exam bank manifest must use version 1.");
assert(concepts.length === 47 && conceptsBySlug.size === 47, "The exam bank requires the validated 47-concept library.");
assert(Array.isArray(bank.codingQuestions) && bank.codingQuestions.length >= composition.coding * 3,
  `The exam bank needs at least ${composition.coding * 3} coding questions.`);

const assignedConcepts = Object.values(bank.categorySources).flat();
assert(new Set(assignedConcepts).size === assignedConcepts.length, "A concept can belong to only one exam category source.");
for (const slug of assignedConcepts) {
  assert(conceptsBySlug.has(slug), `Exam category source references unknown concept ${slug}.`);
  assert((conceptsBySlug.get(slug).track ?? "core") === "core", `${slug} is outside the learning track and cannot enter the final exam.`);
}

const remainingCoreConcepts = concepts.filter((concept) =>
  (concept.track ?? "core") === "core" && !assignedConcepts.includes(concept.slug));
const categorySources = {
  ...(bank.mcqUsesRemainingCoreConcepts ? { mcq: remainingCoreConcepts.map((concept) => concept.slug) } : {}),
  ...bank.categorySources,
};
const requiredBankCounts = Object.fromEntries(Object.entries(composition).map(([category, drawCount]) => [
  category,
  drawCount * 3,
]));
const objectiveRows = [];
const seenPrompts = new Set();
const sourceCounts = {};

for (const [category, slugs] of Object.entries(categorySources)) {
  sourceCounts[category] = 0;
  for (const slug of slugs) {
    const concept = conceptsBySlug.get(slug);
    assert(Array.isArray(concept.mcqs) && concept.mcqs.length === bank.questionsPerSourceConcept,
      `${slug} must contribute exactly ${bank.questionsPerSourceConcept} validated quiz questions.`);
    for (const [index, question] of concept.mcqs.entries()) {
      assert(question.options?.length === 4 && question.options.every((option) => typeof option === "string"),
        `${slug} question ${index + 1} needs four text options.`);
      assert(Number.isInteger(question.correctIndex) && question.correctIndex >= 0 && question.correctIndex < 4,
        `${slug} question ${index + 1} has an invalid correct answer.`);
      assert(question.explanation?.trim(), `${slug} question ${index + 1} needs an explanation.`);
      const promptKey = question.prompt.trim().toLocaleLowerCase();
      assert(promptKey && !seenPrompts.has(promptKey), `The exam bank repeats a prompt: ${question.prompt}`);
      seenPrompts.add(promptKey);
      objectiveRows.push({
        id: stableUuid(`${category}:${slug}:${index + 1}`),
        category,
        prompt: question.prompt,
        options: question.options,
        correct_answer: question.options[question.correctIndex],
        published: true,
      });
      sourceCounts[category] += 1;
    }
  }
  assert(sourceCounts[category] >= requiredBankCounts[category],
    `${category} needs at least ${requiredBankCounts[category]} objective questions; found ${sourceCounts[category]}.`);
}

const requiredSyllabusConcepts = [
  "dictionaries",
  "tuples",
  "sets",
  "standard-library-toolkit",
  "text-file-handling",
  "csv-and-json",
  "errors-and-exceptions",
  "classes-objects-encapsulation",
];
for (const slug of requiredSyllabusConcepts) {
  assert(assignedConcepts.includes(slug) || categorySources.mcq?.includes(slug),
    `The final exam bank does not cover ${slug}.`);
}

const codingRows = [];
const codingTestRows = [];
const seenCodingSlugs = new Set();
for (const problem of bank.codingQuestions) {
  assert(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(problem.slug) && !seenCodingSlugs.has(problem.slug),
    `Invalid or duplicate exam coding slug: ${problem.slug}`);
  seenCodingSlugs.add(problem.slug);
  assert(problem.prompt?.trim() && problem.referenceSolution?.trim(), `${problem.slug} needs a prompt and a server-side reference solution.`);
  assert(Array.isArray(problem.testCases) && problem.testCases.length >= 3,
    `${problem.slug} needs at least three hidden test cases.`);
  const questionId = stableUuid(`coding:${problem.slug}`);
  for (const [index, testCase] of problem.testCases.entries()) {
    assert(typeof testCase.stdin === "string" && typeof testCase.expectedOutput === "string",
      `${problem.slug} test ${index + 1} needs stdin and expected output.`);
    const output = runPython(problem.referenceSolution, testCase.stdin, `${problem.slug} reference test ${index + 1}`);
    const expected = testCase.expectedOutput.replace(/\r\n/g, "\n").replace(/(?:\r?\n)+$/, "");
    assert(output === expected, `${problem.slug} reference solution failed test ${index + 1}.`);
    codingTestRows.push({
      exam_question_id: questionId,
      stdin: testCase.stdin,
      expected_stdout: testCase.expectedOutput,
      position: index + 1,
    });
  }
  codingRows.push({
    id: questionId,
    category: "coding",
    prompt: problem.prompt,
    options: null,
    correct_answer: null,
    published: true,
  });
}

const questionRows = [...objectiveRows, ...codingRows];
const categoryCounts = {
  ...sourceCounts,
  coding: codingRows.length,
};
console.info(`Validated final-exam bank: ${JSON.stringify(categoryCounts)}; ${questionRows.length} questions total; ${codingTestRows.length} hidden coding test cases.`);

if (process.argv.includes("--validate-only")) process.exit(0);

dotenv.config({ path: resolve(root, "server", ".env") });
dotenv.config({ path: resolve(root, ".env") });
const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured in server/.env or the root .env file.");
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const { error: questionError } = await supabase.from("exam_questions").upsert(questionRows, { onConflict: "id" });
if (questionError) throw new Error(`Could not seed final-exam questions: ${questionError.message}`);
const { error: testError } = await supabase.from("test_cases").upsert(codingTestRows, {
  onConflict: "exam_question_id,position",
});
if (testError) throw new Error(`Could not seed final-exam coding tests: ${testError.message}`);

console.info(`Upserted ${questionRows.length} final-exam questions (${JSON.stringify(categoryCounts)}) and ${codingTestRows.length} hidden coding test cases.`);
