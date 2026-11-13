import { useCallback, useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import type { StudentAnalyticsPayload } from "@python-mastery/contracts";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "./lib/api";
import { normalizeArrayField } from "./lib/normalizers";

interface CalendarNote {
  note_date: string;
  note: string;
  updated_at: string;
}

interface CalendarCell {
  date: string;
  day: number;
  inMonth: boolean;
}

type AnalyticsPayload = StudentAnalyticsPayload;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseAnalytics(value: unknown): AnalyticsPayload {
  if (!isRecord(value)) throw new Error("The progress response was incomplete. Please retry.");
  const summaryValue = isRecord(value.summary) ? value.summary : {};
  const levelValue = isRecord(summaryValue.level) ? summaryValue.level : {};
  const number = (record: Record<string, unknown>, key: string, fallback = 0) => (
    typeof record[key] === "number" && Number.isFinite(record[key]) ? record[key] as number : fallback
  );
  const nullableNumber = (record: Record<string, unknown>, key: string) => (
    typeof record[key] === "number" && Number.isFinite(record[key]) ? record[key] as number : null
  );
  const activityRows = normalizeArrayField<unknown>(value, "dailyActivity");
  const dayRows = normalizeArrayField<unknown>(value, "dayProgress");
  const quizRows = normalizeArrayField<unknown>(value, "quizScores");
  const summary: StudentAnalyticsPayload["summary"] = {
    completedDays: number(summaryValue, "completedDays"),
    totalDays: number(summaryValue, "totalDays", 29),
    activitiesDone: number(summaryValue, "activitiesDone"),
    activitiesRemaining: number(summaryValue, "activitiesRemaining"),
    activitiesTotal: number(summaryValue, "activitiesTotal"),
    overallCompletionPercent: number(summaryValue, "overallCompletionPercent"),
    currentStreak: number(summaryValue, "currentStreak"),
    longestStreak: number(summaryValue, "longestStreak"),
    totalXp: number(summaryValue, "totalXp"),
    level: {
      name: typeof levelValue.name === "string" ? levelValue.name : "Beginner",
      currentLevelXp: number(levelValue, "currentLevelXp"),
      nextLevelXp: number(levelValue, "nextLevelXp"),
      progressPercent: number(levelValue, "progressPercent"),
      xpToNextLevel: number(levelValue, "xpToNextLevel"),
    },
    totalStudyMinutes: number(summaryValue, "totalStudyMinutes"),
    averageStudyMinutesPerActiveDay: number(summaryValue, "averageStudyMinutesPerActiveDay"),
    activeDays: number(summaryValue, "activeDays"),
    averageQuizScore: nullableNumber(summaryValue, "averageQuizScore"),
  };
  return {
    from: typeof value.from === "string" ? value.from : "",
    to: typeof value.to === "string" ? value.to : "",
    completedLearningDays: typeof value.completedLearningDays === "number" ? value.completedLearningDays : 0,
    overallCompletionPercent: typeof value.overallCompletionPercent === "number" ? value.overallCompletionPercent : 0,
    timeZone: typeof value.timeZone === "string" ? value.timeZone : "UTC",
    summary,
    dailyActivity: activityRows.flatMap((row) => (
      isRecord(row)
      && typeof row.goal_date === "string"
      && typeof row.active_seconds === "number"
      && typeof row.coding_problems_solved === "number"
      && typeof row.activity_count === "number"
        ? [{
          goal_date: row.goal_date,
          active_seconds: row.active_seconds,
          coding_problems_solved: row.coding_problems_solved,
          activity_count: row.activity_count,
          completed_at: typeof row.completed_at === "string" ? row.completed_at : null,
        }]
        : []
    )),
    activityBreakdown: normalizeArrayField<unknown>(value, "activityBreakdown").flatMap((row) => (
      isRecord(row) && typeof row.type === "string" && typeof row.label === "string"
        ? [{ type: row.type, label: row.label, completed: number(row, "completed"), total: number(row, "total") }]
        : []
    )),
    studyMinutesByDate: normalizeArrayField<unknown>(value, "studyMinutesByDate").flatMap((row) => (
      isRecord(row) && typeof row.date === "string"
        ? [{ date: row.date, minutes: number(row, "minutes") }]
        : []
    )),
    studySessions: normalizeArrayField<unknown>(value, "studySessions").flatMap((row) => (
      isRecord(row) && typeof row.sessionId === "string" && typeof row.startedAt === "string"
        ? [{
          sessionId: row.sessionId,
          dayNumber: typeof row.dayNumber === "number" ? row.dayNumber : null,
          startedAt: row.startedAt,
          endedAt: typeof row.endedAt === "string" ? row.endedAt : null,
          lastHeartbeatAt: typeof row.lastHeartbeatAt === "string" ? row.lastHeartbeatAt : row.startedAt,
          activeMinutes: number(row, "activeMinutes"),
          active: row.active === true,
        }]
        : []
    )),
    studyHeatmap: normalizeArrayField<unknown>(value, "studyHeatmap").flatMap((row) => (
      isRecord(row) && typeof row.weekday === "string"
        ? [{ weekday: row.weekday, hour: number(row, "hour"), sessionsStarted: number(row, "sessionsStarted") }]
        : []
    )),
    dayProgress: dayRows.flatMap((row) => (
      isRecord(row)
      && typeof row.dayNumber === "number"
      && typeof row.completionPercent === "number"
        ? [{
          dayNumber: row.dayNumber,
          completionPercent: row.completionPercent,
          title: typeof row.title === "string" ? row.title : `Day ${row.dayNumber}`,
          status: row.status === "done" || row.status === "in_progress" ? row.status : "not_started",
          studyMinutes: number(row, "studyMinutes"),
          quizScore: nullableNumber(row, "quizScore"),
          completedAt: typeof row.completedAt === "string" ? row.completedAt : null,
        }]
        : []
    )),
    cumulativeProgress: normalizeArrayField<unknown>(value, "cumulativeProgress").flatMap((row) => (
      isRecord(row) && typeof row.dayNumber === "number"
        ? [{
          dayNumber: row.dayNumber,
          title: typeof row.title === "string" ? row.title : `Day ${row.dayNumber}`,
          percent: number(row, "percent"),
        }]
        : []
    )),
    quizScores: quizRows.flatMap((row) => (
      isRecord(row)
      && typeof row.scorePercent === "number"
      && typeof row.submittedAt === "string"
        ? [{
          scorePercent: row.scorePercent,
          submittedAt: row.submittedAt,
          dayNumber: number(row, "dayNumber"),
          title: typeof row.title === "string" ? row.title : `Day ${number(row, "dayNumber")}`,
        }]
        : []
    )),
    weakestTopics: normalizeArrayField<unknown>(value, "weakestTopics").flatMap((row) => (
      isRecord(row) && typeof row.dayNumber === "number"
        ? [{
          dayNumber: row.dayNumber,
          title: typeof row.title === "string" ? row.title : `Day ${row.dayNumber}`,
          averageScore: number(row, "averageScore"),
          attempts: number(row, "attempts"),
        }]
        : []
    )),
  };
}

function parseNotes(value: unknown): CalendarNote[] {
  if (!isRecord(value) || !Array.isArray(value.notes)) {
    throw new Error("The calendar response was incomplete. Please retry loading your notes.");
  }
  const rows = normalizeArrayField<unknown>(value, "notes");
  return rows.filter((row): row is CalendarNote => (
    isRecord(row)
    && typeof row.note_date === "string"
    && typeof row.note === "string"
    && typeof row.updated_at === "string"
  ));
}

function dateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function dateKeyInTimeZone(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function addUtcDays(date: Date, count: number): Date {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + count);
  return result;
}

export function getCalendarCells(year: number, month: number): CalendarCell[] {
  const firstDay = new Date(Date.UTC(year, month, 1));
  const offset = firstDay.getUTCDay();
  return Array.from({ length: 42 }, (_, index) => {
    const date = addUtcDays(firstDay, index - offset);
    return {
      date: dateKey(date),
      day: date.getUTCDate(),
      inMonth: date.getUTCMonth() === month,
    };
  });
}

function formatDate(value: string, options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }): string {
  const date = new Date(`${value}T00:00:00.000Z`);
  return new Intl.DateTimeFormat(undefined, { ...options, timeZone: "UTC" }).format(date);
}

function monthRange(date: Date) {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  return {
    from: dateKey(new Date(Date.UTC(year, month, 1))),
    to: dateKey(new Date(Date.UTC(year, month + 1, 0))),
  };
}

const chartColors = ["var(--analytics-chart-1)", "var(--analytics-chart-2)", "var(--analytics-chart-3)", "var(--analytics-chart-4)"];

function formatSessionTime(value: string, timeZone: string) {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone,
  }).format(new Date(value));
}

function formatSessionEnd(value: string, startValue: string, timeZone: string) {
  const endDate = new Date(value);
  const startDate = new Date(startValue);
  const sameLocalDay = dateKeyInTimeZone(endDate, timeZone) === dateKeyInTimeZone(startDate, timeZone);
  return new Intl.DateTimeFormat(undefined, {
    ...(sameLocalDay ? {} : { weekday: "short", month: "short", day: "numeric" }),
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  }).format(endDate);
}

function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return hours ? `${hours}h ${remainingMinutes}m` : `${remainingMinutes}m`;
}

interface CompleteModuleProgress {
  id: string;
  title: string;
  available: boolean;
  completedTopics: number;
  totalTopics: number;
  moduleTestPassed: boolean;
  progressPercent: number;
}

export default function StudentAnalytics({
  session,
  onBack,
  onOpenCompleteCourse,
}: {
  session: Session;
  onBack: () => void;
  onOpenCompleteCourse: () => void;
}) {
  const now = new Date();
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const today = dateKeyInTimeZone(now, timeZone);
  const [month, setMonth] = useState(() => {
    const localDate = new Date(`${today}T00:00:00.000Z`);
    return new Date(Date.UTC(localDate.getUTCFullYear(), localDate.getUTCMonth(), 1));
  });
  const [selectedDate, setSelectedDate] = useState(today);
  const [analytics, setAnalytics] = useState<AnalyticsPayload | null>(null);
  const [completeCourseModules, setCompleteCourseModules] = useState<CompleteModuleProgress[]>([]);
  const [completeCourseError, setCompleteCourseError] = useState("");
  const [completeCourseRetry, setCompleteCourseRetry] = useState(0);
  const [notes, setNotes] = useState<CalendarNote[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [notesLoading, setNotesLoading] = useState(false);
  const [notesLoaded, setNotesLoaded] = useState(false);
  const [savingNote, setSavingNote] = useState(false);
  const [error, setError] = useState("");
  const [notesError, setNotesError] = useState("");
  const [noteStatus, setNoteStatus] = useState("");
  const [retry, setRetry] = useState(0);
  const [notesRetry, setNotesRetry] = useState(0);
  const [studyRange, setStudyRange] = useState<7 | 30 | 90>(30);
  const range = useMemo(() => {
    const end = new Date(`${today}T00:00:00.000Z`);
    return { from: dateKey(addUtcDays(end, -89)), to: today };
  }, [today]);
  const calendarRange = useMemo(() => monthRange(month), [month]);
  const calendarCells = useMemo(
    () => getCalendarCells(month.getUTCFullYear(), month.getUTCMonth()),
    [month],
  );
  const activityByDate = useMemo(
    () => new Map((analytics?.dailyActivity ?? []).map((activity) => [activity.goal_date, activity])),
    [analytics],
  );
  const notesByDate = useMemo(() => new Map(notes.map((note) => [note.note_date, note])), [notes]);
  const selectedNote = notesByDate.get(selectedDate);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    void api<unknown>(session, `/analytics/progress?from=${range.from}&to=${range.to}&timeZone=${encodeURIComponent(timeZone)}`)
      .then((payload) => {
        if (active) setAnalytics(parseAnalytics(payload));
      })
      .catch((cause: unknown) => {
        console.error("Could not load student progress analytics", cause);
        if (active) setError(cause instanceof Error ? cause.message : "Progress could not be loaded. Please retry.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [session, range.from, range.to, retry, timeZone]);

  useEffect(() => {
    let active = true;
    setCompleteCourseError("");
    void api<unknown>(session, "/complete-course/modules")
      .then((payload) => {
        const rows = normalizeArrayField<unknown>(payload, "modules").flatMap((row) => (
          isRecord(row)
          && typeof row.id === "string"
          && typeof row.title === "string"
            ? [{
              id: row.id,
              title: row.title,
              available: row.available === true,
              completedTopics: typeof row.completedTopics === "number" ? row.completedTopics : 0,
              totalTopics: typeof row.totalTopics === "number" ? row.totalTopics : 0,
              moduleTestPassed: row.moduleTestPassed === true,
              progressPercent: typeof row.progressPercent === "number" ? row.progressPercent : 0,
            }]
            : []
        ));
        if (active) setCompleteCourseModules(rows);
      })
      .catch((cause: unknown) => {
        console.error("Could not load Complete Course progress", cause);
        if (active) setCompleteCourseError(cause instanceof Error ? cause.message : "Complete Course progress could not be loaded.");
      });
    return () => { active = false; };
  }, [completeCourseRetry, session]);

  const loadNotes = useCallback(async () => {
    setNotesLoading(true);
    setNotesLoaded(false);
    setNotesError("");
    try {
      const payload = await api<unknown>(session, `/calendar/notes?from=${calendarRange.from}&to=${calendarRange.to}`);
      setNotes(parseNotes(payload));
      setNotesLoaded(true);
    } catch (cause) {
      console.error("Could not load private calendar notes", cause);
      setNotesError(cause instanceof Error ? cause.message : "Your notes could not be loaded.");
    } finally {
      setNotesLoading(false);
    }
  }, [calendarRange.from, calendarRange.to, session]);

  useEffect(() => {
    void loadNotes();
  }, [loadNotes, notesRetry]);

  useEffect(() => {
    setDraft(selectedNote?.note ?? "");
  }, [selectedDate, selectedNote?.note]);

  useEffect(() => {
    setNoteStatus("");
  }, [selectedDate]);

  useEffect(() => {
    if (!selectedDate.startsWith(`${month.getUTCFullYear()}-${String(month.getUTCMonth() + 1).padStart(2, "0")}`)) {
      const firstDay = dateKey(new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth(), 1)));
      setSelectedDate(firstDay);
    }
  }, [month, selectedDate]);

  const changeMonth = (delta: number) => {
    setMonth((current) => new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth() + delta, 1)));
  };

  const saveNote = async () => {
    setSavingNote(true);
    setNotesError("");
    setNoteStatus("");
    try {
      const payload = await api<unknown>(session, `/calendar/notes/${selectedDate}`, {
        method: "PUT",
        body: JSON.stringify({ note: draft }),
      });
      if (!isRecord(payload) || !isRecord(payload.note)) throw new Error("The note was saved but the response could not be read. Reload your notes.");
      const savedNote = payload.note;
      if (typeof savedNote.note_date !== "string" || typeof savedNote.note !== "string" || typeof savedNote.updated_at !== "string") {
        throw new Error("The note was saved but the response was incomplete. Reload your notes.");
      }
      const validatedNote: CalendarNote = {
        note_date: savedNote.note_date,
        note: savedNote.note,
        updated_at: savedNote.updated_at,
      };
      setNotes((current) => [...current.filter((note) => note.note_date !== validatedNote.note_date), validatedNote]);
      setNoteStatus("Note saved privately.");
    } catch (cause) {
      console.error("Could not save private calendar note", cause);
      setNotesError(cause instanceof Error ? cause.message : "Your note could not be saved. Please retry.");
    } finally {
      setSavingNote(false);
    }
  };

  const deleteNote = async () => {
    setSavingNote(true);
    setNotesError("");
    setNoteStatus("");
    try {
      await api<unknown>(session, `/calendar/notes/${selectedDate}`, { method: "DELETE" });
      setNotes((current) => current.filter((note) => note.note_date !== selectedDate));
      setDraft("");
      setNoteStatus("Note deleted.");
    } catch (cause) {
      console.error("Could not delete private calendar note", cause);
      setNotesError(cause instanceof Error ? cause.message : "Your note could not be deleted. Please retry.");
    } finally {
      setSavingNote(false);
    }
  };

  const studyMinutesByDate = new Map((analytics?.studyMinutesByDate ?? []).map((day) => [day.date, day.minutes]));
  const activityDates = Array.from({ length: studyRange }, (_, index) => (
    dateKey(addUtcDays(new Date(`${range.to}T00:00:00.000Z`), index - (studyRange - 1)))
  ));
  const activityChartData = activityDates.map((date) => ({
    date,
    minutes: studyMinutesByDate.get(date) ?? 0,
  }));
  const progressChartData = analytics?.cumulativeProgress ?? [];
  const quizValues = (analytics?.quizScores ?? []).map((quiz) => Math.max(0, Math.min(100, quiz.scorePercent)));
  const selectedActivity = activityByDate.get(selectedDate);
  const analyticsUnavailable = Boolean(error && !analytics);
  const summary = analytics?.summary;
  const completedVsRemaining = [
    { name: "Completed", value: summary?.completedDays ?? 0 },
    { name: "Remaining", value: Math.max(0, (summary?.totalDays ?? 29) - (summary?.completedDays ?? 0)) },
  ];
  const activityChartColors = analytics?.activityBreakdown.map((_, index) => chartColors[index % chartColors.length]) ?? [];
  const sessions = [...(analytics?.studySessions ?? [])].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  const maxHeat = Math.max(1, ...(analytics?.studyHeatmap ?? []).map((cell) => cell.sessionsStarted));

  return (
    <section className="student-analytics page-enter" aria-labelledby="student-analytics-title">
      <div className="analytics-page-heading">
        <div>
          <span className="eyebrow">YOUR LEARNING, AT A GLANCE</span>
          <h1 id="student-analytics-title">My Progress</h1>
          <p>See your course activity and keep personal notes. Nothing here changes course completion or rewards.</p>
        </div>
        <div className="analytics-heading-actions">
          <button className="secondary-button" type="button" onClick={onOpenCompleteCourse}>Open Complete Course</button>
          <button className="secondary-button" type="button" onClick={onBack}>Back to dashboard</button>
        </div>
      </div>

      {error ? (
        <div className="notice error-notice" role="alert">
          <p>{error}</p>
          <button className="secondary-button compact" type="button" onClick={() => setRetry((value) => value + 1)}>Retry progress</button>
        </div>
      ) : null}

      <div className="analytics-stat-grid" aria-busy={loading}>
        <article className="analytics-stat-card glass-card">
          <span className="card-kicker">COURSE PROGRESS</span>
          <strong>{loading || analyticsUnavailable ? "—" : `${summary?.completedDays ?? 0}/${summary?.totalDays ?? 29}`}</strong>
          <span>days fully complete</span>
        </article>
        <article className="analytics-stat-card glass-card">
          <span className="card-kicker">ACTIVITIES</span>
          <strong>{loading || analyticsUnavailable ? "—" : `${summary?.activitiesDone ?? 0}/${summary?.activitiesTotal ?? 0}`}</strong>
          <span>{summary?.activitiesRemaining ?? 0} remaining</span>
        </article>
        <article className="analytics-stat-card glass-card">
          <span className="card-kicker">OVERALL COMPLETION</span>
          <strong>{loading || analyticsUnavailable ? "—" : `${summary?.overallCompletionPercent ?? 0}%`}</strong>
          <span>server-confirmed</span>
        </article>
        <article className="analytics-stat-card glass-card">
          <span className="card-kicker">STREAK</span>
          <strong>{loading || analyticsUnavailable ? "—" : `${summary?.currentStreak ?? 0} days`}</strong>
          <span>longest: {summary?.longestStreak ?? 0} days</span>
        </article>
        <article className="analytics-stat-card glass-card">
          <span className="card-kicker">EXPERIENCE</span>
          <strong>{loading || analyticsUnavailable ? "—" : `${summary?.totalXp ?? 0} XP`}</strong>
          <span>Level: {summary?.level.name ?? "Beginner"}</span>
        </article>
        <article className="analytics-stat-card glass-card">
          <span className="card-kicker">STUDY TIME</span>
          <strong>{loading || analyticsUnavailable ? "—" : formatDuration(summary?.totalStudyMinutes ?? 0)}</strong>
          <span>total recorded learning time</span>
        </article>
        <article className="analytics-stat-card glass-card">
          <span className="card-kicker">ACTIVE-DAY AVERAGE</span>
          <strong>{loading || analyticsUnavailable ? "—" : `${summary?.averageStudyMinutesPerActiveDay ?? 0} min`}</strong>
          <span>across {summary?.activeDays ?? 0} active days</span>
        </article>
        <article className="analytics-stat-card glass-card">
          <span className="card-kicker">AVERAGE QUIZ SCORE</span>
          <strong>{loading || analyticsUnavailable ? "—" : summary?.averageQuizScore === null ? "—" : `${summary?.averageQuizScore}%`}</strong>
          <span>{quizValues.length} recent attempts</span>
        </article>
      </div>

      <article className="glass-card complete-course-progress-card">
        <div className="analytics-card-heading">
          <div><span className="card-kicker">SEPARATE STUDY TRACK</span><h2>Complete Course modules</h2></div>
          <button type="button" className="text-action" onClick={onOpenCompleteCourse}>Explore modules →</button>
        </div>
        {completeCourseError ? (
          <div className="notice error-notice" role="alert">{completeCourseError}<button type="button" className="text-action" onClick={() => setCompleteCourseRetry((value) => value + 1)}>Retry</button></div>
        ) : completeCourseModules.some((module) => module.available) ? (
          <div className="complete-course-progress-list">
            {completeCourseModules.filter((module) => module.available).map((module) => (
              <div className="complete-course-progress-row" key={module.id}>
                <span><strong>{module.title}</strong><small>{module.completedTopics}/{module.totalTopics} topics passed · module test {module.moduleTestPassed ? "passed" : "not passed"}</small></span>
                <b>{module.progressPercent}%</b>
                <i aria-hidden="true"><span style={{ width: `${module.progressPercent}%` }} /></i>
              </div>
            ))}
          </div>
        ) : <p className="analytics-empty">Module progress will appear here as you study the separate Complete Course track.</p>}
        <p className="complete-course-progress-note">This progress is separate and never changes Roadmap completion, XP, streaks, or exam eligibility.</p>
      </article>

      {loading && !analytics ? (
        <div className="analytics-chart-grid" role="status" aria-label="Loading progress charts">
          {Array.from({ length: 4 }, (_, index) => <div key={index} className="glass-card analytics-chart-card analytics-skeleton" />)}
        </div>
      ) : error && !analytics ? (
        <div className="analytics-unavailable glass-card" role="status">
          <strong>Your charts are taking a break.</strong>
          <span>Retry to reload your private progress data.</span>
          <button type="button" className="secondary-button compact" onClick={() => setRetry((value) => value + 1)}>Retry charts</button>
        </div>
      ) : (
        <>
        <div className="analytics-chart-grid">
          <article className="glass-card analytics-chart-card">
            <div className="analytics-card-heading"><div><span className="card-kicker">COURSE MILESTONES</span><h2>Days completed</h2></div></div>
            <div className="analytics-donut-wrap" role="img" aria-label={`${summary?.completedDays ?? 0} completed learning days and ${completedVsRemaining[1]?.value ?? 0} remaining`}>
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={completedVsRemaining} dataKey="value" nameKey="name" innerRadius={62} outerRadius={88} paddingAngle={3}>
                    {completedVsRemaining.map((entry, index) => <Cell key={entry.name} fill={index === 0 ? chartColors[0] : "var(--analytics-muted)"} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <strong className="analytics-donut-label">{summary?.overallCompletionPercent ?? 0}%</strong>
            </div>
            <p className="analytics-chart-caption">{summary?.completedDays ?? 0} complete · {completedVsRemaining[1]?.value ?? 0} to go</p>
          </article>
          <article className="glass-card analytics-chart-card">
            <div className="analytics-card-heading"><div><span className="card-kicker">REAL ACTIVITY</span><h2>Activity types</h2></div></div>
            {analytics?.activityBreakdown.some((item) => item.total > 0) ? (
              <>
                <div role="img" aria-label="Completed activity breakdown by theory, practice, quizzes, and tests">
                  <ResponsiveContainer width="100%" height={220}>
                    <PieChart>
                      <Pie data={analytics.activityBreakdown} dataKey="completed" nameKey="label" innerRadius={48} outerRadius={82} paddingAngle={2}>
                        {analytics.activityBreakdown.map((entry, index) => <Cell key={entry.type} fill={activityChartColors[index]} />)}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <ul className="analytics-legend">
                  {analytics.activityBreakdown.map((item, index) => (
                    <li key={item.type}><i style={{ backgroundColor: activityChartColors[index] }} />{item.label}: {item.completed}/{item.total}</li>
                  ))}
                </ul>
              </>
            ) : <p className="analytics-empty">Activity details will appear as you study.</p>}
          </article>
          <article className="glass-card analytics-chart-card">
            <div className="analytics-card-heading">
              <div><span className="card-kicker">STUDY RHYTHM</span><h2>Minutes per day</h2></div>
              <div className="analytics-range-switch" role="group" aria-label="Study chart date range">
                {([7, 30, 90] as const).map((days) => (
                  <button key={days} type="button" aria-pressed={studyRange === days} onClick={() => setStudyRange(days)}>{days}d</button>
                ))}
              </div>
            </div>
            {activityChartData.some((day) => day.minutes > 0) ? (
              <div className="analytics-rechart" role="img" aria-label={`Recorded study minutes per day over the last ${studyRange} days`}>
                <ResponsiveContainer width="100%" height={230}>
                  <BarChart data={activityChartData} margin={{ top: 8, right: 8, left: -18, bottom: 4 }}>
                    <CartesianGrid stroke="var(--analytics-grid)" vertical={false} />
                    <XAxis dataKey="date" tickFormatter={(date: string) => formatDate(date, { day: "numeric" })} stroke="var(--analytics-axis)" minTickGap={20} />
                    <YAxis stroke="var(--analytics-axis)" allowDecimals={false} />
                    <Tooltip labelFormatter={(date) => formatDate(String(date), { weekday: "short", month: "short", day: "numeric" })} />
                    <Bar dataKey="minutes" name="Study minutes" fill={chartColors[0]} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : <p className="analytics-empty">Study minutes will appear after your first tracked session.</p>}
          </article>
          <article className="glass-card analytics-chart-card">
            <div className="analytics-card-heading"><div><span className="card-kicker">COURSE-WIDE</span><h2>Cumulative progress</h2></div><span>activities completed</span></div>
            {progressChartData.length ? (
              <div className="analytics-rechart" role="img" aria-label="Cumulative completed activities across the 29 learning days">
                <ResponsiveContainer width="100%" height={230}>
                  <LineChart data={progressChartData} margin={{ top: 8, right: 12, left: -18, bottom: 4 }}>
                    <CartesianGrid stroke="var(--analytics-grid)" vertical={false} />
                    <XAxis dataKey="dayNumber" tickFormatter={(day: number) => `D${day}`} stroke="var(--analytics-axis)" minTickGap={16} />
                    <YAxis domain={[0, 100]} unit="%" stroke="var(--analytics-axis)" />
                    <Tooltip labelFormatter={(day) => `Day ${day}`} />
                    <Line type="monotone" dataKey="percent" name="Cumulative progress" stroke={chartColors[1]} strokeWidth={3} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : <p className="analytics-empty">Progress will appear as activities are completed.</p>}
          </article>
          <article className="glass-card analytics-chart-card">
            <div className="analytics-card-heading"><div><span className="card-kicker">QUIZ PRACTICE</span><h2>Score trend</h2></div><span>{quizValues.length} attempts</span></div>
            {analytics?.quizScores.length ? (
              <div className="analytics-rechart" role="img" aria-label="Quiz score trend, shown as a percentage">
                <ResponsiveContainer width="100%" height={230}>
                  <LineChart data={analytics.quizScores} margin={{ top: 8, right: 12, left: -18, bottom: 4 }}>
                    <CartesianGrid stroke="var(--analytics-grid)" vertical={false} />
                    <XAxis dataKey="submittedAt" tickFormatter={(value: string) => formatDate(value.slice(0, 10))} stroke="var(--analytics-axis)" minTickGap={20} />
                    <YAxis domain={[0, 100]} unit="%" stroke="var(--analytics-axis)" />
                    <Tooltip labelFormatter={(value) => formatSessionTime(String(value), analytics.timeZone)} />
                    <Line type="monotone" dataKey="scorePercent" name="Score" stroke={chartColors[2]} strokeWidth={3} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : <p className="analytics-empty">Your quiz scores will appear after your first attempt.</p>}
          </article>
        </div>
        <div className="analytics-detail-grid">
          <article className="glass-card analytics-chart-card">
            <div className="analytics-card-heading"><div><span className="card-kicker">PERSONAL PATTERN</span><h2>When you study</h2></div><span>{analytics?.timeZone}</span></div>
            <div className="analytics-heatmap" role="img" aria-label="Study session start times by weekday and local hour">
              <div className="analytics-heatmap-hours"><span /><span>12a</span><span>6a</span><span>12p</span><span>6p</span><span>11p</span></div>
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((weekday) => (
                <div className="analytics-heatmap-row" key={weekday}>
                  <span>{weekday}</span>
                  {Array.from({ length: 24 }, (_, hour) => {
                    const count = analytics?.studyHeatmap.find((cell) => cell.weekday === weekday && cell.hour === hour)?.sessionsStarted ?? 0;
                    return <i key={hour} title={`${weekday}, ${hour}:00 — ${count} session${count === 1 ? "" : "s"}`} style={{ opacity: count ? .25 + .75 * count / maxHeat : .08 }} />;
                  })}
                </div>
              ))}
            </div>
            <p className="analytics-chart-caption">Each mark represents a session start in your local time.</p>
          </article>
          <article className="glass-card analytics-chart-card">
            <div className="analytics-card-heading"><div><span className="card-kicker">STUDY SESSIONS</span><h2>Recent timeline</h2></div></div>
            {sessions.length ? (
              <ol className="analytics-session-list">
                {sessions.slice(0, 12).map((studySession) => (
                  <li key={studySession.sessionId}>
                    <span className="analytics-session-marker" />
                    <div>
                      <strong>{formatSessionTime(studySession.startedAt, analytics?.timeZone ?? "UTC")}</strong>
                      <span>
                        to {formatSessionEnd(studySession.endedAt ?? studySession.lastHeartbeatAt, studySession.startedAt, analytics?.timeZone ?? "UTC")}
                        {" · "}{formatDuration(studySession.activeMinutes)}
                        {studySession.active ? " · in progress" : ""}
                        {studySession.dayNumber ? ` · Day ${studySession.dayNumber}` : ""}
                      </span>
                    </div>
                  </li>
                ))}
              </ol>
            ) : <p className="analytics-empty">Your study sessions will appear here once recorded.</p>}
          </article>
          <article className="glass-card analytics-chart-card analytics-wide-card">
            <div className="analytics-card-heading"><div><span className="card-kicker">QUIZ REVIEW</span><h2>Topics to revisit</h2></div></div>
            {analytics?.weakestTopics.length ? (
              <ol className="analytics-weak-topics">
                {analytics.weakestTopics.map((topic) => (
                  <li key={topic.dayNumber}>
                    <span><strong>Day {topic.dayNumber}: {topic.title}</strong><small>{topic.attempts} quiz attempt{topic.attempts === 1 ? "" : "s"}</small></span>
                    <strong>{topic.averageScore}%</strong>
                  </li>
                ))}
              </ol>
            ) : <p className="analytics-empty">Complete a quiz to get a personalized review list.</p>}
          </article>
          <article className="glass-card analytics-chart-card analytics-wide-card">
            <div className="analytics-card-heading"><div><span className="card-kicker">DAY-BY-DAY</span><h2>Course activity</h2></div></div>
            <div className="analytics-table-wrap">
              <table className="analytics-day-table">
                <thead><tr><th>Day</th><th>Status</th><th>Progress</th><th>Study time</th><th>Quiz</th><th>Completed</th></tr></thead>
                <tbody>
                  {(analytics?.dayProgress ?? []).map((day) => (
                    <tr key={day.dayNumber}>
                      <th scope="row">Day {day.dayNumber}<small>{day.title}</small></th>
                      <td>{day.status.replace("_", " ")}</td>
                      <td>{day.completionPercent}%</td>
                      <td>{formatDuration(day.studyMinutes)}</td>
                      <td>{day.quizScore === null ? "—" : `${day.quizScore}%`}</td>
                      <td>{day.completedAt ? formatSessionTime(day.completedAt, analytics?.timeZone ?? "UTC") : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
        </div>
        </>
      )}

      <section className="glass-card personal-calendar" aria-labelledby="calendar-title">
        <div className="calendar-heading">
          <div><span className="card-kicker">PERSONAL SPACE</span><h2 id="calendar-title">Study calendar</h2><p>Activity is informational. Notes are private to your account.</p></div>
          <div className="calendar-month-controls">
            <button type="button" className="calendar-nav-button" aria-label="Previous month" onClick={() => changeMonth(-1)}>‹</button>
            <strong>{new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric", timeZone: "UTC" }).format(month)}</strong>
            <button type="button" className="calendar-nav-button" aria-label="Next month" onClick={() => changeMonth(1)}>›</button>
          </div>
        </div>
        {notesError && <div className="calendar-error" role="alert">{notesError}<button type="button" className="text-action" onClick={() => setNotesRetry((value) => value + 1)}>Retry</button></div>}
        <div className="calendar-content">
          <div className="calendar-grid-wrap">
            <div className="calendar-grid calendar-weekdays" aria-hidden="true">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => <span key={day}>{day}</span>)}
            </div>
            <div className="calendar-grid calendar-days" aria-label="Study calendar dates">
              {calendarCells.map((cell) => {
                const hasActivity = Boolean(activityByDate.get(cell.date)?.active_seconds);
                const hasNote = notesByDate.has(cell.date);
                return (
                  <button
                    key={cell.date}
                    type="button"
                    className={[
                      "calendar-day",
                      cell.inMonth ? "" : "calendar-day-outside",
                      selectedDate === cell.date ? "calendar-day-selected" : "",
                      today === cell.date ? "calendar-day-today" : "",
                    ].filter(Boolean).join(" ")}
                    disabled={!cell.inMonth}
                    aria-label={`${formatDate(cell.date, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}${hasActivity ? ", learning activity recorded" : ""}${hasNote ? ", private note saved" : ""}`}
                    aria-pressed={selectedDate === cell.date}
                    aria-current={today === cell.date ? "date" : undefined}
                    onClick={() => setSelectedDate(cell.date)}
                  >
                    <span>{cell.day}</span>
                    <span className="calendar-day-markers" aria-hidden="true">
                      {hasActivity && <i className="calendar-activity-marker" />}
                      {hasNote && <i className="calendar-note-marker" />}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="calendar-legend"><span><i className="calendar-activity-marker" /> Activity</span><span><i className="calendar-note-marker" /> Note saved</span></p>
          </div>
          <div className="calendar-note-card">
            <span className="card-kicker">{formatDate(selectedDate, { weekday: "long", month: "long", day: "numeric" }).toUpperCase()}</span>
            <h3>Your note</h3>
            <p className="calendar-day-summary">
              {selectedActivity
                ? `${Math.round(selectedActivity.active_seconds / 60)} min active · ${selectedActivity.coding_problems_solved} coding problems`
                : "No learning activity recorded for this date."}
            </p>
            <label htmlFor="calendar-note-input">Private note <span>({draft.length}/2000)</span></label>
            <textarea
              id="calendar-note-input"
              maxLength={2000}
              value={draft}
              onChange={(event) => { setDraft(event.target.value); setNoteStatus(""); }}
              placeholder="What would you like to remember?"
              disabled={notesLoading || savingNote || !notesLoaded}
            />
            <div className="calendar-note-actions">
              <button type="button" className="primary-button compact" onClick={() => void saveNote()} disabled={savingNote || notesLoading || !notesLoaded || !draft.trim()}>
                {savingNote ? "Saving…" : "Save note"}
              </button>
              {selectedNote && <button type="button" className="quiet-button" onClick={() => void deleteNote()} disabled={savingNote || notesLoading || !notesLoaded}>Delete</button>}
            </div>
            {noteStatus && <p className="calendar-note-status" role="status">{noteStatus}</p>}
            <p className="calendar-privacy-note">Only your signed-in account can read or change this note. Notes never count toward progress or rewards.</p>
          </div>
        </div>
      </section>
      {notesLoading && <p className="calendar-loading" role="status">Loading your private notes…</p>}
    </section>
  );
}
