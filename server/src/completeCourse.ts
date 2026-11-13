import { Router } from "express";
import { z } from "zod";
import { asyncRoute, currentUser, HttpError, requireUser } from "./http.js";
import { adminClient } from "./supabase.js";

export const completeCourseRouter = Router();
completeCourseRouter.use(requireUser);

const slugSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const quizSubmissionSchema = z.object({
  answers: z.array(z.object({
    questionId: z.string().uuid(),
    answerIndex: z.number().int().min(0).max(3),
  }).strict()).min(1).max(50),
}).strict();

export interface ScoredQuestion {
  id: string;
  correct_index: number;
  explanation: string;
}

export function scoreCompleteCourseQuiz(
  submitted: z.infer<typeof quizSubmissionSchema>,
  questions: ScoredQuestion[],
) {
  if (!questions.length) throw new HttpError(409, "This course quiz is not available yet.");
  const submittedById = new Map<string, number>();
  for (const answer of submitted.answers) {
    if (submittedById.has(answer.questionId)) {
      throw new HttpError(400, "Each quiz question can be answered only once.");
    }
    submittedById.set(answer.questionId, answer.answerIndex);
  }
  if (submittedById.size !== questions.length
    || questions.some((question) => !submittedById.has(question.id))
    || [...submittedById.keys()].some((id) => !questions.some((question) => question.id === id))) {
    throw new HttpError(400, "Submit one answer for every question in this quiz.");
  }
  const correctCount = questions.reduce(
    (count, question) => count + Number(submittedById.get(question.id) === question.correct_index),
    0,
  );
  const score = Math.round(correctCount * 100 / questions.length);
  return {
    score,
    passed: score >= 70,
    correctCount,
    feedback: questions.map((question) => ({
      questionId: question.id,
      correct: submittedById.get(question.id) === question.correct_index,
      explanation: question.explanation,
    })),
  };
}

function failOnQuery(error: { message: string } | null, message: string) {
  if (error) throw new HttpError(500, message);
}

async function getModule(slug: string) {
  const parsedSlug = slugSchema.parse(slug);
  const { data: moduleRow, error } = await adminClient
    .from("complete_course_modules")
    .select("id,slug,title,summary,position,published")
    .eq("slug", parsedSlug)
    .maybeSingle();
  failOnQuery(error, "Could not load this complete-course module.");
  if (!moduleRow) throw new HttpError(404, "Complete-course module not found.");
  if (!moduleRow.published) throw new HttpError(404, "This module is coming next.");
  return moduleRow;
}

completeCourseRouter.get("/complete-course/modules", asyncRoute(async (req, res) => {
  const user = currentUser(req);
  const [
    { data: modules, error: modulesError },
    { data: topics, error: topicsError },
    { data: progress, error: progressError },
    { data: attempts, error: attemptsError },
  ] = await Promise.all([
    adminClient.from("complete_course_modules")
      .select("id,slug,title,summary,position,published").order("position"),
    adminClient.from("complete_course_topics")
      .select("id,module_id,slug,title,summary,position,content,published")
      .eq("published", true).order("position"),
    adminClient.from("complete_course_topic_progress")
      .select("topic_id,passed,best_score,attempts").eq("user_id", user.id),
    adminClient.from("complete_course_module_attempts")
      .select("module_id,passed,score").eq("user_id", user.id),
  ]);
  failOnQuery(modulesError || topicsError || progressError || attemptsError, "Could not load complete-course progress.");

  const progressByTopic = new Map((progress ?? []).map((row) => [row.topic_id, row]));
  const completedModules = new Set((attempts ?? []).filter((row) => row.passed).map((row) => row.module_id));
  const responseModules = (modules ?? []).map((moduleRow) => {
    const moduleTopics = (topics ?? []).filter((topic) => topic.module_id === moduleRow.id);
    const modulePassed = completedModules.has(moduleRow.id);
    const total = moduleTopics.length;
    const completed = moduleTopics.filter((topic) => progressByTopic.get(topic.id)?.passed === true).length;
    return {
      id: moduleRow.id,
      slug: moduleRow.slug,
      title: moduleRow.title,
      summary: moduleRow.summary,
      position: moduleRow.position,
      available: moduleRow.published,
      topics: moduleTopics.map((topic) => {
        const state = progressByTopic.get(topic.id);
        const content = typeof topic.content === "object" && topic.content !== null
          ? topic.content as Record<string, unknown> : {};
        return {
          id: topic.id,
          slug: topic.slug,
          title: topic.title,
          summary: topic.summary,
          position: topic.position,
          sourceConceptSlug: typeof content.sourceConceptSlug === "string" ? content.sourceConceptSlug : null,
          completed: state?.passed === true,
        };
      }),
      completedTopics: completed,
      totalTopics: total,
      moduleTestPassed: modulePassed,
      progressPercent: total ? Math.round(completed * 100 / total) : 0,
    };
  });
  res.json({ modules: responseModules });
}));

completeCourseRouter.get("/complete-course/modules/:slug", asyncRoute(async (req, res) => {
  const moduleRow = await getModule(slugSchema.parse(req.params.slug));
  const user = currentUser(req);
  const [
    { data: topics, error: topicsError },
    { data: questions, error: questionsError },
    { data: progress, error: progressError },
    { data: attempts, error: attemptsError },
  ] = await Promise.all([
    adminClient.from("complete_course_topics")
      .select("id,slug,title,summary,position,content")
      .eq("module_id", moduleRow.id).eq("published", true).order("position"),
    adminClient.from("complete_course_module_questions")
      .select("id,prompt,options,position")
      .eq("module_id", moduleRow.id).order("position"),
    adminClient.from("complete_course_topic_progress")
      .select("topic_id,passed,best_score,attempts").eq("user_id", user.id),
    adminClient.from("complete_course_module_attempts")
      .select("passed,score,submitted_at").eq("module_id", moduleRow.id).eq("user_id", user.id)
      .order("submitted_at", { ascending: false }).limit(1),
  ]);
  failOnQuery(topicsError || questionsError || progressError || attemptsError, "Could not load this module.");
  const progressByTopic = new Map((progress ?? []).map((row) => [row.topic_id, row]));
  res.json({
    module: {
      id: moduleRow.id,
      slug: moduleRow.slug,
      title: moduleRow.title,
      summary: moduleRow.summary,
      position: moduleRow.position,
      topics: (topics ?? []).map((topic) => {
        const state = progressByTopic.get(topic.id);
        const content = typeof topic.content === "object" && topic.content !== null
          ? topic.content as Record<string, unknown> : {};
        return {
          id: topic.id,
          slug: topic.slug,
          title: topic.title,
          summary: topic.summary,
          position: topic.position,
          sourceConceptSlug: typeof content.sourceConceptSlug === "string" ? content.sourceConceptSlug : null,
          completed: state?.passed === true,
          bestScore: state?.best_score ?? 0,
        };
      }),
      moduleQuiz: (questions ?? []).map((question) => ({
        id: question.id,
        prompt: question.prompt,
        options: question.options,
      })),
      lastModuleTest: attempts?.[0]
        ? { passed: attempts[0].passed, score: attempts[0].score, submittedAt: attempts[0].submitted_at }
        : null,
    },
  });
}));

completeCourseRouter.get("/complete-course/topics/:slug", asyncRoute(async (req, res) => {
  const slug = slugSchema.parse(req.params.slug);
  const { data: topic, error } = await adminClient.from("complete_course_topics")
    .select("id,module_id,slug,title,summary,content,position")
    .eq("slug", slug).eq("published", true).maybeSingle();
  failOnQuery(error, "Could not load this complete-course topic.");
  if (!topic) throw new HttpError(404, "Complete-course topic not found.");
  const [{ data: moduleRow, error: moduleError }, { data: questions, error: questionsError }] = await Promise.all([
    adminClient.from("complete_course_modules").select("slug,title")
      .eq("id", topic.module_id).eq("published", true).maybeSingle(),
    adminClient.from("complete_course_topic_questions").select("id,prompt,options,position")
      .eq("topic_id", topic.id).order("position"),
  ]);
  failOnQuery(moduleError || questionsError, "Could not load this topic's content.");
  if (!moduleRow) throw new HttpError(404, "Complete-course module not found.");
  const user = currentUser(req);
  const { data: progress, error: progressError } = await adminClient.from("complete_course_topic_progress")
    .select("passed,best_score,attempts").eq("user_id", user.id).eq("topic_id", topic.id).maybeSingle();
  failOnQuery(progressError, "Could not load your topic progress.");
  res.json({
    topic: {
      id: topic.id,
      slug: topic.slug,
      moduleSlug: moduleRow.slug,
      moduleTitle: moduleRow.title,
      title: topic.title,
      summary: topic.summary,
      sourceConceptSlug: typeof topic.content?.sourceConceptSlug === "string" ? topic.content.sourceConceptSlug : null,
      content: topic.content,
      quiz: (questions ?? []).map((question) => ({
        id: question.id,
        prompt: question.prompt,
        options: question.options,
      })),
      passed: progress?.passed === true,
      bestScore: progress?.best_score ?? 0,
      attempts: progress?.attempts ?? 0,
    },
  });
}));

completeCourseRouter.post("/complete-course/topics/:slug/quiz", asyncRoute(async (req, res) => {
  const slug = slugSchema.parse(req.params.slug);
  const input = quizSubmissionSchema.parse(req.body);
  const user = currentUser(req);
  const { data: topic, error: topicError } = await adminClient.from("complete_course_topics")
    .select("id,module_id").eq("slug", slug).eq("published", true).maybeSingle();
  failOnQuery(topicError, "Could not verify this course topic.");
  if (!topic) throw new HttpError(404, "Complete-course topic not found.");
  const [
    { data: moduleRow, error: moduleError },
    { data: questions, error: questionsError },
  ] = await Promise.all([
    adminClient.from("complete_course_modules").select("id").eq("id", topic.module_id).eq("published", true).maybeSingle(),
    adminClient.from("complete_course_topic_questions")
      .select("id,correct_index,explanation").eq("topic_id", topic.id).order("position"),
  ]);
  failOnQuery(moduleError || questionsError, "Could not load topic quiz answers.");
  if (!moduleRow) throw new HttpError(404, "Complete-course module not found.");
  const result = scoreCompleteCourseQuiz(input, questions ?? []);
  const { data: previous, error: previousError } = await adminClient.from("complete_course_topic_progress")
    .select("passed,best_score,attempts,completed_at").eq("user_id", user.id).eq("topic_id", topic.id).maybeSingle();
  failOnQuery(previousError, "Could not load your previous topic attempts.");
  const passed = previous?.passed === true || result.passed;
  const completedAt = previous?.completed_at ?? (passed ? new Date().toISOString() : null);
  const { error: saveError } = await adminClient.from("complete_course_topic_progress").upsert({
    user_id: user.id,
    topic_id: topic.id,
    best_score: Math.max(previous?.best_score ?? 0, result.score),
    attempts: (previous?.attempts ?? 0) + 1,
    passed,
    completed_at: completedAt,
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id,topic_id" });
  failOnQuery(saveError, "Your quiz was graded, but topic progress could not be saved.");
  res.json({ score: result.score, passed: result.passed, topicCompleted: passed, feedback: result.feedback });
}));

completeCourseRouter.post("/complete-course/modules/:slug/test", asyncRoute(async (req, res) => {
  const moduleRow = await getModule(slugSchema.parse(req.params.slug));
  const input = quizSubmissionSchema.parse(req.body);
  const { data: questions, error: questionsError } = await adminClient.from("complete_course_module_questions")
    .select("id,correct_index,explanation").eq("module_id", moduleRow.id).order("position");
  failOnQuery(questionsError, "Could not load the module test.");
  if ((questions ?? []).length < 10) throw new HttpError(409, "This module test is not available yet.");
  const result = scoreCompleteCourseQuiz(input, questions ?? []);
  const user = currentUser(req);
  const { error: saveError } = await adminClient.from("complete_course_module_attempts").insert({
    user_id: user.id,
    module_id: moduleRow.id,
    score: result.score,
    passed: result.passed,
  });
  failOnQuery(saveError, "Your module test was graded, but the result could not be saved.");
  res.json({ score: result.score, passed: result.passed, feedback: result.feedback });
}));
