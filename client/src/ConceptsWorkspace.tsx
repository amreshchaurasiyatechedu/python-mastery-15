import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import type { Session } from "@supabase/supabase-js";
import { LEARNING_DAYS } from "@python-mastery/contracts";
import { api } from "./lib/api";
import { normalizeArrayField } from "./lib/normalizers";
import TopicSidebar, { TopicBreadcrumbs, TopicPager, type LearningTopicGroup } from "./LearningNavigation";
import type { TryItExample } from "./TryItWorkspace";
import { runPythonTestsInWorker, type PythonTestResult } from "./lib/pythonRunner";
import PythonCodeBlock from "./PythonCodeBlock";
import { getPythonMonacoTheme, registerPythonMonacoThemes, type AppTheme } from "./pythonCode";
import ResilientEditor from "./ResilientEditor";

type Difficulty = "Beginner" | "Intermediate" | "Advanced";
type ProblemDifficulty = "Easy" | "Medium" | "Hard";

interface ConceptSummary {
  id: string;
  slug: string;
  title: string;
  difficulty: Difficulty;
  track: "core" | "beyond";
  dayNumber: number | null;
  summary: string;
  unlocked: boolean;
}

interface Example {
  id?: string;
  title?: string | null;
  code?: string | null;
  stdin?: string | null;
  expectedOutput?: string | null;
  runnable?: boolean;
  runLocalNote?: string | null;
}

interface VisibleTest {
  input: string;
  expectedOutput: string;
}

interface ConceptProblem {
  id: string;
  slug: string;
  title: string;
  statement: string;
  inputFormat: string;
  outputFormat: string;
  constraints: string;
  difficulty: ProblemDifficulty;
  starterCode: string;
  hints: string[];
  visibleTests: VisibleTest[];
}

interface ConceptDetail extends ConceptSummary {
  explanation: string;
  analogy: string;
  syntax: string;
  syntaxNotes: Array<{ part: string; note?: string; explanation?: string }>;
  commonMistakes: Array<{ wrong: string; correct: string; explanation: string }>;
  examples: Example[];
  quiz: Array<{ id: string; prompt: string; options: string[]; correctIndex: number; explanation: string }>;
  problems: ConceptProblem[];
}

interface PracticeItem {
  id: string;
  slug: string;
  title: string;
  statement: string;
  difficulty: ProblemDifficulty;
  track: "core" | "beyond";
  dayNumber: number | null;
  concept: { slug: string; title: string };
  status: "solved" | "not-started";
}
interface ConceptProgress {
  slug: string;
  title: string;
  solved: number;
  total: number;
}

interface ProblemDetail extends Omit<ConceptProblem, "hints"> {
  hints: string[];
  concept: { slug: string; title: string };
}

type WorkerResult = PythonTestResult;
type RunnerResult = { results: WorkerResult[] } | { error: string };
function runPython(code: string, testCases: VisibleTest[]): Promise<RunnerResult> {
  return runPythonTestsInWorker(code, testCases).then((results) => ({ results }));
}

export default function ConceptsWorkspace({
  session,
  theme,
  onBack,
  initialSlug,
  onTryExample,
  onRememberConcept,
}: {
  session: Session;
  theme: AppTheme;
  onBack: () => void;
  initialSlug?: string | null;
  onTryExample: (example: TryItExample, conceptSlug?: string) => void;
  onRememberConcept?: (slug: string) => void;
}) {
  const [concepts, setConcepts] = useState<ConceptSummary[]>([]);
  const [items, setItems] = useState<PracticeItem[]>([]);
  const [detail, setDetail] = useState<ConceptDetail | null>(null);
  const [problem, setProblem] = useState<ProblemDetail | null>(null);
  const [tab, setTab] = useState<"concepts" | "practice">("concepts");
  const [search, setSearch] = useState("");
  const [day, setDay] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [selectedConcept, setSelectedConcept] = useState("");
  const [track, setTrack] = useState("");
  const [problemStatus, setProblemStatus] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [solvedCount, setSolvedCount] = useState(0);
  const [conceptProgress, setConceptProgress] = useState<ConceptProgress[]>([]);
  const [totalXp, setTotalXp] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exampleCode, setExampleCode] = useState("");
  const [exampleInput, setExampleInput] = useState("");
  const [problemCode, setProblemCode] = useState("");
  const [runnerResults, setRunnerResults] = useState<WorkerResult[] | null>(null);
  const [runnerError, setRunnerError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [saveFailed, setSaveFailed] = useState(false);
  const [hintLevel, setHintLevel] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [running, setRunning] = useState(false);

  const topicGroups: LearningTopicGroup[] = [
    {
      id: "course-concepts",
      title: `${LEARNING_DAYS}-day course`,
      items: concepts.filter((concept) => concept.track === "core").map((concept) => {
        const progress = conceptProgress.find((item) => item.slug === concept.slug);
        return {
          id: concept.slug,
          title: concept.title,
          completed: Boolean(progress && progress.total > 0 && progress.solved === progress.total),
          locked: !concept.unlocked,
        };
      }),
    },
    {
      id: "beyond-concepts",
      title: "Beyond the course",
      items: concepts.filter((concept) => concept.track === "beyond").map((concept) => {
        const progress = conceptProgress.find((item) => item.slug === concept.slug);
        return {
          id: concept.slug,
          title: concept.title,
          completed: Boolean(progress && progress.total > 0 && progress.solved === progress.total),
          locked: !concept.unlocked,
        };
      }),
    },
    ...(tab === "practice" ? [{
      id: "practice-problems",
      title: "Current practice page",
      items: items.map((item) => ({
        id: `problem-${item.id}`,
        title: item.title,
        targetId: `problem-${item.id}`,
        completed: item.status === "solved",
        locked: false,
      })),
    }] : []),
  ];

  const loadConcepts = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [result, progress] = await Promise.all([
        api<unknown>(session, "/concepts"),
        api<unknown>(session, "/practice/problems?page=1&pageSize=1"),
      ]);
      setConcepts(normalizeArrayField<ConceptSummary>(result, "concepts"));
      setConceptProgress(normalizeArrayField<ConceptProgress>(progress, "conceptProgress"));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load concepts.");
    } finally {
      setLoading(false);
    }
  }, [session]);

  const loadProblems = useCallback(async () => {
    const params = new URLSearchParams({ page: String(page), pageSize: "20" });
    if (search.trim()) params.set("search", search.trim());
    if (day) params.set("day", day);
    if (difficulty) params.set("difficulty", difficulty);
    if (problemStatus) params.set("status", problemStatus);
    if (selectedConcept) params.set("concept", selectedConcept);
    if (track) params.set("track", track);
    try {
      const [result, rewards] = await Promise.all([
        api<unknown>(session, `/practice/problems?${params}`),
        api<{ totalXp: number }>(session, "/gamification"),
      ]);
      setItems(normalizeArrayField<PracticeItem>(result, "items"));
      if (typeof result === "object" && result !== null && !Array.isArray(result)) {
        const values = result as Record<string, unknown>;
        setTotal(typeof values.total === "number" ? values.total : 0);
        setSolvedCount(typeof values.solvedCount === "number" ? values.solvedCount : 0);
      } else {
        setTotal(0);
        setSolvedCount(0);
      }
      setConceptProgress(normalizeArrayField<ConceptProgress>(result, "conceptProgress"));
      setTotalXp(rewards.totalXp);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load practice problems.");
    }
  }, [day, difficulty, page, problemStatus, search, selectedConcept, session, track]);

  useEffect(() => { void loadConcepts(); }, [loadConcepts]);
  useEffect(() => {
    if (concepts.length && initialSlug && concepts.some((concept) => concept.slug === initialSlug)) {
      void openConcept(initialSlug);
    }
  }, [concepts, initialSlug]);
  useEffect(() => {
    if (tab === "practice" && !detail && !problem) void loadProblems();
  }, [tab, detail, problem, loadProblems]);

  const filteredConcepts = useMemo(() => concepts.filter((concept) => {
    const matchesSearch = !search || `${concept.title} ${concept.summary}`.toLowerCase().includes(search.toLowerCase());
    const matchesDay = !day || String(concept.dayNumber ?? "") === day;
    const matchesDifficulty = !difficulty || concept.difficulty === difficulty;
    const matchesTrack = !track || concept.track === track;
    return matchesSearch && matchesDay && matchesDifficulty && matchesTrack;
  }), [concepts, day, difficulty, search, track]);

  async function openConcept(slug: string) {
    onRememberConcept?.(slug);
    setLoading(true);
    setError("");
    try {
      const result = await api<{ concept: ConceptDetail }>(session, `/concepts/${slug}`);
      if (!result?.concept || typeof result.concept !== "object") {
        throw new Error("The concept response is incomplete.");
      }
      const examples = normalizeArrayField<Example>(result.concept, "examples").map((example) => ({
        id: typeof example?.id === "string" ? example.id : undefined,
        title: typeof example?.title === "string" ? example.title : "Example",
        code: typeof example?.code === "string" ? example.code : "",
        stdin: typeof example?.stdin === "string" ? example.stdin : "",
        expectedOutput: typeof example?.expectedOutput === "string" ? example.expectedOutput : "",
        runnable: example?.runnable !== false,
        runLocalNote: typeof example?.runLocalNote === "string" ? example.runLocalNote : null,
      }));
      setDetail({
        ...result.concept,
        syntaxNotes: normalizeArrayField(result.concept, "syntaxNotes"),
        commonMistakes: normalizeArrayField(result.concept, "commonMistakes"),
        examples,
        quiz: normalizeArrayField<ConceptDetail["quiz"][number]>(result.concept, "quiz").map((question) => ({
          ...question,
          options: Array.isArray(question?.options) ? question.options : [],
        })),
        problems: normalizeArrayField<ConceptProblem>(result.concept, "problems").map((item) => ({
          ...item,
          hints: normalizeArrayField(item, "hints"),
          visibleTests: normalizeArrayField(item, "visibleTests"),
        })),
      });
      setProblem(null);
      setExampleCode(examples[0]?.code ?? "");
      setExampleInput(examples[0]?.stdin ?? "");
      setProblemCode("");
      setAnswers({});
      setRunnerResults(null);
      setRunnerError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not open this concept.");
    } finally {
      setLoading(false);
    }
  }

  async function openProblem(id: string) {
    setLoading(true);
    setError("");
    try {
      const result = await api<{ problem: ProblemDetail }>(session, `/practice/problems/${id}`);
      if (!result?.problem || typeof result.problem !== "object") throw new Error("The practice problem response is incomplete.");
      setProblem({
        ...result.problem,
        hints: normalizeArrayField(result.problem, "hints"),
        visibleTests: normalizeArrayField(result.problem, "visibleTests"),
      });
      setDetail(null);
      setProblemCode(result.problem.starterCode);
      setHintLevel(0);
      setRunnerResults(null);
      setRunnerError("");
      setSaveMessage("");
      setSaveFailed(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not open this problem.");
    } finally {
      setLoading(false);
    }
  }

  async function execute(code: string, tests: VisibleTest[]) {
    setRunning(true);
    setRunnerError("");
    setRunnerResults(null);
    try {
      const result = await runPython(code, tests);
      if ("error" in result) setRunnerError(result.error);
      else setRunnerResults(result.results);
      return result;
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "Python execution failed.";
      setRunnerError(message);
      return { error: message };
    } finally {
      setRunning(false);
    }
  }

  async function submitProblem() {
    if (!problem) return;
    setSaveMessage("");
    setSaving(true);
    const result = await execute(problemCode, problem.visibleTests);
    if ("error" in result) {
      setSaveMessage("Run results could not be saved because Python execution failed.");
      setSaving(false);
      return;
    }
    try {
      const saved = await api<{ passedTests: number; totalTests: number }>(session, "/practice/submissions", {
        method: "POST",
        body: JSON.stringify({
          problemId: problem.id,
          code: problemCode,
        }),
      });
      setSaveMessage(`${saved.passedTests}/${saved.totalTests} visible tests passed. Run history saved.`);
      setSaveFailed(false);
      void loadProblems();
    } catch (reason) {
      setSaveMessage(reason instanceof Error
        ? `Results are shown above, but history could not be saved: ${reason.message}`
        : "Results are shown above, but history could not be saved.");
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  }

  function closeDetail() {
    setDetail(null);
    setProblem(null);
    setError("");
    setRunnerResults(null);
  }

  if (detail) {
    const activeIndex = concepts.findIndex((concept) => concept.slug === detail.slug);
    const previousConcept = activeIndex > 0 ? concepts[activeIndex - 1] : null;
    const nextConcept = activeIndex >= 0 ? concepts[activeIndex + 1] ?? null : null;
    const previousTopic = previousConcept?.unlocked
      ? { label: previousConcept.title, onClick: () => void openConcept(previousConcept.slug) }
      : null;
    const nextTopic = nextConcept?.unlocked
      ? { label: nextConcept.title, onClick: () => void openConcept(nextConcept.slug) }
      : null;
    return (
      <div className="learning-topic-page-layout">
        <TopicSidebar title="Concept topics" groups={topicGroups} activeId={detail.slug} onSelect={(item) => {
          if (item.id.startsWith("problem-")) void openProblem(item.id.slice("problem-".length));
          else void openConcept(item.id);
        }} />
        <motion.section className="concept-page concept-page-with-sidebar page-enter" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <TopicBreadcrumbs items={[
          { label: "Concept Library", onClick: closeDetail },
          { label: detail.title },
        ]} />
        <TopicPager previous={previousTopic} next={nextTopic} />
        <button className="back-button" onClick={closeDetail}>← Back to Concept Library</button>
        <div className="workspace-heading">
          <span className="eyebrow">{detail.track === "core" ? `DAY ${detail.dayNumber}` : `BEYOND ${LEARNING_DAYS} DAYS`}</span>
          <h1>{detail.title}</h1>
          <span className="concept-difficulty">{detail.difficulty}</span>
          <p>{detail.summary}</p>
        </div>
        <section className="glass-card concept-content-card">
          <h2>Simple explanation</h2>
          <p>{detail.explanation}</p>
          <p><strong>Think of it like this:</strong> {detail.analogy}</p>
        </section>
        <section className="glass-card concept-content-card">
          <h2>Syntax</h2>
          <PythonCodeBlock code={detail.syntax} label="Syntax" />
          <ul>{detail.syntaxNotes.map((note, index) => <li key={`${note.part}-${index}`}><code>{note.part}</code> — {note.note ?? note.explanation}</li>)}</ul>
        </section>
        {detail.examples.map((example, index) => (
          <section className="glass-card concept-content-card" key={example.id ?? `${detail.slug}-example-${index}`}>
            <h2>{example.title ?? "Example"}</h2>
            <PythonCodeBlock code={example.code ?? ""} label="Example" kind="example" />
            <button
              className="secondary-button compact"
              type="button"
              onClick={() => onTryExample({
                title: example.title ?? "Concept example",
                code: example.code ?? "",
                input: example.stdin ?? "",
                expectedOutput: example.expectedOutput ?? "",
                runnable: example.runnable !== false,
                runLocalNote: example.runLocalNote,
              }, detail.slug)}
            >Try it yourself</button>
            <PythonCodeBlock code={example.expectedOutput ?? ""} label="Output" kind="output" />
            {example.runnable === false
              ? <div className="run-locally-note"><strong>Run locally</strong><p>{example.runLocalNote ?? "Run locally to try this example."}</p></div>
              : index === 0 && (
                <>
                  <h3>Run this example</h3>
                  <Suspense fallback={<div className="concept-editor-loading">Loading Python editor…</div>}>
                    <ResilientEditor height="260px" language="python" theme={getPythonMonacoTheme(theme)} beforeMount={registerPythonMonacoThemes} value={exampleCode} onChange={(value) => setExampleCode(value ?? "")} options={{ minimap: { enabled: false }, fontSize: 13, scrollBeyondLastLine: false, automaticLayout: true }} />
                  </Suspense>
                  <label htmlFor="concept-example-input">Input <span>(optional)</span></label>
                  <textarea
                    id="concept-example-input"
                    className="concept-example-input"
                    rows={3}
                    value={exampleInput}
                    onChange={(event) => setExampleInput(event.target.value)}
                    placeholder="Leave empty if this example does not need input."
                    aria-label="Example input"
                  />
                  <div className="concept-actions">
                    <button className="primary-button compact" disabled={running} onClick={() => void execute(exampleCode, [{ input: exampleInput ?? "", expectedOutput: example.expectedOutput ?? "" }])}>{running ? "Running…" : "Run example"}</button>
                    <button className="secondary-button compact" onClick={() => {
                      setExampleCode(example.code ?? "");
                      setExampleInput(example.stdin ?? "");
                    }}>Reset</button>
                    <button className="secondary-button compact" onClick={() => setExampleCode("")}>Clear</button>
                  </div>
                  {runnerError && <p className="notice error-notice">{runnerError}</p>}
                  {runnerResults?.map((result, resultIndex) => <pre key={resultIndex} className={result.passed ? "runner-output success" : "runner-output failure"}><code>{result.error ?? result.actual}</code></pre>)}
                </>
              )}
          </section>
        ))}
        {detail.commonMistakes.length > 0 && (
          <section className="glass-card concept-content-card">
            <h2>Common mistakes</h2>
            {detail.commonMistakes.map((mistake, index) => (
              <div className="concept-mistake" key={index}>
                <pre><code>{mistake.wrong}</code></pre><pre><code>{mistake.correct}</code></pre>
                <p>{mistake.explanation}</p>
              </div>
            ))}
          </section>
        )}
        {detail.problems.length > 0 && (
          <section className="glass-card concept-content-card">
            <h2>Practice this concept</h2>
            {detail.problems.map((item) => <button key={item.id} className="concept-problem-link" onClick={() => void openProblem(item.id)}>{item.difficulty} · {item.title} →</button>)}
          </section>
        )}
        {detail.quiz.length > 0 && (
          <section className="glass-card concept-content-card">
            <h2>Quick quiz</h2>
            {detail.quiz.map((question) => (
              <div className="concept-quiz-question" key={question.id}>
                <h3>{question.prompt}</h3>
                {question.options.map((option, index) => (
                  <button key={index} className={answers[question.id] === index ? "concept-answer selected" : "concept-answer"} onClick={() => setAnswers((current) => ({ ...current, [question.id]: index }))}>{option}</button>
                ))}
                {answers[question.id] !== undefined && (
                  <p className={answers[question.id] === question.correctIndex ? "quiz-feedback correct" : "quiz-feedback incorrect"}>
                    {answers[question.id] === question.correctIndex ? "Correct. " : "Not quite. "}{question.explanation}
                  </p>
                )}
              </div>
            ))}
          </section>
        )}
        <TopicPager previous={previousTopic} next={nextTopic} />
        </motion.section>
      </div>
    );
  }

  if (problem) {
    const practiceIndex = items.findIndex((item) => item.id === problem.id);
    const previousProblem = practiceIndex > 0 ? items[practiceIndex - 1] : null;
    const nextProblem = practiceIndex >= 0 ? items[practiceIndex + 1] ?? null : null;
    const previousTopic = previousProblem
      ? { label: previousProblem.title, onClick: () => void openProblem(previousProblem.id) }
      : null;
    const nextTopic = nextProblem
      ? { label: nextProblem.title, onClick: () => void openProblem(nextProblem.id) }
      : null;
    return (
      <div className="learning-topic-page-layout">
        <TopicSidebar title="Concept topics" groups={topicGroups} activeId={`problem-${problem.id}`} onSelect={(item) => {
          if (item.id.startsWith("problem-")) void openProblem(item.id.slice("problem-".length));
          else void openConcept(item.id);
        }} />
        <motion.section className="concept-page concept-page-with-sidebar page-enter" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <TopicBreadcrumbs items={[
          { label: "Practice", onClick: closeDetail },
          { label: problem.concept.title },
          { label: problem.title },
        ]} />
        <TopicPager previous={previousTopic} next={nextTopic} />
        <button className="back-button" onClick={closeDetail}>← Back to Practice</button>
        <div className="workspace-heading"><span className="eyebrow">{problem.difficulty.toUpperCase()} PRACTICE</span><h1>{problem.title}</h1><p>{problem.statement}</p></div>
        <section className="glass-card concept-content-card">
          <h2>Input and output</h2><p><strong>Input:</strong> {problem.inputFormat}</p><p><strong>Output:</strong> {problem.outputFormat}</p><p><strong>Constraints:</strong> {problem.constraints}</p>
          <h2>Visible test cases</h2>
          {problem.visibleTests.map((test, index) => <div className="visible-test" key={index}><span>Input</span><pre><code>{test.input || "(empty)"}</code></pre><span>Expected output</span><pre><code>{test.expectedOutput}</code></pre></div>)}
          <label htmlFor="practice-code">Your Python solution</label>
          <Suspense fallback={<div className="concept-editor-loading">Loading Python editor…</div>}>
            <ResilientEditor height="320px" language="python" theme={getPythonMonacoTheme(theme)} beforeMount={registerPythonMonacoThemes} value={problemCode} onChange={(value) => setProblemCode(value ?? "")} options={{ minimap: { enabled: false }, fontSize: 13, scrollBeyondLastLine: false, automaticLayout: true }} />
          </Suspense>
          <div className="concept-actions"><button className="primary-button compact" disabled={running || saving} onClick={() => void submitProblem()}>{running ? "Running…" : saving ? "Saving…" : "Run tests"}</button><button className="secondary-button compact" onClick={() => setProblemCode(problem.starterCode)}>Reset</button><button className="secondary-button compact" onClick={() => setProblemCode("")}>Clear</button></div>
          <div className="concept-hints"><h3>Hints</h3>{problem.hints.slice(0, hintLevel).map((hint, index) => <p key={index}>{index + 1}. {hint}</p>)}{hintLevel < problem.hints.length && <button className="secondary-button compact" onClick={() => setHintLevel((level) => level + 1)}>Show hint {hintLevel + 1}</button>}</div>
          {runnerError && <p className="notice error-notice">{runnerError}</p>}
          {runnerResults && <div className="runner-results"><h3>Run results</h3>{runnerResults.map((result, index) => <p className={result.passed ? "runner-output success" : "runner-output failure"} key={index}>Test {index + 1}: {result.error ?? (result.passed ? "Passed" : `Expected ${result.expected}; received ${result.actual}`)}</p>)}</div>}
          {saveMessage && <p className="notice">{saveMessage}</p>}
          {saveFailed && runnerResults && <button className="secondary-button compact" disabled={saving || running} onClick={() => void submitProblem()}>{saving ? "Retrying…" : "Retry save"}</button>}
        </section>
        <TopicPager previous={previousTopic} next={nextTopic} />
        </motion.section>
      </div>
    );
  }

  return (
    <div className="learning-topic-page-layout">
      <TopicSidebar title="Concept topics" groups={topicGroups} activeId="concept-library" onSelect={(item) => {
        if (item.id.startsWith("problem-")) void openProblem(item.id.slice("problem-".length));
        else void openConcept(item.id);
      }} />
      <motion.section className="concept-page concept-page-with-sidebar page-enter" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      <div className="workspace-heading">
        <span className="eyebrow">LEARN AND PRACTICE</span><h1>Concept Library</h1>
        <p>Explore the Concept Library or browse Practice problems.</p>
      </div>
      <div className="concept-tabs">
        <button className={tab === "concepts" ? "nav-link nav-link-active" : "nav-link"} onClick={() => { setTab("concepts"); setDifficulty(""); setProblemStatus(""); setPage(1); }}>Concept Library</button>
        <button className={tab === "practice" ? "nav-link nav-link-active" : "nav-link"} onClick={() => { setTab("practice"); setDifficulty(""); setPage(1); }}>Practice</button>
        <button className="back-button" onClick={onBack}>Dashboard</button>
      </div>
      <div className="concept-filters">
        <input aria-label="Search concepts and problems" placeholder="Search…" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
        <select aria-label="Filter by day" value={day} onChange={(event) => { setDay(event.target.value); setTrack(""); setPage(1); }}><option value="">All days</option>{Array.from({ length: LEARNING_DAYS }, (_, index) => <option value={index + 1} key={index}>Day {index + 1}</option>)}</select>
        <select aria-label="Filter by difficulty" value={difficulty} onChange={(event) => { setDifficulty(event.target.value); setPage(1); }}><option value="">All difficulties</option>{(tab === "concepts" ? ["Beginner", "Intermediate", "Advanced"] : ["Easy", "Medium", "Hard"]).map((value) => <option key={value}>{value}</option>)}</select>
        {tab === "practice" && <>
          <select aria-label="Filter by track" value={track} onChange={(event) => { setTrack(event.target.value); setDay(""); setPage(1); }}><option value="">All tracks</option><option value="core">{LEARNING_DAYS}-day course</option><option value="beyond">Beyond {LEARNING_DAYS} Days</option></select>
          <select aria-label="Filter by concept" value={selectedConcept} onChange={(event) => { setSelectedConcept(event.target.value); setPage(1); }}><option value="">All concepts</option>{concepts.map((concept) => <option value={concept.slug} key={concept.slug}>{concept.title}</option>)}</select>
          <select aria-label="Filter by status" value={problemStatus} onChange={(event) => { setProblemStatus(event.target.value); setPage(1); }}><option value="">All statuses</option><option value="not-started">Not started</option><option value="solved">Solved</option></select>
        </>}
        {tab === "concepts" && <select aria-label="Filter by track" value={track} onChange={(event) => { setTrack(event.target.value); setDay(""); }}><option value="">All tracks</option><option value="core">{LEARNING_DAYS}-day course</option><option value="beyond">Beyond {LEARNING_DAYS} Days</option></select>}
      </div>
      {error && <div className="notice error-notice" role="alert">{error}</div>}
      {loading ? <div className="glass-card concept-empty">Loading learning content…</div> : tab === "concepts" ? (
        filteredConcepts.length ? <div className="concept-grid">{filteredConcepts.map((concept) => (
          <button key={concept.id} className={`glass-card concept-card ${concept.unlocked ? "" : "concept-locked"}`} disabled={!concept.unlocked} onClick={() => void openConcept(concept.slug)}>
            <span className="eyebrow">{concept.track === "core" ? `DAY ${concept.dayNumber}` : `BEYOND ${LEARNING_DAYS} DAYS`}</span><span className="concept-difficulty">{concept.difficulty}</span><h2>{concept.title}</h2><p>{concept.summary}</p><span className="concept-open">{concept.unlocked ? "Explore concept →" : "Complete the previous day to unlock"}</span>
          </button>
        ))}</div> : <div className="glass-card concept-empty">No concepts match these filters yet.</div>
      ) : (
        <>
          <div className="concept-practice-summary glass-card">
            <span><strong>{solvedCount}</strong> problems solved</span>
            <span><strong>{totalXp}</strong> XP earned</span>
            <span><strong>{total}</strong> matching problems</span>
          </div>
          {conceptProgress.length > 0 && <div className="concept-progress-strip">{conceptProgress.map((item) => (
            <div className="glass-card concept-progress-item" key={item.slug}>
              <span>{item.title}</span><strong>{item.solved}/{item.total}</strong>
              <i><b style={{ width: `${item.total ? item.solved / item.total * 100 : 0}%` }} /></i>
            </div>
          ))}</div>}
          {items.length ? <div className="concept-problem-list">{items.map((item) => <button key={item.id} className="glass-card concept-problem-row" onClick={() => void openProblem(item.id)}><span><b>{item.title}</b><small>{item.concept.title} · {item.track === "core" ? `Day ${item.dayNumber}` : `Beyond ${LEARNING_DAYS} Days`}</small></span><span>{item.difficulty} · {item.status === "solved" ? "Solved" : "Not started"}</span></button>)}</div> : <div className="glass-card concept-empty">No practice problems match these filters.</div>}
          <div className="concept-pagination"><button className="secondary-button compact" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button><span>Page {page} · {total} problems</span><button className="secondary-button compact" disabled={page * 20 >= total} onClick={() => setPage((value) => value + 1)}>Next</button></div>
        </>
      )}
      </motion.section>
    </div>
  );
}
