import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import type { CompleteCourseTopic } from "@python-mastery/contracts";
import { api } from "./lib/api";
import { normalizeArrayField } from "./lib/normalizers";
import TopicSidebar, { TopicBreadcrumbs, TopicPager, type LearningTopicGroup } from "./LearningNavigation";
import type { TryItExample } from "./TryItWorkspace";

interface CourseTopicLink {
  id: string;
  slug: string;
  title: string;
  summary: string;
  position: number;
  sourceConceptSlug: string | null;
  completed: boolean;
}

interface CourseModule {
  id: string;
  slug: string;
  title: string;
  summary: string;
  position: number;
  available: boolean;
  topics: CourseTopicLink[];
  completedTopics: number;
  totalTopics: number;
  moduleTestPassed: boolean;
  progressPercent: number;
}

interface QuizQuestion {
  id: string;
  prompt: string;
  options: string[];
}

interface ModuleDetail extends Omit<CourseModule, "available" | "completedTopics" | "totalTopics" | "progressPercent" | "moduleTestPassed"> {
  moduleQuiz: QuizQuestion[];
  lastModuleTest: { passed: boolean; score: number; submittedAt: string } | null;
}

interface QuizResult {
  score: number;
  passed: boolean;
  topicCompleted?: boolean;
  feedback: Array<{ questionId: string; correct: boolean; explanation: string }>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseCompleteCourseModules(value: unknown): CourseModule[] {
  return normalizeArrayField<unknown>(value, "modules").flatMap((raw) => {
    if (!isRecord(raw) || typeof raw.id !== "string" || typeof raw.slug !== "string"
      || typeof raw.title !== "string" || typeof raw.summary !== "string") return [];
    const topics = normalizeArrayField<unknown>(raw, "topics").flatMap((item) => (
      isRecord(item)
      && typeof item.id === "string"
      && typeof item.slug === "string"
      && typeof item.title === "string"
      && typeof item.summary === "string"
      && typeof item.position === "number"
        ? [{
          id: item.id,
          slug: item.slug,
          title: item.title,
          summary: item.summary,
          position: item.position,
          sourceConceptSlug: typeof item.sourceConceptSlug === "string" ? item.sourceConceptSlug : null,
          completed: item.completed === true,
        }]
        : []
    ));
    return [{
      id: raw.id,
      slug: raw.slug,
      title: raw.title,
      summary: raw.summary,
      position: typeof raw.position === "number" ? raw.position : 0,
      available: raw.available === true,
      topics,
      completedTopics: typeof raw.completedTopics === "number" ? raw.completedTopics : 0,
      totalTopics: typeof raw.totalTopics === "number" ? raw.totalTopics : topics.length,
      moduleTestPassed: raw.moduleTestPassed === true,
      progressPercent: typeof raw.progressPercent === "number" ? raw.progressPercent : 0,
    }];
  });
}

function parseQuestions(value: unknown): QuizQuestion[] {
  if (!isRecord(value)) return [];
  return parseQuestionRows(value.moduleQuiz);
}

function parseQuestionRows(value: unknown): QuizQuestion[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((raw) => (
    isRecord(raw)
    && typeof raw.id === "string"
    && typeof raw.prompt === "string"
    && Array.isArray(raw.options)
    && raw.options.length === 4
    && raw.options.every((option) => typeof option === "string")
      ? [{ id: raw.id, prompt: raw.prompt, options: raw.options }]
      : []
  ));
}

function parseTopic(value: unknown): CompleteCourseTopic | null {
  if (!isRecord(value) || !isRecord(value.content)) return null;
  const content = value.content;
  const examples = Array.isArray(content.examples) ? content.examples.flatMap((example) => (
    isRecord(example)
    && typeof example.title === "string"
    && typeof example.code === "string"
    && typeof example.stdin === "string"
    && typeof example.expectedOutput === "string"
    && Array.isArray(example.steps)
    && example.steps.every((step) => typeof step === "string")
      ? [{ title: example.title, code: example.code, stdin: example.stdin, expectedOutput: example.expectedOutput, steps: example.steps }]
      : []
  )) : [];
  const commonMistakes = Array.isArray(content.commonMistakes) ? content.commonMistakes.flatMap((mistake) => (
    isRecord(mistake)
    && typeof mistake.mistake === "string"
    && typeof mistake.correction === "string"
    && typeof mistake.reason === "string"
      ? [{ mistake: mistake.mistake, correction: mistake.correction, reason: mistake.reason }]
      : []
  )) : [];
  const practiceQuestions = Array.isArray(content.practiceQuestions) ? content.practiceQuestions.flatMap((item) => (
    isRecord(item)
    && typeof item.prompt === "string"
    && typeof item.answer === "string"
    && typeof item.explanation === "string"
      ? [{ prompt: item.prompt, answer: item.answer, explanation: item.explanation }]
      : []
  )) : [];
  const runLocalSteps = Array.isArray(content.runLocalSteps) && content.runLocalSteps.every((step) => typeof step === "string")
    ? content.runLocalSteps
    : [];
  const quiz = parseQuestionRows(value.quiz);
  if (
    typeof value.id !== "string"
    || typeof value.slug !== "string"
    || typeof value.moduleSlug !== "string"
    || typeof value.moduleTitle !== "string"
    || typeof value.title !== "string"
    || typeof value.summary !== "string"
    || typeof content.explanation !== "string"
    || typeof content.whyItMatters !== "string"
    || typeof content.realWorldExample !== "string"
    || typeof content.syntax !== "string"
    || typeof content.runnable !== "boolean"
    || examples.length !== (Array.isArray(content.examples) ? content.examples.length : 0)
    || commonMistakes.length !== (Array.isArray(content.commonMistakes) ? content.commonMistakes.length : 0)
    || practiceQuestions.length !== (Array.isArray(content.practiceQuestions) ? content.practiceQuestions.length : 0)
    || quiz.length !== (Array.isArray(value.quiz) ? value.quiz.length : 0)
  ) return null;
  return {
    id: value.id,
    slug: value.slug,
    moduleSlug: value.moduleSlug,
    moduleTitle: value.moduleTitle,
    title: value.title,
    summary: value.summary,
    sourceConceptSlug: typeof value.sourceConceptSlug === "string" ? value.sourceConceptSlug : null,
    content: {
      explanation: content.explanation,
      whyItMatters: content.whyItMatters,
      realWorldExample: content.realWorldExample,
      syntax: content.syntax,
      runnable: content.runnable,
      runLocalSteps,
      examples,
      commonMistakes,
      practiceQuestions,
    },
    quiz,
    passed: value.passed === true,
    bestScore: typeof value.bestScore === "number" ? value.bestScore : 0,
    attempts: typeof value.attempts === "number" ? value.attempts : 0,
  };
}

function answerPayload(questions: QuizQuestion[], answers: Record<string, number>) {
  return questions.map((question) => ({
    questionId: question.id,
    answerIndex: answers[question.id],
  }));
}

export default function CompleteCourseWorkspace({
  session,
  onBack,
  onOpenConcept,
  onTryExample,
  initialModuleSlug,
  initialTopicSlug,
  onRememberTopic,
}: {
  session: Session;
  onBack: () => void;
  onOpenConcept: (slug: string) => void;
  onTryExample: (example: TryItExample, conceptSlug?: string) => void;
  initialModuleSlug?: string | null;
  initialTopicSlug?: string | null;
  onRememberTopic: (moduleSlug: string, topicSlug: string) => void;
}) {
  const [modules, setModules] = useState<CourseModule[]>([]);
  const [selectedModuleSlug, setSelectedModuleSlug] = useState<string | null>(null);
  const [moduleDetail, setModuleDetail] = useState<ModuleDetail | null>(null);
  const [topic, setTopic] = useState<CompleteCourseTopic | null>(null);
  const [topicQuiz, setTopicQuiz] = useState<QuizQuestion[]>([]);
  const [topicAnswers, setTopicAnswers] = useState<Record<string, number>>({});
  const [moduleAnswers, setModuleAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<QuizResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const initialTarget = useRef({ moduleSlug: initialModuleSlug, topicSlug: initialTopicSlug });
  const initialTargetHandled = useRef(false);

  const loadModules = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const payload = await api<unknown>(session, "/complete-course/modules");
      setModules(parseCompleteCourseModules(payload));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load the Complete Course track.");
    } finally {
      setLoading(false);
    }
  }, [retry, session]);

  useEffect(() => { void loadModules(); }, [loadModules]);

  const loadModule = useCallback(async (slug: string) => {
    setSelectedModuleSlug(slug);
    setTopic(null);
    setResult(null);
    setError("");
    setLoading(true);
    setModuleDetail(null);
    try {
      const payload = await api<unknown>(session, `/complete-course/modules/${slug}`);
      if (!isRecord(payload) || !isRecord(payload.module)) throw new Error("The module response was incomplete.");
      const row = payload.module;
      const moduleTopics = normalizeArrayField<CourseTopicLink>(row, "topics");
      setModuleDetail({
        id: typeof row.id === "string" ? row.id : "",
        slug: typeof row.slug === "string" ? row.slug : slug,
        title: typeof row.title === "string" ? row.title : "Module",
        summary: typeof row.summary === "string" ? row.summary : "",
        position: typeof row.position === "number" ? row.position : 0,
        topics: moduleTopics,
        moduleQuiz: parseQuestions(row),
        lastModuleTest: isRecord(row.lastModuleTest)
          && typeof row.lastModuleTest.passed === "boolean"
          && typeof row.lastModuleTest.score === "number"
          && typeof row.lastModuleTest.submittedAt === "string"
          ? {
            passed: row.lastModuleTest.passed,
            score: row.lastModuleTest.score,
            submittedAt: row.lastModuleTest.submittedAt,
          }
          : null,
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load this module.");
    } finally {
      setLoading(false);
    }
  }, [session]);

  const loadTopic = useCallback(async (slug: string) => {
    setTopic(null);
    setResult(null);
    setTopicAnswers({});
    setError("");
    setLoading(true);
    try {
      const payload = await api<unknown>(session, `/complete-course/topics/${slug}`);
      if (!isRecord(payload) || !isRecord(payload.topic)) throw new Error("The topic response was incomplete.");
      const row = payload.topic;
      const parsedTopic = parseTopic(row);
      if (!parsedTopic) throw new Error("The topic lesson content was incomplete.");
      setTopic(parsedTopic);
      setTopicQuiz(parsedTopic.quiz);
      onRememberTopic(parsedTopic.moduleSlug, parsedTopic.slug);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load this topic.");
    } finally {
      setLoading(false);
    }
  }, [onRememberTopic, session]);

  useEffect(() => {
    const target = initialTarget.current;
    if (initialTargetHandled.current || !target.moduleSlug || !modules.length) return;
    const initialModule = modules.find((item) => item.slug === target.moduleSlug && item.available);
    if (!initialModule) return;
    initialTargetHandled.current = true;
    void (async () => {
      await loadModule(initialModule.slug);
      if (target.topicSlug) await loadTopic(target.topicSlug);
    })();
  }, [loadModule, loadTopic, modules]);

  const orderedTopics = useMemo(
    () => [...(moduleDetail?.topics ?? [])].sort((a, b) => a.position - b.position),
    [moduleDetail?.topics],
  );
  const activeTopicIndex = orderedTopics.findIndex((item) => item.slug === topic?.slug);
  const topicGroups: LearningTopicGroup[] = moduleDetail ? [{
    id: moduleDetail.slug,
    title: moduleDetail.title,
    items: orderedTopics.map((item) => ({
      id: item.slug,
      title: item.title,
      completed: item.completed,
      locked: false,
    })),
  }] : [];

  const submitTopicQuiz = async () => {
    if (!topic || topicQuiz.length !== 4 || topicQuiz.some((question) => topicAnswers[question.id] === undefined)) return;
    setSaving(true);
    setError("");
    try {
      const response = await api<QuizResult>(session, `/complete-course/topics/${topic.slug}/quiz`, {
        method: "POST",
        body: JSON.stringify({ answers: answerPayload(topicQuiz, topicAnswers) }),
      });
      await Promise.all([loadModules(), selectedModuleSlug ? loadModule(selectedModuleSlug) : Promise.resolve()]);
      if (response.topicCompleted) await loadTopic(topic.slug);
      setResult(response);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Your topic quiz could not be submitted.");
    } finally {
      setSaving(false);
    }
  };

  const submitModuleTest = async () => {
    if (!moduleDetail || moduleDetail.moduleQuiz.length < 10
      || moduleDetail.moduleQuiz.some((question) => moduleAnswers[question.id] === undefined)) return;
    setSaving(true);
    setError("");
    try {
      const response = await api<QuizResult>(session, `/complete-course/modules/${moduleDetail.slug}/test`, {
        method: "POST",
        body: JSON.stringify({ answers: answerPayload(moduleDetail.moduleQuiz, moduleAnswers) }),
      });
      setModuleAnswers({});
      await Promise.all([loadModules(), loadModule(moduleDetail.slug)]);
      setResult(response);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Your module test could not be submitted.");
    } finally {
      setSaving(false);
    }
  };

  const goToTopic = (nextIndex: number) => {
    const next = orderedTopics[nextIndex];
    if (next) void loadTopic(next.slug);
  };

  if (loading && !modules.length && !selectedModuleSlug) {
    return <section className="complete-course-workspace"><p className="glass-card concept-empty" role="status">Loading Complete Course modules…</p></section>;
  }

  if (error && !modules.length) {
    return (
      <section className="complete-course-workspace">
        <div className="notice error-notice" role="alert"><p>{error}</p><button className="secondary-button compact" onClick={() => setRetry((value) => value + 1)}>Retry</button></div>
      </section>
    );
  }

  if (!selectedModuleSlug) {
    return (
      <section className="complete-course-workspace page-enter" aria-labelledby="complete-course-title">
        <div className="workspace-heading">
          <div><span className="eyebrow">A SEPARATE LEARNING TRACK</span><h1 id="complete-course-title">Complete Course</h1><p>Study modules in any order. This track does not change your 30-day progress, rewards, or exam eligibility.</p></div>
          <button type="button" className="secondary-button" onClick={onBack}>Back to dashboard</button>
        </div>
        {error && <div className="notice error-notice" role="alert">{error}<button type="button" className="text-action" onClick={() => setRetry((value) => value + 1)}>Retry</button></div>}
        <div className="complete-course-module-grid">
          {modules.map((module) => (
            <button
              key={module.id}
              type="button"
              className={`complete-course-module glass-card${module.available ? "" : " complete-course-module-upcoming"}`}
              disabled={!module.available}
              onClick={() => void loadModule(module.slug)}
            >
              <span className="card-kicker">{module.available ? `MODULE ${module.position}` : "COMING NEXT"}</span>
              <strong>{module.title}</strong>
              <span>{module.summary}</span>
              {module.available ? (
                <>
                  <span className="complete-course-module-progress">{module.completedTopics}/{module.totalTopics} topics passed · {module.progressPercent}%</span>
                  <i aria-hidden="true"><b style={{ width: `${module.progressPercent}%` }} /></i>
                </>
              ) : <span className="complete-course-module-progress">Content is being prepared.</span>}
            </button>
          ))}
        </div>
      </section>
    );
  }

  const showModule = !topic;
  const content = topic?.content;
  return (
    <section className="complete-course-workspace page-enter" aria-labelledby="complete-course-title">
      {error && <div className="notice error-notice" role="alert"><p>{error}</p><button type="button" className="text-action" onClick={() => {
        if (topic) void loadTopic(topic.slug);
        else if (selectedModuleSlug) void loadModule(selectedModuleSlug);
      }}>Retry</button></div>}
      {loading && <p className="glass-card concept-empty" role="status">Loading course content…</p>}
      {showModule && moduleDetail && !loading && (
        <div className="complete-course-module-page">
          <TopicBreadcrumbs items={[
            { label: "Complete Course", onClick: () => { setSelectedModuleSlug(null); setModuleDetail(null); } },
            { label: moduleDetail.title },
          ]} />
          <div className="workspace-heading">
            <div><span className="eyebrow">MODULE {moduleDetail.position}</span><h1 id="complete-course-title">{moduleDetail.title}</h1><p>{moduleDetail.summary}</p></div>
            <button type="button" className="secondary-button" onClick={() => { setSelectedModuleSlug(null); setModuleDetail(null); }}>All modules</button>
          </div>
          <div className="complete-course-topic-list">
            {orderedTopics.map((item) => (
              <article className="complete-course-topic-row glass-card" key={item.id}>
                <div><span className="card-kicker">TOPIC {item.position}{item.completed ? " · PASSED" : ""}</span><h2>{item.title}</h2><p>{item.summary}</p></div>
                <div className="complete-course-topic-row-actions">
                  {item.sourceConceptSlug && <button type="button" className="text-action" onClick={() => onOpenConcept(item.sourceConceptSlug!)}>Open related concept</button>}
                  <button type="button" className="primary-button compact" onClick={() => void loadTopic(item.slug)}>Study topic</button>
                </div>
              </article>
            ))}
          </div>
          {moduleDetail.moduleQuiz.length >= 10 ? (
            <section className="glass-card complete-course-test" aria-labelledby="complete-course-test-title">
              <div className="workspace-heading"><div><span className="card-kicker">MODULE TEST · 70% TO PASS</span><h2 id="complete-course-test-title">Check your understanding</h2><p>Answers are graded by the server; passing records progress only for this separate track.</p></div></div>
              {moduleDetail.moduleQuiz.map((question, index) => (
                <fieldset className="complete-course-question" key={question.id}>
                  <legend>{index + 1}. {question.prompt}</legend>
                  {question.options.map((option, optionIndex) => (
                    <label className="complete-course-option" key={option}>
                      <input type="radio" name={`module-${question.id}`} checked={moduleAnswers[question.id] === optionIndex} onChange={() => setModuleAnswers((current) => ({ ...current, [question.id]: optionIndex }))} />
                      <span>{option}</span>
                    </label>
                  ))}
                </fieldset>
              ))}
              <button type="button" className="primary-button" disabled={saving || moduleDetail.moduleQuiz.some((question) => moduleAnswers[question.id] === undefined)} onClick={() => void submitModuleTest()}>
                {saving ? "Grading…" : "Submit module test"}
              </button>
              {moduleDetail.lastModuleTest && <p className="complete-course-test-result">Last result: {moduleDetail.lastModuleTest.score}% · {moduleDetail.lastModuleTest.passed ? "Passed" : "Try again"}</p>}
              {result && <p className="complete-course-test-result" role="status">This attempt: {result.score}% · {result.passed ? "Passed" : "Keep practicing"}</p>}
            </section>
          ) : <p className="notice">The module test will appear when this module’s question bank is ready.</p>}
        </div>
      )}
      {topic && content && !loading && moduleDetail && (
        <div className="complete-course-topic-layout">
          <TopicSidebar title="Complete Course topics" groups={topicGroups} activeId={topic.slug} onSelect={(item) => {
            const index = orderedTopics.findIndex((candidate) => candidate.slug === item.id);
            if (index >= 0) goToTopic(index);
          }} />
          <article className="complete-course-topic-content">
            <TopicBreadcrumbs items={[
              { label: "Complete Course", onClick: () => { setSelectedModuleSlug(null); setModuleDetail(null); setTopic(null); } },
              { label: moduleDetail.title, onClick: () => setTopic(null) },
              { label: topic.title },
            ]} />
            <TopicPager
              previous={activeTopicIndex > 0 ? { label: orderedTopics[activeTopicIndex - 1].title, onClick: () => goToTopic(activeTopicIndex - 1) } : null}
              next={activeTopicIndex >= 0 && activeTopicIndex < orderedTopics.length - 1 ? { label: orderedTopics[activeTopicIndex + 1].title, onClick: () => goToTopic(activeTopicIndex + 1) } : null}
            />
            <div className="workspace-heading"><div><span className="eyebrow">{topic.moduleTitle}</span><h1 id="complete-course-title">{topic.title}</h1><p>{topic.summary}</p></div></div>
            {topic.sourceConceptSlug && <button className="secondary-button compact" type="button" onClick={() => onOpenConcept(topic.sourceConceptSlug!)}>Open the related Concept Library lesson</button>}
            <section className="glass-card complete-course-content-card"><h2>Understand the idea</h2><p>{content.explanation}</p><h3>Why it matters</h3><p>{content.whyItMatters}</p><h3>In a real program</h3><p>{content.realWorldExample}</p></section>
            <section className="glass-card complete-course-content-card"><h2>Syntax</h2><pre><code>{content.syntax}</code></pre></section>
            <section className="complete-course-example-grid" aria-label="Examples">
              {content.examples.map((example) => (
                <article className="glass-card complete-course-content-card" key={example.title}>
                  <h2>{example.title}</h2><pre><code>{example.code}</code></pre>
                  <h3>Expected output</h3><pre className="complete-course-output"><code>{example.expectedOutput}</code></pre>
                  <ol>{example.steps.map((step) => <li key={step}>{step}</li>)}</ol>
                  {content.runnable
                    ? <button type="button" className="primary-button compact" onClick={() => onTryExample({ title: example.title, code: example.code, input: example.stdin, expectedOutput: example.expectedOutput, runnable: true }, topic.sourceConceptSlug ?? undefined)}>Try it</button>
                    : null}
                </article>
              ))}
            </section>
            {!content.runnable && (
              <section className="glass-card complete-course-run-local"><h2>Run locally on Windows</h2><p>This topic needs your local Python environment and is not run in the browser.</p><ol>{content.runLocalSteps.map((step) => <li key={step}>{step}</li>)}</ol></section>
            )}
            <section className="glass-card complete-course-content-card"><h2>Common mistakes</h2>{content.commonMistakes.map((item) => <div className="complete-course-mistake" key={item.mistake}><strong>{item.mistake}</strong><p>{item.correction}</p><small>{item.reason}</small></div>)}</section>
            <section className="glass-card complete-course-content-card"><h2>Practice questions</h2>{content.practiceQuestions.map((item, index) => <details className="complete-course-practice" key={item.prompt}><summary>{index + 1}. {item.prompt}</summary><p><strong>Answer:</strong> {item.answer}</p><p>{item.explanation}</p></details>)}</section>
            <section className="glass-card complete-course-test" aria-labelledby="topic-quiz-title">
              <div><span className="card-kicker">TOPIC CHECK · 70% TO PASS</span><h2 id="topic-quiz-title">Quick quiz</h2><p>Passing marks this topic complete in the Complete Course track only.</p></div>
              {topicQuiz.map((question, index) => (
                <fieldset className="complete-course-question" key={question.id}>
                  <legend>{index + 1}. {question.prompt}</legend>
                  {question.options.map((option, optionIndex) => (
                    <label className="complete-course-option" key={option}>
                      <input type="radio" name={`topic-${question.id}`} checked={topicAnswers[question.id] === optionIndex} onChange={() => setTopicAnswers((current) => ({ ...current, [question.id]: optionIndex }))} />
                      <span>{option}</span>
                    </label>
                  ))}
                </fieldset>
              ))}
              <button type="button" className="primary-button" disabled={saving || topicQuiz.length !== 4 || topicQuiz.some((question) => topicAnswers[question.id] === undefined)} onClick={() => void submitTopicQuiz()}>
                {saving ? "Grading…" : topic.passed ? "Submit another attempt" : "Submit topic quiz"}
              </button>
              {result && <div className={`complete-course-test-result${result.passed ? " success" : ""}`} role="status"><strong>{result.score}% · {result.passed ? "Passed" : "Not passed yet"}</strong>{result.feedback.map((item) => <p key={item.questionId}>{item.correct ? "Correct. " : "Review: "}{item.explanation}</p>)}</div>}
              {topic.passed && !result && <p className="complete-course-test-result">Best score: {topic.bestScore}% · passed</p>}
            </section>
            <TopicPager
              previous={activeTopicIndex > 0 ? { label: orderedTopics[activeTopicIndex - 1].title, onClick: () => goToTopic(activeTopicIndex - 1) } : null}
              next={activeTopicIndex >= 0 && activeTopicIndex < orderedTopics.length - 1 ? { label: orderedTopics[activeTopicIndex + 1].title, onClick: () => goToTopic(activeTopicIndex + 1) } : null}
            />
          </article>
        </div>
      )}
    </section>
  );
}
