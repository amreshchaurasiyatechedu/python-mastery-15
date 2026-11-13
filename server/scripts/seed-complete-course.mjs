import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";
import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("../../", import.meta.url)));
const seeds = resolve(root, "supabase", "seeds");
const moduleCatalog = JSON.parse(await readFile(resolve(seeds, "complete_course_modules.json"), "utf8"));
const batch = JSON.parse(await readFile(resolve(seeds, "complete_course_m7.json"), "utf8"));
const selectedModule = process.argv.find((arg) => arg.startsWith("--module="))?.slice("--module=".length) ?? "M7";
const validateOnly = process.argv.includes("--validate-only");

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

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

function normalizeOutput(value) {
  return String(value).replace(/\r\n/g, "\n").replace(/(?:\r?\n)+$/, "");
}

function validateBatch() {
  assert(batch.version === 1, "The complete-course seed version is unsupported.");
  assert(Array.isArray(moduleCatalog) && moduleCatalog.length === 14, "The module catalog must contain M1 through M14.");
  assert(new Set(moduleCatalog.map((module) => module.slug)).size === moduleCatalog.length, "Module slugs must be unique.");
  assert(moduleCatalog.every((module, index) => module.position === index + 1), "Modules must be ordered from M1 to M14.");
  assert(batch.module.slug === "modules-and-packages", "The M7 batch must target the Modules and Packages module.");
  assert(batch.topics.length >= 1, "A module batch must contain topics.");
  assert(batch.moduleQuiz.length >= 10, "A module test must have at least ten questions.");
  const topicSlugs = new Set();
  for (const topic of batch.topics) {
    assert(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(topic.slug) && !topicSlugs.has(topic.slug), `Invalid or duplicate topic slug: ${topic.slug}`);
    topicSlugs.add(topic.slug);
    assert(topic.title && topic.summary && topic.content?.explanation && topic.content?.whyItMatters
      && topic.content?.realWorldExample && topic.content?.syntax, `${topic.slug} is missing required lesson sections.`);
    const titleWords = topic.title.toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length > 3);
    const body = `${topic.summary} ${topic.content.explanation} ${topic.content.whyItMatters}`.toLowerCase();
    assert(titleWords.some((word) => body.includes(word)), `${topic.slug} lesson body does not match its topic title.`);
    assert(Array.isArray(topic.content.examples) && topic.content.examples.length >= 2 && topic.content.examples.length <= 4,
      `${topic.slug} needs two to four examples.`);
    for (const [index, example] of topic.content.examples.entries()) {
      assert(example.title && example.code && typeof example.expectedOutput === "string"
        && Array.isArray(example.steps) && example.steps.length >= 2,
      `${topic.slug} example ${index + 1} needs code, documented output, and a step-by-step explanation.`);
      if (topic.content.runnable) {
        const output = runPython(example.code, example.stdin ?? "", `${topic.slug} example ${index + 1}`);
        assert(output === normalizeOutput(example.expectedOutput), `${topic.slug} example ${index + 1} output does not match its documentation.`);
      }
    }
    assert(Array.isArray(topic.content.commonMistakes) && topic.content.commonMistakes.length >= 2,
      `${topic.slug} needs at least two common mistakes.`);
    assert(Array.isArray(topic.content.practiceQuestions) && topic.content.practiceQuestions.length === 5,
      `${topic.slug} needs exactly five practice questions.`);
    assert(topic.content.practiceQuestions.every((item) => item.prompt && item.answer && item.explanation),
      `${topic.slug} has an incomplete practice question.`);
    assert(Array.isArray(topic.quiz) && topic.quiz.length === 4, `${topic.slug} must have four quiz questions.`);
    assert(topic.quiz.every((question) => question.prompt && question.explanation
      && question.options?.length === 4 && Number.isInteger(question.correctIndex)
      && question.correctIndex >= 0 && question.correctIndex < 4),
    `${topic.slug} has an incomplete or invalid quiz question.`);
    if (!topic.content.runnable) {
      assert(Array.isArray(topic.content.runLocalSteps) && topic.content.runLocalSteps.length >= 2,
        `${topic.slug} must show clear Run locally instructions.`);
    }
  }
  assert(batch.moduleQuiz.every((question) => question.prompt && question.explanation
    && question.options?.length === 4 && Number.isInteger(question.correctIndex)
    && question.correctIndex >= 0 && question.correctIndex < 4),
  "The module test contains an incomplete question.");
  console.info(`Validated ${selectedModule}: ${batch.topics.length} topics, ${batch.topics.reduce((sum, topic) => sum + topic.content.examples.length, 0)} examples, ${batch.topics.reduce((sum, topic) => sum + topic.content.practiceQuestions.length, 0)} practice questions, ${batch.topics.reduce((sum, topic) => sum + topic.quiz.length, 0)} topic quiz questions, ${batch.moduleQuiz.length} module-test questions.`);
}

assert(selectedModule === "M7", "Only the M7 content batch is available in this seed command.");
validateBatch();
if (validateOnly) process.exit(0);

dotenv.config({ path: resolve(root, "server", ".env") });
dotenv.config({ path: resolve(root, ".env") });
const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error("Supabase server credentials must be configured before seeding.");
}
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

const { data: savedModules, error: moduleError } = await supabase
  .from("complete_course_modules")
  .upsert(
    moduleCatalog.map((module) => ({ ...module, updated_at: new Date().toISOString() })),
    { onConflict: "slug", ignoreDuplicates: true },
  )
  .select("id,slug");
if (moduleError) throw new Error(`Could not seed complete-course modules: ${moduleError.message}`);
const { data: publishedModule, error: publishedModuleError } = await supabase
  .from("complete_course_modules")
  .upsert({ ...batch.module, published: true, updated_at: new Date().toISOString() }, { onConflict: "slug" })
  .select("id,slug")
  .single();
if (publishedModuleError || !publishedModule) {
  throw new Error(`Could not publish ${selectedModule}: ${publishedModuleError?.message ?? "No row returned."}`);
}
const moduleIdBySlug = new Map([...(savedModules ?? []), publishedModule].map((module) => [module.slug, module.id]));
const selectedModuleId = moduleIdBySlug.get(batch.module.slug);
if (!selectedModuleId) throw new Error("M7 was not returned after module upsert.");

const conceptSlugs = [...new Set(batch.topics.map((topic) => topic.sourceConceptSlug).filter(Boolean))];
const { data: concepts, error: conceptError } = conceptSlugs.length
  ? await supabase.from("concepts").select("id,slug").in("slug", conceptSlugs)
  : { data: [], error: null };
if (conceptError) throw new Error(`Could not resolve source concepts: ${conceptError.message}`);
const conceptIdBySlug = new Map((concepts ?? []).map((concept) => [concept.slug, concept.id]));
for (const slug of conceptSlugs) {
  if (!conceptIdBySlug.has(slug)) throw new Error(`Source concept ${slug} must be seeded before M7.`);
}

let exampleCount = 0;
let practiceCount = 0;
let topicQuestionCount = 0;
for (const topic of batch.topics) {
  const content = { ...topic.content, sourceConceptSlug: topic.sourceConceptSlug ?? null };
  const { data: savedTopic, error: topicError } = await supabase.from("complete_course_topics")
    .upsert({
      module_id: selectedModuleId,
      concept_id: topic.sourceConceptSlug ? conceptIdBySlug.get(topic.sourceConceptSlug) : null,
      slug: topic.slug,
      title: topic.title,
      summary: topic.summary,
      content,
      position: topic.position,
      published: true,
      updated_at: new Date().toISOString(),
    }, { onConflict: "slug" }).select("id").single();
  if (topicError || !savedTopic) throw new Error(`Could not seed ${topic.slug}: ${topicError?.message ?? "No row returned."}`);

  const { error: questionError } = await supabase.from("complete_course_topic_questions").upsert(
    topic.quiz.map((question, questionIndex) => ({
      topic_id: savedTopic.id,
      prompt: question.prompt,
      options: question.options,
      correct_index: question.correctIndex,
      explanation: question.explanation,
      position: questionIndex + 1,
    })),
    { onConflict: "topic_id,position" },
  );
  if (questionError) throw new Error(`Could not seed quiz for ${topic.slug}: ${questionError.message}`);
  exampleCount += topic.content.examples.length;
  practiceCount += topic.content.practiceQuestions.length;
  topicQuestionCount += topic.quiz.length;
}

const { error: moduleQuizError } = await supabase.from("complete_course_module_questions").upsert(
  batch.moduleQuiz.map((question, index) => ({
    module_id: selectedModuleId,
    prompt: question.prompt,
    options: question.options,
    correct_index: question.correctIndex,
    explanation: question.explanation,
    position: index + 1,
  })),
  { onConflict: "module_id,position" },
);
if (moduleQuizError) throw new Error(`Could not seed the M7 test: ${moduleQuizError.message}`);
console.info(`Seeded M7: ${batch.topics.length} topics, ${exampleCount} examples, ${practiceCount} practice questions, ${topicQuestionCount} topic quiz questions, ${batch.moduleQuiz.length} module-test questions. Safe to rerun.`);
