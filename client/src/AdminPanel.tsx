import { useCallback, useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { LEARNING_DAYS } from "@python-mastery/contracts";
import { api } from "./lib/api";
import { normalizeArrayField } from "./lib/normalizers";

type AdminTab = "students" | "content" | "exam-results" | "analytics";
type ResourceKind = "lessons" | "sections" | "quizzes" | "questions" | "examQuestions" | "codingProblems" | "testCases" | "concepts" | "conceptExamples" | "conceptQuizQuestions" | "practiceProblems" | "practiceTestCases";
type AdminRecord = Record<string, unknown>;

const resourceDefinitions: Array<{ key: ResourceKind; title: string; endpoint: string }> = [
  { key: "lessons", title: "Lessons", endpoint: "lessons" },
  { key: "sections", title: "Lesson sections", endpoint: "lesson-sections" },
  { key: "quizzes", title: "Quizzes", endpoint: "quizzes" },
  { key: "questions", title: "MCQs", endpoint: "questions" },
  { key: "examQuestions", title: "Exam questions", endpoint: "exam-questions" },
  { key: "codingProblems", title: "Coding problems", endpoint: "coding-problems" },
  { key: "testCases", title: "Test cases", endpoint: "test-cases" },
  { key: "concepts", title: "Concepts", endpoint: "concepts" },
  { key: "conceptExamples", title: "Concept examples", endpoint: "concept-examples" },
  { key: "conceptQuizQuestions", title: "Concept quiz questions", endpoint: "concept-quiz-questions" },
  { key: "practiceProblems", title: "Practice bank problems", endpoint: "practice-problems" },
  { key: "practiceTestCases", title: "Practice test cases", endpoint: "practice-test-cases" },
];

interface StudentSummary {
  id: string;
  email: string;
  displayName: string;
  role: string;
  completedDays: number;
  courseProgressPercent: number;
  examStatus: string;
  examScore: number | null;
  examPassed: boolean | null;
  createdAt: string;
}

interface StudentDetails {
  student: { id: string; email: string; displayName: string; role: string };
  dayProgress: Array<{ dayNumber: number; completionPercent: number }>;
  streak: { current_streak: number; longest_streak: number; last_activity_date: string | null };
  learningTimeSeconds: number;
  quizAttempts: Array<{ quiz_id: string; score_percent: number; passed: boolean; submitted_at: string }>;
  codingAttempts: Array<{ coding_problem_id: string; passed: boolean; submitted_at: string }>;
  exam: { state: string; score: number | null; passed: boolean | null } | null;
}

interface AdminContent {
  days: Array<{ day_number: number; title: string }>;
  lessons: AdminRecord[];
  sections: AdminRecord[];
  quizzes: AdminRecord[];
  questions: AdminRecord[];
  examQuestions: AdminRecord[];
  codingProblems: AdminRecord[];
  testCases: AdminRecord[];
  concepts: AdminRecord[];
  conceptExamples: AdminRecord[];
  conceptQuizQuestions: AdminRecord[];
  practiceProblems: AdminRecord[];
  practiceTestCases: AdminRecord[];
}

interface AdminAnalytics {
  activeUsers: number;
  dayDropoff: Array<{ dayNumber: number; completedLearners: number; droppedAfterDay: number }>;
  averageQuizScore: number;
  hardestQuestions: Array<{ questionId: string; prompt: string; misses: number }>;
  examPassRate: number;
}

const emptyContent: AdminContent = {
  days: [],
  lessons: [],
  sections: [],
  quizzes: [],
  questions: [],
  examQuestions: [],
  codingProblems: [],
  testCases: [],
  concepts: [],
  conceptExamples: [],
  conceptQuizQuestions: [],
  practiceProblems: [],
  practiceTestCases: [],
};

function blankRecord(kind: ResourceKind): AdminRecord {
  switch (kind) {
    case "lessons":
      return { day_number: 1, title: "", summary: "", position: 1, published: false };
    case "sections":
      return { lesson_id: "", day_number: 1, title: "", body: "", position: 1, published: false };
    case "quizzes":
      return { day_number: 1, quiz_type: "quiz", title: "", pass_percent: 70, position: 1, published: false };
    case "questions":
      return { quiz_id: "", position: 1, prompt: "", options: ["Option A", "Option B", "Option C", "Option D"], correct_answer: "Option A", points: 1, difficulty: "easy", explanation: "", published: false };
    case "examQuestions":
      return { category: "mcq", prompt: "", options: ["Option A", "Option B", "Option C", "Option D"], correct_answer: "Option A", published: false };
    case "codingProblems":
      return { day_number: 1, title: "", prompt: "", starter_code: "", difficulty: "Easy", input_format: "Read standard input as described in the problem statement.", output_format: "Print the requested result to standard output.", hint_nudge: null, hint_bigger: null, hint_solution: null, position: 1, published: false };
    case "testCases":
      return { coding_problem_id: null, exam_question_id: null, stdin: "", expected_stdout: "", position: 1, is_visible: false };
    case "concepts":
      return { slug: "", title: "", difficulty: "Beginner", track: "core", day_number: 1, summary: "", explanation: "", analogy: "", syntax_code: "", syntax_notes: [], common_mistakes: [], published: false, position: 1 };
    case "conceptExamples":
      return { concept_id: "", title: "", code: "", stdin: "", expected_output: "", runnable: true, run_local_note: null, position: 1 };
    case "conceptQuizQuestions":
      return { concept_id: "", prompt: "", options: ["Option A", "Option B", "Option C", "Option D"], correct_index: 0, explanation: "", position: 1 };
    case "practiceProblems":
      return { slug: "", concept_id: "", track: "core", day_number: 1, title: "", statement: "", input_format: "", output_format: "", constraints: "", difficulty: "Easy", starter_code: "", hint_ladder: ["", "", ""], reference_solution: "", published: false, position: 1 };
    case "practiceTestCases":
      return { problem_id: "", stdin: "", expected_stdout: "", is_visible: true, position: 1 };
  }
}

function editableRecord(record: AdminRecord) {
  const { id: _id, created_at: _createdAt, updated_at: _updatedAt, ...editable } = record;
  return editable;
}

function recordLabel(record: AdminRecord, index: number) {
  const title = record.title ?? record.prompt ?? record.name;
  return typeof title === "string" && title.trim() ? title : `Item ${index + 1} · ${String(record.id ?? "").slice(0, 8)}`;
}

export default function AdminPanel({ session, onBack }: { session: Session; onBack: () => void }) {
  const [tab, setTab] = useState<AdminTab>("students");
  const [students, setStudents] = useState<StudentSummary[]>([]);
  const [studentPage, setStudentPage] = useState(1);
  const [nextStudentPage, setNextStudentPage] = useState<number | null>(null);
  const [selectedStudent, setSelectedStudent] = useState<StudentDetails | null>(null);
  const [content, setContent] = useState<AdminContent>(emptyContent);
  const [resource, setResource] = useState<ResourceKind>("lessons");
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);
  const [editorText, setEditorText] = useState("");
  const [creating, setCreating] = useState(false);
  const [examResults, setExamResults] = useState<Array<AdminRecord & { email: string }>>([]);
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [examPage, setExamPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadStudents = useCallback(async (page: number) => {
    const response = await api<unknown>(session, `/admin/students?page=${page}`);
    setStudents(normalizeArrayField<StudentSummary>(response, "students"));
    if (typeof response === "object" && response !== null && !Array.isArray(response)) {
      const values = response as Record<string, unknown>;
      setStudentPage(typeof values.page === "number" ? values.page : page);
      setNextStudentPage(typeof values.nextPage === "number" ? values.nextPage : null);
    } else {
      throw new Error("The student list response was incomplete.");
    }
    setSelectedStudent(null);
  }, [session]);

  const loadContent = useCallback(async () => {
    const response = await api<unknown>(session, "/admin/content");
    setContent({
      days: normalizeArrayField<AdminContent["days"][number]>(response, "days"),
      lessons: normalizeArrayField<AdminRecord>(response, "lessons"),
      sections: normalizeArrayField<AdminRecord>(response, "sections"),
      quizzes: normalizeArrayField<AdminRecord>(response, "quizzes"),
      questions: normalizeArrayField<AdminRecord>(response, "questions"),
      examQuestions: normalizeArrayField<AdminRecord>(response, "examQuestions"),
      codingProblems: normalizeArrayField<AdminRecord>(response, "codingProblems"),
      testCases: normalizeArrayField<AdminRecord>(response, "testCases"),
      concepts: normalizeArrayField<AdminRecord>(response, "concepts"),
      conceptExamples: normalizeArrayField<AdminRecord>(response, "conceptExamples"),
      conceptQuizQuestions: normalizeArrayField<AdminRecord>(response, "conceptQuizQuestions"),
      practiceProblems: normalizeArrayField<AdminRecord>(response, "practiceProblems"),
      practiceTestCases: normalizeArrayField<AdminRecord>(response, "practiceTestCases"),
    });
  }, [session]);

  const loadExamResults = useCallback(async (page: number) => {
    const response = await api<unknown>(session, `/admin/exam-results?page=${page}`);
    setExamResults(normalizeArrayField<AdminRecord & { email: string }>(response, "results").map((result) => {
      const details = result.details;
      if (!details || typeof details !== "object" || Array.isArray(details)) return result;
      return {
        ...result,
        details: {
          ...details,
          sections: normalizeArrayField(details, "sections"),
        },
      };
    }));
    setExamPage(page);
  }, [session]);

  const loadAnalytics = useCallback(async () => {
    const response = await api<unknown>(session, "/admin/analytics");
    if (!response || typeof response !== "object" || Array.isArray(response)) {
      throw new Error("The analytics response was incomplete.");
    }
    const values = response as Record<string, unknown>;
    setAnalytics({
      ...(values as unknown as AdminAnalytics),
      dayDropoff: normalizeArrayField(values, "dayDropoff"),
      hardestQuestions: normalizeArrayField(values, "hardestQuestions"),
    });
  }, [session]);

  const runLoad = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      if (tab === "students") await loadStudents(studentPage);
      if (tab === "content") await loadContent();
      if (tab === "exam-results") await loadExamResults(examPage);
      if (tab === "analytics") await loadAnalytics();
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load the admin workspace.");
    } finally {
      setLoading(false);
    }
  }, [examPage, loadAnalytics, loadContent, loadExamResults, loadStudents, studentPage, tab]);

  useEffect(() => { void runLoad(); }, [runLoad]);

  const records = content[resource] as AdminRecord[];
  const selectedRecord = useMemo(
    () => records.find((item) => item.id === selectedRecordId) ?? null,
    [records, selectedRecordId],
  );
  const activeResource = resourceDefinitions.find((item) => item.key === resource) ?? resourceDefinitions[0];

  useEffect(() => {
    if (creating) return;
    setEditorText(selectedRecord ? JSON.stringify(editableRecord(selectedRecord), null, 2) : "");
  }, [creating, selectedRecord]);

  const openStudent = async (studentId: string) => {
    setBusy(true);
    setError("");
    try {
      const response = await api<unknown>(session, `/admin/students/${studentId}/progress`);
      if (!response || typeof response !== "object" || Array.isArray(response)) {
        throw new Error("The student progress response was incomplete.");
      }
      const values = response as Record<string, unknown>;
      const streak = values.streak && typeof values.streak === "object" && !Array.isArray(values.streak)
        ? values.streak
        : null;
      if (!streak) throw new Error("The student progress response was missing streak data.");
      setSelectedStudent({
        ...(values as unknown as StudentDetails),
        dayProgress: normalizeArrayField(values, "dayProgress"),
        quizAttempts: normalizeArrayField(values, "quizAttempts"),
        codingAttempts: normalizeArrayField(values, "codingAttempts"),
        streak: streak as StudentDetails["streak"],
      });
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load student progress.");
    } finally {
      setBusy(false);
    }
  };

  const resetStudent = async () => {
    const student = selectedStudent?.student;
    if (!student) return;
    const confirmed = window.confirm(
      `Reset all learning, practice, exam, and motivation history for ${student.email}? This also deletes any issued certificate and cannot be undone.`,
    );
    if (!confirmed) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api(session, `/admin/students/${student.id}/reset`, { method: "POST" });
      setMessage(`Learning, practice, exam, XP, badges, streaks, goals, hints, revision, mini projects, and certificates reset for ${student.email}.`);
      await Promise.all([loadStudents(studentPage), openStudent(student.id)]);
    } catch (resetError) {
      setError(resetError instanceof Error ? resetError.message : "Could not reset student progress.");
    } finally {
      setBusy(false);
    }
  };

  const selectRecord = (record: AdminRecord) => {
    setSelectedRecordId(String(record.id));
    setCreating(false);
  };

  const createRecord = () => {
    setSelectedRecordId(null);
    setCreating(true);
    setEditorText(JSON.stringify(blankRecord(resource), null, 2));
    setError("");
    setMessage("");
  };

  const saveRecord = async () => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const payload = JSON.parse(editorText) as AdminRecord;
      const path = `/admin/${activeResource.endpoint}${selectedRecordId ? `/${selectedRecordId}` : ""}`;
      await api(session, path, {
        method: selectedRecordId ? "PUT" : "POST",
        body: JSON.stringify(payload),
      });
      setCreating(false);
      setMessage(`${activeResource.title} saved.`);
      await loadContent();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save this content.");
    } finally {
      setBusy(false);
    }
  };

  const deleteRecord = async () => {
    if (!selectedRecordId) return;
    if (!window.confirm("Delete this content item? Related content may also be deleted.")) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api(session, `/admin/${activeResource.endpoint}/${selectedRecordId}`, { method: "DELETE" });
      setSelectedRecordId(null);
      setMessage(`${activeResource.title} deleted.`);
      await loadContent();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Could not delete this content.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="admin-workspace page-enter">
      <button className="back-button" onClick={onBack}>← Back to dashboard</button>
      <div className="workspace-heading">
        <span className="eyebrow">ROLE-PROTECTED WORKSPACE</span>
        <h1>Administration</h1>
        <p>Manage course content, review student progress, inspect exam results, and perform audited resets.</p>
      </div>
      <nav className="admin-tabs" aria-label="Admin sections">
        <button className={tab === "students" ? "admin-tab active" : "admin-tab"} onClick={() => setTab("students")}>Students</button>
        <button className={tab === "content" ? "admin-tab active" : "admin-tab"} onClick={() => setTab("content")}>Learning content</button>
        <button className={tab === "exam-results" ? "admin-tab active" : "admin-tab"} onClick={() => setTab("exam-results")}>Exam results</button>
        <button className={tab === "analytics" ? "admin-tab active" : "admin-tab"} onClick={() => setTab("analytics")}>Analytics</button>
      </nav>
      {error && <div className="notice error-notice" role="alert">{error}</div>}
      {message && <div className="notice success-notice" role="status">{message}</div>}
      {loading ? <div className="empty-state"><div className="loading-orb small-orb" /><p>Loading admin data…</p></div> : (
        <>
          {tab === "students" && (
            <div className="admin-student-layout">
              <section className="glass-card admin-panel-card">
                <div className="section-title-row"><h2>User accounts</h2><span className="small-muted">Page {studentPage}</span></div>
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead><tr><th>Student</th><th>Progress</th><th>Exam</th><th /></tr></thead>
                    <tbody>{students.map((student) => (
                      <tr key={student.id}>
                        <td><strong>{student.displayName || student.email || "Unnamed user"}</strong><small>{student.email} · {student.role}</small></td>
                        <td>{student.completedDays}/{LEARNING_DAYS} days · {student.courseProgressPercent}%</td>
                        <td>{student.examScore === null ? student.examStatus : `${student.examScore}/100`}</td>
                        <td><button className="quiet-button" onClick={() => void openStudent(student.id)}>Details</button></td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
                <div className="admin-pagination">
                  <button className="secondary-button compact" disabled={studentPage <= 1 || busy} onClick={() => setStudentPage((page) => page - 1)}>Previous</button>
                  <button className="secondary-button compact" disabled={!nextStudentPage || busy} onClick={() => setStudentPage(nextStudentPage ?? studentPage)}>Next</button>
                </div>
              </section>
              <section className="glass-card admin-panel-card">
                {selectedStudent ? (
                  <>
                    <span className="card-kicker">STUDENT PROGRESS</span>
                    <h2>{selectedStudent.student.displayName || selectedStudent.student.email}</h2>
                    <p className="muted">{selectedStudent.student.email}</p>
                    <div className="admin-day-progress">
                      {selectedStudent.dayProgress.map((day) => (
                        <div key={day.dayNumber}><span>Day {String(day.dayNumber).padStart(2, "0")}</span><strong>{day.completionPercent}%</strong><i><b style={{ width: `${day.completionPercent}%` }} /></i></div>
                      ))}
                    </div>
                    <div className="admin-stats-row">
                      <span>Streak<strong>{selectedStudent.streak.current_streak} days</strong></span>
                      <span>Learning time<strong>{Math.round(selectedStudent.learningTimeSeconds / 60)} min</strong></span>
                      <span>Exam<strong>{selectedStudent.exam?.score ?? selectedStudent.exam?.state ?? "Not started"}</strong></span>
                    </div>
                    <div className="admin-reset-warning">
                      <p>Reset clears course progress, practice submissions, quiz/coding history, exam attempt, XP, badges, streaks, goals, hints, revision cards, mini-project submissions, and issued certificates. The operation is audited and cannot be undone.</p>
                      <button className="danger-button" disabled={busy || selectedStudent.student.role !== "student"} onClick={() => void resetStudent()}>
                        {busy ? "Working…" : "Reset all progress"}
                      </button>
                    </div>
                  </>
                ) : <p className="muted">Choose a student to inspect detailed progress and exam activity.</p>}
              </section>
            </div>
          )}
          {tab === "content" && (
            <div className="admin-content-layout">
              <section className="glass-card admin-panel-card admin-content-list">
                <label className="admin-select-label">Content type
                  <select value={resource} onChange={(event) => { setResource(event.target.value as ResourceKind); setSelectedRecordId(null); setCreating(false); }}>
                    {resourceDefinitions.map((definition) => <option key={definition.key} value={definition.key}>{definition.title}</option>)}
                  </select>
                </label>
                <div className="section-title-row"><h2>{activeResource.title}</h2><span className="small-muted">{records.length} items</span></div>
                <button className="secondary-button compact" onClick={createRecord}>＋ New item</button>
                <div className="admin-content-items">
                  {records.map((record, index) => (
                    <button
                      className={`admin-content-item ${selectedRecordId === record.id ? "selected" : ""}`}
                      key={String(record.id)}
                      onClick={() => selectRecord(record)}
                    >
                      <strong>{recordLabel(record, index)}</strong>
                      <small>{String(record.id).slice(0, 8)} · {record.published === false ? "draft" : "published"}</small>
                    </button>
                  ))}
                </div>
              </section>
              <section className="glass-card admin-panel-card admin-json-editor">
                <div className="section-title-row"><h2>{creating ? "Create item" : selectedRecord ? "Edit item" : "Choose content"}</h2>
                  {selectedRecord && <button className="danger-button compact" onClick={() => void deleteRecord()} disabled={busy}>Delete</button>}
                </div>
                {creating || selectedRecord ? (
                  <>
                    <p className="muted">Edit the JSON fields. IDs and timestamps are managed by the server.</p>
                    {activeResource.key === "practiceProblems" && <p className="muted">Reference solutions are write-only and are never returned to the browser. Add or replace `reference_solution` in the JSON when needed.</p>}
                    <textarea className="admin-json-input" value={editorText} onChange={(event) => setEditorText(event.target.value)} spellCheck={false} />
                    <button className="primary-button" onClick={() => void saveRecord()} disabled={busy}>{busy ? "Saving…" : "Save content"}</button>
                  </>
                ) : <p className="muted">Select an item or create a new one to manage this content type.</p>}
                <p className="admin-schema-hint">Day records, four-option answers, difficulty, publication state, and test-case ownership are validated server-side.</p>
              </section>
            </div>
          )}
          {tab === "exam-results" && (
            <section className="glass-card admin-panel-card">
              <div className="section-title-row"><h2>Final exam results</h2><span className="small-muted">Page {examPage}</span></div>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead><tr><th>Student</th><th>Score</th><th>Result</th><th>Date</th><th>Sections</th></tr></thead>
                  <tbody>{examResults.map((result) => {
                    const details = result.details as { sections?: Array<{ title: string; earnedPoints: number; totalPoints: number }> } | null;
                    return (
                      <tr key={String(result.id)}>
                        <td>{result.email}</td>
                        <td>{String(result.score)}/100</td>
                        <td>{result.passed ? "Passed" : "Not passed"}</td>
                        <td>{new Date(String(result.graded_at)).toLocaleDateString()}</td>
                        <td>{details?.sections?.map((section) => `${section.title}: ${section.earnedPoints}/${section.totalPoints}`).join(" · ") || "—"}</td>
                      </tr>
                    );
                  })}</tbody>
                </table>
              </div>
              <div className="admin-pagination">
                <button className="secondary-button compact" disabled={examPage <= 1} onClick={() => setExamPage((page) => page - 1)}>Previous</button>
                <button className="secondary-button compact" disabled={examResults.length < 100} onClick={() => setExamPage((page) => page + 1)}>Next</button>
              </div>
            </section>
          )}
          {tab === "analytics" && analytics && (
            <section className="admin-analytics">
              <div className="dashboard-stat-grid">
                <article className="glass-card stat-card"><span className="stat-label">Active learners · 7 days</span><strong className="analytics-value">{analytics.activeUsers}</strong></article>
                <article className="glass-card stat-card"><span className="stat-label">Average quiz score</span><strong className="analytics-value">{analytics.averageQuizScore}%</strong></article>
                <article className="glass-card stat-card"><span className="stat-label">Final exam pass rate</span><strong className="analytics-value">{analytics.examPassRate}%</strong></article>
              </div>
              <section className="glass-card admin-panel-card">
                <div className="section-title-row"><h2>Day-wise drop-off</h2><span className="small-muted">Learners complete → stop before next day</span></div>
                <div className="analytics-day-grid">
                  {analytics.dayDropoff.map((day) => (
                    <article key={day.dayNumber}>
                      <span>Day {String(day.dayNumber).padStart(2, "0")}</span>
                      <strong>{day.completedLearners} completed</strong>
                      <small>{day.droppedAfterDay} drop-off</small>
                    </article>
                  ))}
                </div>
              </section>
              <section className="glass-card admin-panel-card">
                <div className="section-title-row"><h2>Hardest questions</h2><span className="small-muted">Most often missed</span></div>
                {analytics.hardestQuestions.length ? (
                  <ol className="hardest-question-list">
                    {analytics.hardestQuestions.map((question) => (
                      <li key={question.questionId}><span>{question.prompt}</span><strong>{question.misses} misses</strong></li>
                    ))}
                  </ol>
                ) : <p className="muted">No revision data is available yet.</p>}
              </section>
            </section>
          )}
        </>
      )}
    </section>
  );
}
