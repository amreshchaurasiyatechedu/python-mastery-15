import { useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "./lib/api";
import { parseAnalytics } from "./StudentAnalytics";

type RangeDays = 7 | 30 | 90;
type Analytics = ReturnType<typeof parseAnalytics>;

function localDateKey(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function shiftDate(date: string, amount: number): string {
  const shifted = new Date(`${date}T00:00:00.000Z`);
  shifted.setUTCDate(shifted.getUTCDate() + amount);
  return shifted.toISOString().slice(0, 10);
}

export function getProgressWindow(today: string, days: RangeDays) {
  return { from: shiftDate(today, -(days - 1)), to: today };
}

export function buildActivityChartData(analytics: Analytics, today: string, days: RangeDays) {
  const window = getProgressWindow(today, days);
  const minutesByDate = new Map(analytics.studyMinutesByDate.map(({ date, minutes }) => [date, minutes]));
  return Array.from({ length: days }, (_, index) => {
    const date = shiftDate(window.from, index);
    return { date, minutes: minutesByDate.get(date) ?? 0 };
  });
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", timeZone: "UTC" })
    .format(new Date(`${value}T00:00:00.000Z`));
}

export default function DashboardProgressOverview({
  session,
  onOpenAnalytics,
}: {
  session: Session;
  onOpenAnalytics: () => void;
}) {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const today = localDateKey(new Date(), timeZone);
  const [range, setRange] = useState<RangeDays>(7);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    const window = getProgressWindow(today, 90);
    setLoading(true);
    setError("");
    void api<unknown>(
      session,
      `/analytics/progress?from=${window.from}&to=${window.to}&timeZone=${encodeURIComponent(timeZone)}`,
    )
      .then((payload) => {
        const parsed = parseAnalytics(payload);
        if (active) setAnalytics(parsed);
      })
      .catch((cause: unknown) => {
        console.error("Could not load dashboard progress overview", cause);
        if (active) setError(cause instanceof Error ? cause.message : "Progress could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [retry, session, timeZone, today]);

  const activityData = useMemo(
    () => analytics ? buildActivityChartData(analytics, today, range) : [],
    [analytics, range, today],
  );
  const quizData = (analytics?.quizScores ?? []).slice(-10).map((quiz, index) => ({
    ...quiz,
    attempt: index + 1,
  }));
  const summary = analytics?.summary;
  const completed = summary?.completedDays ?? 0;
  const total = summary?.totalDays ?? 29;
  const pending = Math.max(0, total - completed);
  const completion = Math.max(0, Math.min(100, summary?.overallCompletionPercent ?? 0));
  const inProgressCount = analytics?.dayProgress.filter((day) => day.status === "in_progress").length ?? 0;

  return (
    <section className="dashboard-progress-overview glass-card" aria-labelledby="dashboard-progress-title" aria-busy={loading}>
      <div className="dashboard-progress-heading">
        <div>
          <span className="card-kicker">YOUR REAL COURSE ACTIVITY</span>
          <h2 id="dashboard-progress-title">Progress at a glance</h2>
          <p>Personal progress, synced from your account.</p>
        </div>
        <button type="button" className="text-button" onClick={onOpenAnalytics}>Detailed progress <span aria-hidden="true">→</span></button>
      </div>

      {error ? (
        <div className="dashboard-progress-error" role="alert">
          <span>{error}</span>
          <button type="button" className="secondary-button compact" onClick={() => setRetry((value) => value + 1)}>Retry</button>
        </div>
      ) : loading && !analytics ? (
        <div className="dashboard-progress-loading" role="status" aria-label="Loading progress charts">
          <span /><span /><span />
        </div>
      ) : analytics ? (
        <>
          <div className="dashboard-progress-summary">
            <div className="dashboard-completion-meter">
              <div className="dashboard-completion-ring" style={{ "--completion": `${completion}%` } as CSSProperties}>
                <strong>{completion}%</strong>
                <span>complete</span>
              </div>
              <div className="dashboard-completion-copy">
                <strong>{completed} of {total} lessons complete</strong>
                <span>{pending} pending{inProgressCount ? ` · ${inProgressCount} in progress` : ""}</span>
              </div>
            </div>
            <div className="dashboard-quiz-summary">
              <span className="card-kicker">QUIZ PERFORMANCE</span>
              <strong>{summary?.averageQuizScore === null || summary?.averageQuizScore === undefined
                ? "—"
                : `${summary.averageQuizScore}%`}</strong>
              <span>{quizData.length ? `${quizData.length} recent attempts` : "No quiz attempts yet"}</span>
            </div>
            <div className="dashboard-lesson-summary" aria-label="Lesson status">
              <span><i className="lesson-status-dot lesson-status-complete" />{completed} completed</span>
              <span><i className="lesson-status-dot lesson-status-pending" />{pending} pending</span>
            </div>
          </div>

          <div className="dashboard-progress-charts">
            <article className="dashboard-mini-chart">
              <div className="dashboard-mini-chart-heading">
                <div><span className="card-kicker">DAILY LEARNING</span><h3>Study minutes</h3></div>
                <div className="analytics-range-switch" role="group" aria-label="Dashboard progress range">
                  {([7, 30, 90] as const).map((days) => (
                    <button
                      type="button"
                      key={days}
                      aria-pressed={range === days}
                      onClick={() => setRange(days)}
                    >
                      {days}d
                    </button>
                  ))}
                </div>
              </div>
              {activityData.some((day) => day.minutes > 0) ? (
                <div className="analytics-rechart dashboard-mini-rechart" role="img" aria-label={`Recorded learning minutes per day over the last ${range} days`}>
                  <ResponsiveContainer width="100%" height={190}>
                    <BarChart data={activityData} margin={{ top: 8, right: 8, left: -20, bottom: 4 }}>
                      <CartesianGrid stroke="var(--analytics-grid)" vertical={false} />
                      <XAxis dataKey="date" tickFormatter={formatDate} stroke="var(--analytics-axis)" minTickGap={24} />
                      <YAxis stroke="var(--analytics-axis)" allowDecimals={false} />
                      <Tooltip labelFormatter={(date) => formatDate(String(date))} />
                      <Bar dataKey="minutes" name="Study minutes" fill="var(--analytics-chart-1)" radius={[5, 5, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : <p className="dashboard-progress-empty">Study activity will appear after your first tracked session.</p>}
            </article>

            <article className="dashboard-mini-chart">
              <div className="dashboard-mini-chart-heading">
                <div><span className="card-kicker">QUIZ SCORES</span><h3>Recent performance</h3></div>
                <span className="dashboard-quiz-timeframe">Last 90 days</span>
              </div>
              {quizData.length ? (
                <div className="analytics-rechart dashboard-mini-rechart" role="img" aria-label="Recent quiz scores as percentages">
                  <ResponsiveContainer width="100%" height={190}>
                    <LineChart data={quizData} margin={{ top: 8, right: 8, left: -20, bottom: 4 }}>
                      <CartesianGrid stroke="var(--analytics-grid)" vertical={false} />
                      <XAxis dataKey="attempt" tickFormatter={(attempt: number) => `#${attempt}`} stroke="var(--analytics-axis)" />
                      <YAxis domain={[0, 100]} unit="%" stroke="var(--analytics-axis)" />
                      <Tooltip labelFormatter={(attempt) => `Quiz ${attempt}`} />
                      <Line type="monotone" dataKey="scorePercent" name="Score" stroke="var(--analytics-chart-2)" strokeWidth={3} dot={{ r: 3 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : <p className="dashboard-progress-empty">Quiz scores will appear after your first attempt.</p>}
            </article>
          </div>
        </>
      ) : (
        <div className="dashboard-progress-empty" role="status">No progress data is available yet.</div>
      )}
    </section>
  );
}
