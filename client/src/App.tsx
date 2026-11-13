import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, animate as animateValue, motion, useReducedMotion } from "framer-motion";
import type { CSSProperties, FormEvent, KeyboardEvent as ReactKeyboardEvent, ReactNode } from "react";
import { createPortal } from "react-dom";
import type { Session } from "@supabase/supabase-js";
import { EXAM_DAY, LEARNING_DAYS } from "@python-mastery/contracts";
import type {
  CourseAssignment,
  CourseAssessment as Assessment,
  CourseAssessmentQuestion as AssessmentQuestion,
  CourseAssessmentsResponse,
  CourseDayDetail,
  CourseExample,
  ExamAttempt,
  ExamQuestion,
  ExamResultDetails,
  RoadmapDay,
} from "@python-mastery/contracts";
import { playgroundChallenges } from "./data/playground";
import { api, apiBlob, apiUrl, checkApiHealth } from "./lib/api";
import { getDayChecklistItems } from "./lib/dashboardData";
import {
  normalizeArrayField,
  normalizeAssessments,
  normalizeCourseDayDetail,
  normalizeExamAttempt,
  normalizeExamEligibility,
  normalizeRoadmapDays,
} from "./lib/normalizers";
import { getAuthErrorMessage } from "./lib/authErrors";
import { explainPythonError, visualizePythonSnippet, type ExplanationLanguage, type VisualizerStep } from "./lib/learningTools";
import { getCurrentLearningStage, getDayEncouragement, getLearningPathStages, getQuizFlowStep, getQuizResultSummary } from "./lib/learningFlow";
import { findCurrentRoadmapDay, groupRoadmapWeeks } from "./lib/roadmap";
import { createTryItUrl, decodeTryItSnippet } from "./lib/tryItLinks";
import { runPythonSnippet, runPythonTestsInWorker, type PythonTestCase, type PythonTestResult } from "./lib/pythonRunner";
import { invalidSupabaseUrl, missingSupabaseVariables, supabase, supabaseConfigured } from "./lib/supabase";
import CertificateVerification from "./CertificateVerification";
import AdminPanel from "./AdminPanel";
import ConceptsWorkspace from "./ConceptsWorkspace";
import CompleteCourseWorkspace from "./CompleteCourseWorkspace";
import BadgeIcon from "./BadgeIcon";
import GlobalSearch from "./GlobalSearch";
import TopicSidebar, { TopicBreadcrumbs, TopicPager, type LearningTopicGroup } from "./LearningNavigation";
import TryItWorkspace, { type TryItExample } from "./TryItWorkspace";
import ErrorBoundary from "./ErrorBoundary";
import StudentAnalytics from "./StudentAnalytics";
import DashboardProgressOverview from "./DashboardProgressOverview";
import ResilientEditor from "./ResilientEditor";
import PythonCodeBlock from "./PythonCodeBlock";
import { getPythonMonacoTheme, registerPythonMonacoThemes, type AppTheme } from "./pythonCode";
import { ArrowRight, ArrowUpRight, BookOpen, Check, CircleCheck, CircleDot, Milestone, Trophy } from "lucide-react";

const StudentCalendar = lazy(() => import("./StudentCalendar"));
const StudentNotesWidget = lazy(() => import("./StudentCalendar").then((module) => ({ default: module.StudentNotesWidget })));
const SceneSlot = lazy(() => import("./SceneSlot"));

type Screen = "dashboard" | "roadmap" | "day" | "exam" | "playground" | "concepts" | "complete-course" | "admin" | "tryit" | "analytics" | "calendar";
type AuthView = "landing" | "login" | "signup";
type Theme = "dark" | "light";
interface StudyTarget {
  screen: "day" | "concepts" | "complete-course";
  dayNumber?: number;
  conceptSlug?: string;
  courseModuleSlug?: string;
  courseTopicSlug?: string;
}
const rewardsUpdatedEvent = "python-mastery:rewards-updated";

function getSharedSnippetFromLocation() {
  return decodeTryItSnippet(new URLSearchParams(window.location.search).get("try"));
}

function getSavedStudyTarget(userId: string): StudyTarget | null {
  try {
    const saved = localStorage.getItem(`python-mastery-last-topic:${userId}`);
    if (!saved) return null;
    const target: unknown = JSON.parse(saved);
    if (!target || typeof target !== "object") return null;
    const value = target as Record<string, unknown>;
    if (value.screen === "day" && Number.isInteger(value.dayNumber)
      && Number(value.dayNumber) >= 1 && Number(value.dayNumber) <= LEARNING_DAYS) {
      return { screen: "day", dayNumber: Number(value.dayNumber) };
    }
    if (value.screen === "concepts" && typeof value.conceptSlug === "string") {
      return { screen: "concepts", conceptSlug: value.conceptSlug };
    }
    if (value.screen === "complete-course" && typeof value.courseModuleSlug === "string") {
      return {
        screen: "complete-course",
        courseModuleSlug: value.courseModuleSlug,
        ...(typeof value.courseTopicSlug === "string" ? { courseTopicSlug: value.courseTopicSlug } : {}),
      };
    }
  } catch {
    return null;
  }
  return null;
}

function notifyRewardsUpdated() {
  window.dispatchEvent(new Event(rewardsUpdatedEvent));
}

function ApiHealthBanner() {
  const [checked, setChecked] = useState(false);
  const [reachable, setReachable] = useState(true);
  const [checking, setChecking] = useState(false);

  const checkHealth = useCallback(async () => {
    setChecking(true);
    const healthy = await checkApiHealth();
    setReachable(healthy);
    setChecked(true);
    setChecking(false);
  }, []);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    void checkHealth();
    const intervalId = window.setInterval(() => void checkHealth(), 30_000);
    window.addEventListener("online", checkHealth);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("online", checkHealth);
    };
  }, [checkHealth]);

  if (!import.meta.env.DEV || !checked || reachable) return null;
  return (
    <div className="notice error-notice api-health-warning" role="status">
      Cannot reach the API server at {apiUrl}. Practice history and course data may not load.
      <button className="quiet-button" disabled={checking} onClick={() => void checkHealth()}>
        {checking ? "Checking…" : "Retry connection"}
      </button>
    </div>
  );
}

interface DashboardStats {
  currentDay: number | null;
  currentDayCompletionPercent: number | null;
  completedDays: number;
  courseProgressPercent: number;
  streakDays: number;
  longestStreakDays: number;
  problemsSolved: number;
  quizAveragePercent: number | null;
  quizAttempts: number;
  learningTimeSeconds: number;
  examStatus: "locked" | "available" | "in_progress" | "grading" | "passed" | "failed";
  examScore: number | null;
  certificateId: string | null;
}

function normalizeDashboardStats(value: unknown): DashboardStats | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const stats = value as Record<string, unknown>;
  const examStatuses = ["locked", "available", "in_progress", "grading", "passed", "failed"];
  const nullableNumbersAreValid = (entry: unknown) => entry === null || typeof entry === "number";
  if ((stats.currentDay !== null && typeof stats.currentDay !== "number")
    || !nullableNumbersAreValid(stats.currentDayCompletionPercent)
    || typeof stats.completedDays !== "number"
    || typeof stats.courseProgressPercent !== "number"
    || typeof stats.streakDays !== "number"
    || typeof stats.longestStreakDays !== "number"
    || typeof stats.problemsSolved !== "number"
    || !nullableNumbersAreValid(stats.quizAveragePercent)
    || typeof stats.quizAttempts !== "number"
    || typeof stats.learningTimeSeconds !== "number"
    || typeof stats.examStatus !== "string"
    || !examStatuses.includes(stats.examStatus)
    || !nullableNumbersAreValid(stats.examScore)
    || (stats.certificateId !== null && typeof stats.certificateId !== "string")) {
    console.error("Dashboard API response was incomplete or invalid.");
    return null;
  }
  return stats as unknown as DashboardStats;
}

interface AssessmentReview {
  questionId: string;
  correct: boolean;
  correctAnswer: string;
  explanation: string;
}

interface AssessmentAttemptResult {
  scorePercent: number;
  passed: boolean;
  passPercent: number;
  xpEarned: number;
  review: AssessmentReview[];
}

function normalizeAssessmentReview(value: unknown): AssessmentReview | null {
  if (!isObjectRecord(value)
    || typeof value.questionId !== "string"
    || typeof value.correct !== "boolean"
    || typeof value.correctAnswer !== "string"
    || typeof value.explanation !== "string") {
    return null;
  }
  return {
    questionId: value.questionId,
    correct: value.correct,
    correctAnswer: value.correctAnswer,
    explanation: value.explanation,
  };
}

function normalizeAssessmentAttemptResult(value: unknown): AssessmentAttemptResult | null {
  if (!isObjectRecord(value)
    || typeof value.scorePercent !== "number"
    || typeof value.passed !== "boolean"
    || typeof value.passPercent !== "number"
    || typeof value.xpEarned !== "number"
    || !Array.isArray(value.review)) {
    return null;
  }
  const review = value.review.map(normalizeAssessmentReview);
  if (review.some((item) => item === null)) return null;
  return {
    scorePercent: value.scorePercent,
    passed: value.passed,
    passPercent: value.passPercent,
    xpEarned: value.xpEarned,
    review: review as AssessmentReview[],
  };
}

function App() {
  const [theme, setTheme] = useState<Theme>(() => {
    try {
      return localStorage.getItem("python-mastery-theme") === "light" ? "light" : "dark";
    } catch {
      return "dark";
    }
  });
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [passwordRecovery, setPasswordRecovery] = useState(false);
  const [sessionError, setSessionError] = useState("");
  const [sharedSnippet] = useState(getSharedSnippetFromLocation);
  const [screen, setScreen] = useState<Screen>(() => sharedSnippet ? "tryit" : "dashboard");
  const [calendarInitialDate, setCalendarInitialDate] = useState<string | null>(null);
  const [authView, setAuthView] = useState<AuthView>("landing");
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [daySectionTarget, setDaySectionTarget] = useState<{ dayNumber: number; targetId: string } | null>(null);
  const [initialConceptSlug, setInitialConceptSlug] = useState<string | null>(null);
  const [courseModuleSlug, setCourseModuleSlug] = useState<string | null>(null);
  const [courseTopicSlug, setCourseTopicSlug] = useState<string | null>(null);
  const [tryItSnippet, setTryItSnippet] = useState<TryItExample>(() => ({
    title: "Shared Python snippet",
    code: sharedSnippet?.code ?? 'print("Hello, Python!")',
    input: sharedSnippet?.input ?? "",
    expectedOutput: "",
    runnable: true,
  }));
  const [tryItReturn, setTryItReturn] = useState<{ screen: Screen; dayNumber: number | null; conceptSlug: string | null }>({
    screen: "dashboard",
    dayNumber: null,
    conceptSlug: null,
  });
  const [lastStudyTarget, setLastStudyTarget] = useState<StudyTarget | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const learningSessionIds = useRef<Map<string, string>>(new Map());
  const verificationMatch = window.location.pathname.match(/^\/verify\/([A-Fa-f0-9]{24})\/?$/);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("python-mastery-theme", theme);
    } catch {
      // Theme selection remains available for this visit when storage is disabled.
    }
  }, [theme]);

  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return;
    }
    void supabase.auth.getSession().then(({ data, error }) => {
      if (error) console.error("Could not restore the sign-in session", error);
      setSession(data.session);
      setAuthLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);
      if (event === "PASSWORD_RECOVERY") setPasswordRecovery(true);
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) {
      setIsAdmin(false);
      setLastStudyTarget(null);
      return;
    }
    setLastStudyTarget(getSavedStudyTarget(session.user.id));
    let active = true;
    void api<{ isAdmin: boolean }>(session, "/admin/session")
      .then((result) => { if (active) setIsAdmin(result.isAdmin); })
      .catch(() => { if (active) setIsAdmin(false); });
    return () => { active = false; };
  }, [session]);

  useEffect(() => {
    if (!session) {
      learningSessionIds.current.clear();
      return;
    }

    const activityKey = screen === "day" && selectedDay !== null ? `day-${selectedDay}` : "general";
    const storageKey = `python-mastery-learning-session:${session.user.id}:${activityKey}`;
    let sessionId = learningSessionIds.current.get(activityKey);
    if (!sessionId) {
      try {
        sessionId = sessionStorage.getItem(storageKey) ?? crypto.randomUUID();
        sessionStorage.setItem(storageKey, sessionId);
      } catch (error) {
        console.error("Could not persist the learning session identifier", error);
        sessionId = crypto.randomUUID();
      }
      learningSessionIds.current.set(activityKey, sessionId);
    }
    const heartbeat = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const response = await api<{ sessionId: string; activeSeconds: number }>(session, "/learning-time/heartbeat", {
          method: "POST",
          body: JSON.stringify({
            sessionId,
            dayNumber: screen === "day" ? selectedDay : null,
          }),
        });
        sessionId = response.sessionId;
        learningSessionIds.current.set(activityKey, sessionId);
        try {
          sessionStorage.setItem(storageKey, sessionId);
        } catch (storageError) {
          console.error("Could not persist the learning session identifier", storageError);
        }
      } catch (error: unknown) {
        console.error("Could not record active learning time", error);
        setSessionError("Learning time could not be recorded. Please check your connection and try again.");
      }
    };

    heartbeat();
    const intervalId = window.setInterval(heartbeat, 60_000);
    document.addEventListener("visibilitychange", heartbeat);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", heartbeat);
    };
  }, [screen, selectedDay, session]);

  if (verificationMatch) {
    return <CertificateVerification certificateId={verificationMatch[1]} />;
  }

  if (!supabaseConfigured || !supabase) {
    return authView === "landing"
      ? <LandingPage theme={theme} onToggleTheme={() => setTheme((current) => current === "dark" ? "light" : "dark")} onLogin={() => setAuthView("login")} onSignup={() => setAuthView("signup")} />
      : <SetupNotice theme={theme} onToggleTheme={() => setTheme((current) => current === "dark" ? "light" : "dark")} onBack={() => setAuthView("landing")} />;
  }
  if (authLoading) {
    return <LoadingScreen label="Preparing your workspace" />;
  }
  if (passwordRecovery) {
    return <PasswordRecoveryScreen theme={theme} onToggleTheme={() => setTheme((current) => current === "dark" ? "light" : "dark")} onComplete={() => setPasswordRecovery(false)} />;
  }
  if (!session) {
    return authView === "landing"
      ? <LandingPage theme={theme} onToggleTheme={() => setTheme((current) => current === "dark" ? "light" : "dark")} onLogin={() => setAuthView("login")} onSignup={() => setAuthView("signup")} />
      : (
        <AuthScreen
          key={authView}
          theme={theme}
          onToggleTheme={() => setTheme((current) => current === "dark" ? "light" : "dark")}
          initialMode={authView}
          onBack={() => setAuthView("landing")}
          onSwitchMode={(mode) => setAuthView(mode)}
        />
      );
  }

  const openDay = (dayNumber: number, targetId?: string) => {
    setSelectedDay(dayNumber);
    setDaySectionTarget(targetId ? { dayNumber, targetId } : null);
    const target: StudyTarget = { screen: "day", dayNumber };
    setLastStudyTarget(target);
    try {
      localStorage.setItem(`python-mastery-last-topic:${session.user.id}`, JSON.stringify(target));
    } catch (error) {
      console.error("Could not save your last learning topic", error);
    }
    setScreen("day");
  };
  const openConcept = (conceptSlug: string) => {
    setInitialConceptSlug(conceptSlug);
    const target: StudyTarget = { screen: "concepts", conceptSlug };
    setLastStudyTarget(target);
    try {
      localStorage.setItem(`python-mastery-last-topic:${session.user.id}`, JSON.stringify(target));
    } catch (error) {
      console.error("Could not save your last learning topic", error);
    }
    setScreen("concepts");
  };
  const openConceptLibrary = () => {
    setInitialConceptSlug(null);
    setScreen("concepts");
  };
  const openCompleteCourse = (moduleSlug?: string, topicSlug?: string) => {
    setCourseModuleSlug(moduleSlug ?? null);
    setCourseTopicSlug(topicSlug ?? null);
    if (moduleSlug) {
      const target: StudyTarget = {
        screen: "complete-course",
        courseModuleSlug: moduleSlug,
        ...(topicSlug ? { courseTopicSlug: topicSlug } : {}),
      };
      setLastStudyTarget(target);
      try {
        localStorage.setItem(`python-mastery-last-topic:${session.user.id}`, JSON.stringify(target));
      } catch (error) {
        console.error("Could not save your last Complete Course topic", error);
      }
    }
    setScreen("complete-course");
  };
  const openCalendar = (date?: string) => {
    setCalendarInitialDate(date ?? null);
    setScreen("calendar");
  };
  const openTryIt = (example: TryItExample, conceptSlug?: string) => {
    setTryItSnippet(example);
    setTryItReturn({ screen, dayNumber: selectedDay, conceptSlug: conceptSlug ?? initialConceptSlug });
    setScreen("tryit");
  };
  const closeTryIt = () => {
    setSelectedDay(tryItReturn.dayNumber);
    setInitialConceptSlug(tryItReturn.conceptSlug);
    setScreen(tryItReturn.screen === "tryit" ? "dashboard" : tryItReturn.screen);
  };
  const continueWhereLeftOff = () => {
    if (!lastStudyTarget) return;
    if (lastStudyTarget.screen === "day" && lastStudyTarget.dayNumber) openDay(lastStudyTarget.dayNumber);
    else if (lastStudyTarget.screen === "concepts" && lastStudyTarget.conceptSlug) openConcept(lastStudyTarget.conceptSlug);
    else if (lastStudyTarget.screen === "complete-course" && lastStudyTarget.courseModuleSlug) {
      openCompleteCourse(lastStudyTarget.courseModuleSlug, lastStudyTarget.courseTopicSlug);
    }
  };
  const returnHome = () => {
    setSelectedDay(null);
    setScreen("dashboard");
    setSessionError("");
  };
  const signOut = async () => {
    if (!supabase) return;
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not sign out.";
      setSessionError(message);
      console.error("Could not sign out", error);
    }
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="brand" onClick={returnHome} aria-label="Python Mastery home">
          <span className="brand-mark">Py</span>
          <span>python<span className="brand-light">mastery</span></span>
        </button>
        <nav className="signed-in-nav" aria-label="Main navigation">
          <button className={screen === "dashboard" ? "nav-link nav-link-active" : "nav-link"} onClick={returnHome}>Dashboard</button>
          <button className={screen === "roadmap" ? "nav-link nav-link-active" : "nav-link"} onClick={() => setScreen("roadmap")}>Roadmap</button>
          <button className={screen === "analytics" ? "nav-link nav-link-active" : "nav-link"} onClick={() => setScreen("analytics")}>Progress</button>
          <button className={screen === "complete-course" ? "nav-link nav-link-active" : "nav-link"} onClick={() => openCompleteCourse()}>Complete Course</button>
          <button className={screen === "calendar" ? "nav-link nav-link-active" : "nav-link"} onClick={() => openCalendar()}>Calendar</button>
          <button className={screen === "concepts" ? "nav-link nav-link-active" : "nav-link"} onClick={openConceptLibrary}>Concept Library</button>
          {isAdmin && <button className={screen === "admin" ? "nav-link nav-link-active" : "nav-link"} onClick={() => setScreen("admin")}>Admin</button>}
        </nav>
        <div className="topbar-right">
          <GlobalSearch
            session={session}
            onOpenDay={openDay}
            onOpenConcept={openConcept}
            onOpenCourseTopic={openCompleteCourse}
            onTryExample={openTryIt}
          />
          {lastStudyTarget && <button className="secondary-button compact continue-topic-button" type="button" onClick={continueWhereLeftOff}>Continue where you left off</button>}
          <span className="signed-in">{session.user.email}</span>
          <GamificationNav session={session} />
          <ThemeToggle theme={theme} onToggle={() => setTheme((current) => current === "dark" ? "light" : "dark")} />
          <button
            className="quiet-button"
            onClick={() => void signOut()}
          >
            Sign out
          </button>
        </div>
      </header>
      <ApiHealthBanner />
      {sessionError && (
        <div className="main-content"><div className="notice error-notice" role="alert">{sessionError}</div></div>
      )}
      <main className="main-content">
        <ErrorBoundary key={screen} componentName={`${screen} screen`}>
        <AnimatePresence mode="wait">
          {screen === "dashboard" && (
            <Dashboard
              key="dashboard"
              session={session}
              onOpenDay={openDay}
              onOpenRoadmap={() => setScreen("roadmap")}
              onOpenExam={() => setScreen("exam")}
              onOpenPlayground={openConceptLibrary}
              onOpenAnalytics={() => setScreen("analytics")}
              onOpenCalendar={openCalendar}
            />
          )}
          {screen === "analytics" && (
            <StudentAnalytics key="analytics" session={session} onBack={returnHome} onOpenCompleteCourse={() => openCompleteCourse()} />
          )}
          {screen === "complete-course" && (
            <CompleteCourseWorkspace
              key="complete-course"
              session={session}
              initialModuleSlug={courseModuleSlug}
              initialTopicSlug={courseTopicSlug}
              onBack={returnHome}
              onOpenConcept={openConcept}
              onTryExample={openTryIt}
              onRememberTopic={(moduleSlug, topicSlug) => {
                setCourseModuleSlug(moduleSlug);
                setCourseTopicSlug(topicSlug);
                const target: StudyTarget = { screen: "complete-course", courseModuleSlug: moduleSlug, courseTopicSlug: topicSlug };
                setLastStudyTarget(target);
                try {
                  localStorage.setItem(`python-mastery-last-topic:${session.user.id}`, JSON.stringify(target));
                } catch (error) {
                  console.error("Could not save your last Complete Course topic", error);
                }
              }}
            />
          )}
          {screen === "calendar" && (
            <Suspense fallback={<div className="calendar-loading glass-card" role="status">Loading your calendar…</div>}>
              <StudentCalendar
                key="calendar"
                session={session}
                initialDate={calendarInitialDate}
                onBack={returnHome}
                onOpenDay={openDay}
                onOpenConcept={openConcept}
              />
            </Suspense>
          )}
          {screen === "roadmap" && (
            <RoadmapWorkspace
              key="roadmap"
              session={session}
              onOpenDay={openDay}
              onOpenExam={() => setScreen("exam")}
              onBack={returnHome}
            />
          )}
          {screen === "day" && selectedDay !== null && (
            <DayWorkspace
              key={`day-${selectedDay}`}
              session={session}
              theme={theme}
              dayNumber={selectedDay}
              onBack={returnHome}
              onOpenDay={openDay}
              initialTargetId={daySectionTarget?.dayNumber === selectedDay ? daySectionTarget.targetId : null}
              onTryExample={openTryIt}
            />
          )}
          {screen === "exam" && (
            <ExamWorkspace key="exam" session={session} onBack={returnHome} />
          )}
          {screen === "playground" && (
            <Playground key="playground" session={session} theme={theme} onBack={returnHome} />
          )}
          {screen === "concepts" && (
            <ConceptsWorkspace
              key="concepts"
              session={session}
              onBack={returnHome}
              initialSlug={initialConceptSlug}
              theme={theme}
              onTryExample={openTryIt}
              onRememberConcept={(slug) => {
                const target: StudyTarget = { screen: "concepts", conceptSlug: slug };
                setLastStudyTarget(target);
                try {
                  localStorage.setItem(`python-mastery-last-topic:${session.user.id}`, JSON.stringify(target));
                } catch (error) {
                  console.error("Could not save your last learning topic", error);
                }
              }}
            />
          )}
          {screen === "tryit" && (
            <TryItWorkspace
              key={`${tryItSnippet.title}-${tryItSnippet.code}`}
              example={tryItSnippet}
              theme={theme}
              onBack={closeTryIt}
              createShareUrl={(code, input) => createTryItUrl(window.location.href, { code, input })}
            />
          )}
          {screen === "admin" && isAdmin && (
            <AdminPanel key="admin" session={session} onBack={returnHome} />
          )}
        </AnimatePresence>
        </ErrorBoundary>
      </main>
      <footer className="site-footer">
        <span>One focused step at a time.</span>
        <span>Built for curious minds</span>
      </footer>
    </div>
  );
}

function ThemeToggle({ theme, onToggle }: { theme: Theme; onToggle: () => void }) {
  const nextTheme = theme === "dark" ? "light" : "dark";
  return (
    <button
      className="theme-toggle"
      type="button"
      aria-label={`Switch to ${nextTheme} theme`}
      aria-pressed={theme === "light"}
      onClick={onToggle}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        {theme === "dark"
          ? <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" /></>
          : <path d="M20.5 15.5A8.5 8.5 0 0 1 8.5 3.5 8.5 8.5 0 1 0 20.5 15.5Z" />}
      </svg>
      <span>{nextTheme === "light" ? "Light" : "Dark"}</span>
    </button>
  );
}

function LandingPage({ theme, onToggleTheme, onLogin, onSignup }: { theme: Theme; onToggleTheme: () => void; onLogin: () => void; onSignup: () => void }) {
  return (
    <div className="public-shell">
      <header className="topbar public-topbar">
        <a className="brand" href="/" aria-label="Python Mastery home">
          <span className="brand-mark">Py</span>
          <span>python<span className="brand-light">mastery</span></span>
        </a>
        <nav className="public-nav" aria-label="Public navigation">
          <a href="#how-it-works">How it works</a>
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          <button className="quiet-button" onClick={onLogin}>Log in</button>
          <button className="primary-button compact" onClick={onSignup}>Start learning <ArrowRight size={14} aria-hidden="true" /></button>
        </nav>
      </header>
      <main>
        <section className="landing-hero">
          <div className="landing-copy">
            <span className="eyebrow"><i className="proof-dot blue" /> YOUR 29-DAY PYTHON JOURNEY</span>
            <h1>From first line<br />to <span>Python confidence.</span></h1>
            <p>Build real skills one focused day at a time—with clear lessons, hands-on coding, and progress that’s earned.</p>
            <div className="landing-actions">
              <button className="primary-button landing-cta" onClick={onSignup}>Start your journey <span>→</span></button>
              <button className="secondary-button landing-login" onClick={onLogin}>I already have an account</button>
            </div>
            <div className="landing-proof">
              <span><i className="proof-dot mint" /> Learn at your own pace</span>
              <span><i className="proof-dot violet" /> Practice in a safe sandbox</span>
              <span><i className="proof-dot blue" /> Unlock each day through mastery</span>
            </div>
          </div>
          <div className="landing-visual" aria-label="Python learning progress illustration">
            <Suspense fallback={null}><SceneSlot variant="hero" label="Abstract floating learning tiles" /></Suspense>
            <div className="landing-orbit orbit-outer" />
            <div className="landing-orbit orbit-inner" />
            <div className="landing-code-card glass-card">
              <div className="code-card-top"><span /><span /><span /><small>your_first_program.py</small></div>
              <pre><code><i>01</i> <b>def</b> greet(learner):{"\n"}<i>02</i>     <b>return</b> <em>f"Hello, {"{"}learner{"}"}!"</em>{"\n\n"}<i>04</i> <b>print</b>(greet(<em>"you"</em>)){"\n"}<i>05</i> <strong>→ Hello, you!</strong></code></pre>
              <div className="code-card-status"><Check size={14} aria-hidden="true" /> First step complete <b>01 / {LEARNING_DAYS}</b></div>
            </div>
            <div className="landing-float float-one">Learn by doing</div>
            <div className="landing-float float-two"><ArrowUpRight size={14} aria-hidden="true" /> One day at a time</div>
          </div>
        </section>
        <section className="landing-features" id="how-it-works">
          <div className="landing-section-heading">
            <span className="eyebrow">A PATH THAT BUILDS ON ITSELF</span>
            <h2>Small lessons. <span>Lasting skills.</span></h2>
          </div>
          <div className="feature-grid">
            <article className="glass-card feature-card"><span className="feature-icon feature-violet">01</span><h3>Learn the why</h3><p>Clear explanations and practical examples turn Python concepts into useful tools.</p></article>
            <article className="glass-card feature-card"><span className="feature-icon feature-blue">&gt;_</span><h3>Practice for real</h3><p>Write Python, run challenges in a sandbox, and get feedback from hidden tests.</p></article>
            <article className="glass-card feature-card"><span className="feature-icon feature-mint"><ArrowUpRight size={18} aria-hidden="true" /></span><h3>Earn every unlock</h3><p>Complete each day’s learning, coding, quiz, and test to unlock what comes next.</p></article>
          </div>
          <div className="landing-bottom-cta glass-card">
            <div><span className="card-kicker">YOUR NEXT CHAPTER STARTS HERE</span><h2>Ready to think in Python?</h2></div>
            <button className="primary-button" onClick={onSignup}>Create your free account <span>→</span></button>
          </div>
        </section>
      </main>
      <footer className="site-footer"><span>One focused step at a time.</span><span>Built for curious minds</span></footer>
    </div>
  );
}

function SetupNotice({ theme, onToggleTheme, onBack }: { theme: Theme; onToggleTheme: () => void; onBack: () => void }) {
  return (
    <main className="setup-screen">
      <div className="setup-card glass-card">
        <span className="eyebrow">LOCAL SETUP</span>
        <h1>Connect your learning space</h1>
        <ThemeToggle theme={theme} onToggle={onToggleTheme} />
        <p>
          {missingSupabaseVariables.length > 0
            ? <>Add the following missing variable{missingSupabaseVariables.length === 1 ? "" : "s"} to <code>client/.env</code>, then restart the development server:</>
            : <>The Supabase configuration needs attention in <code>client/.env</code>.</>}
        </p>
        {missingSupabaseVariables.length > 0 && (
          <ul className="setup-missing-variables">
            {missingSupabaseVariables.map((name) => <li key={name}><code>{name}</code></li>)}
          </ul>
        )}
        {invalidSupabaseUrl && (
          <p role="alert">
            <code>VITE_SUPABASE_URL</code> must be an HTTPS base URL ending in <code>.supabase.co</code>,
            with no quotes, trailing slash, or path.
          </p>
        )}
        <p className="muted">The private service-role key belongs only in the API environment.</p>
        <button className="secondary-button" onClick={onBack}>← Back to home</button>
      </div>
    </main>
  );
}

function LoadingScreen({ label }: { label: string }) {
  return (
    <main className="setup-screen">
      <div className="loading-orb" />
      <p>{label}</p>
    </main>
  );
}

function RetryNotice({ message, onRetry, label = "Retry" }: { message: string; onRetry: () => void; label?: string }) {
  return (
    <div className="notice error-notice retry-notice" role="alert">
      <span>{message}</span>
      <button className="secondary-button compact" onClick={onRetry}>{label}</button>
    </div>
  );
}

function AnimatedNumber({ value, suffix = "" }: { value: number; suffix?: string }) {
  const reduceMotion = useReducedMotion();
  const [shown, setShown] = useState(reduceMotion ? value : 0);

  useEffect(() => {
    if (reduceMotion) {
      setShown(value);
      return;
    }
    const controls = animateValue(0, value, {
      duration: 0.32,
      onUpdate: (current) => setShown(Math.round(current)),
    });
    return () => controls.stop();
  }, [reduceMotion, value]);

  return <span aria-label={`${value}${suffix}`}>{shown}{suffix}</span>;
}

function DashboardSkeleton() {
  return (
    <div className="dashboard-skeleton" role="status" aria-label="Loading dashboard">
      <div className="skeleton-block skeleton-hero" />
      <div className="skeleton-stat-grid">{Array.from({ length: 4 }, (_, index) => <div className="skeleton-block" key={index} />)}</div>
      <div className="skeleton-block skeleton-roadmap" />
    </div>
  );
}

function AuthScreen({
  theme,
  onToggleTheme,
  initialMode,
  onBack,
  onSwitchMode,
}: {
  theme: Theme;
  onToggleTheme: () => void;
  initialMode: "login" | "signup";
  onBack: () => void;
  onSwitchMode: (mode: "login" | "signup") => void;
}) {
  const [mode, setMode] = useState<"login" | "signup" | "forgot">(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setMessage("");
    setBusy(true);
    try {
      if (!supabase) throw new Error("Supabase is not configured.");
      if (mode === "forgot") {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin,
        });
        if (resetError) throw resetError;
        setMessage("If an account exists for this email, a password reset link is on its way.");
        return;
      }
      const result = mode === "signup"
        ? await supabase.auth.signUp({ email, password })
        : await supabase.auth.signInWithPassword({ email, password });
      if (result.error) throw result.error;
      if (mode === "signup" && !result.data.session) {
        setMessage("Check your inbox to confirm your email, then sign in here.");
      }
    } catch (submitError) {
      setError(getAuthErrorMessage(
        submitError,
        mode === "forgot" ? "reset" : mode,
      ));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="auth-layout">
      <section className="auth-story">
        <button className="back-button auth-back" onClick={onBack}>← Python Mastery</button>
        <span className="eyebrow">{LEARNING_DAYS} DAYS · ONE NEW SUPERPOWER</span>
        <h1>Think in Python.<br /><span>Build with confidence.</span></h1>
        <p>A guided path from your first line of code to solving real problems.</p>
        <div className="auth-proof">
          <span><i className="proof-dot blue" /> Learn at your own pace</span>
          <span><i className="proof-dot violet" /> Practice in a safe sandbox</span>
          <span><i className="proof-dot mint" /> Prove what you know</span>
        </div>
        <Suspense fallback={null}><SceneSlot variant="hero" label="Abstract floating learning tiles" /></Suspense>
        <div className="story-glow" aria-hidden="true" />
      </section>
      <motion.section
        className="auth-card glass-card"
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32 }}
      >
        <div className="auth-theme-toggle"><ThemeToggle theme={theme} onToggle={onToggleTheme} /></div>
        <div className="card-kicker">
          {mode === "signup" ? "YOUR NEXT CHAPTER" : mode === "forgot" ? "ACCOUNT RECOVERY" : "WELCOME BACK"}
        </div>
        <h2>{mode === "signup" ? "Create your account" : mode === "forgot" ? "Reset your password" : "Sign in to continue"}</h2>
        <p className="muted">Your progress is saved securely to your account.</p>
        <form className="form-stack" onSubmit={(event) => void submit(event)}>
          <label>
            Email address
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>
          {mode !== "forgot" && (
            <label>
              Password
              <input
                type="password"
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                minLength={8}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
              {mode === "signup" && <small>Use at least 8 characters.</small>}
            </label>
          )}
          {error && <div className="notice error-notice" role="alert">{error}</div>}
          {message && <div className="notice success-notice" role="status">{message}</div>}
          <button className="primary-button wide-button" type="submit" disabled={busy}>
            {busy ? "Please wait…" : mode === "signup" ? "Create account" : mode === "forgot" ? "Send reset link" : "Sign in"}
            <span aria-hidden="true">→</span>
          </button>
        </form>
        {mode === "login" && (
          <p className="switch-auth">
            <button className="text-button" type="button" onClick={() => { setMode("forgot"); setError(""); setMessage(""); }}>
              Forgot your password?
            </button>
          </p>
        )}
        <p className="switch-auth">
          {mode === "signup" ? "Already learning with us?" : mode === "forgot" ? "Remembered your password?" : "New to Python Mastery?"}{" "}
          <button
            className="text-button"
            type="button"
            onClick={() => {
              const nextMode = mode === "signup" || mode === "forgot" ? "login" : "signup";
              setMode(nextMode);
              onSwitchMode(nextMode);
              setError("");
              setMessage("");
            }}
          >
            {mode === "signup" || mode === "forgot" ? "Sign in" : "Create an account"}
          </button>
        </p>
      </motion.section>
    </main>
  );
}

function PasswordRecoveryScreen({ theme, onToggleTheme, onComplete }: { theme: Theme; onToggleTheme: () => void; onComplete: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setMessage("");
    setBusy(true);
    try {
      if (!supabase) throw new Error("Supabase is not configured.");
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      setMessage("Your password has been updated.");
      onComplete();
    } catch (updateError) {
      setError(getAuthErrorMessage(updateError, "reset"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="setup-screen">
      <form className="auth-card glass-card form-stack" onSubmit={(event) => void submit(event)}>
        <div className="auth-theme-toggle"><ThemeToggle theme={theme} onToggle={onToggleTheme} /></div>
        <span className="eyebrow">ACCOUNT RECOVERY</span>
        <h1>Choose a new password</h1>
        <label>
          New password
          <input
            type="password"
            autoComplete="new-password"
            minLength={8}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
          <small>Use at least 8 characters.</small>
        </label>
        {error && <div className="notice error-notice" role="alert">{error}</div>}
        {message && <div className="notice success-notice" role="status">{message}</div>}
        <button className="primary-button wide-button" type="submit" disabled={busy}>
          {busy ? "Updating…" : "Update password"}
        </button>
      </form>
    </main>
  );
}

function Dashboard({
  session,
  onOpenDay,
  onOpenRoadmap,
  onOpenExam,
  onOpenPlayground,
  onOpenAnalytics,
  onOpenCalendar,
}: {
  session: Session;
  onOpenDay: (day: number) => void;
  onOpenRoadmap: () => void;
  onOpenExam: () => void;
  onOpenPlayground: () => void;
  onOpenAnalytics: () => void;
  onOpenCalendar: (date?: string) => void;
}) {
  const [days, setDays] = useState<RoadmapDay[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [todayDetail, setTodayDetail] = useState<CourseDayDetail | null>(null);
  const [todayAssessments, setTodayAssessments] = useState<Assessment[]>([]);
  const [todayPlanLoading, setTodayPlanLoading] = useState(false);
  const [todayPlanError, setTodayPlanError] = useState("");
  const [todayPlanRetry, setTodayPlanRetry] = useState(0);
  const [dashboardProgressRetry, setDashboardProgressRetry] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [roadmap, dashboardStats] = await Promise.all([
        api<unknown>(session, "/roadmap"),
        api<unknown>(session, "/dashboard"),
      ]);
      const normalizedStats = normalizeDashboardStats(dashboardStats);
      if (!normalizedStats) throw new Error("The dashboard response was incomplete. Please retry.");
      setDays(normalizeRoadmapDays(roadmap));
      setStats(normalizedStats);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load your dashboard.");
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    let active = true;
    const dayNumber = stats?.currentDay;
    if (dayNumber === null || dayNumber === undefined) {
      setTodayDetail(null);
      setTodayAssessments([]);
      setTodayPlanError("");
      setTodayPlanLoading(false);
      return () => { active = false; };
    }

    setTodayPlanLoading(true);
    setTodayPlanError("");
    setTodayDetail(null);
    setTodayAssessments([]);
    void Promise.all([
      api<unknown>(session, `/day/${dayNumber}`),
      api<unknown>(session, `/day/${dayNumber}/assessments`),
    ])
      .then(([detailValue, assessmentsValue]) => {
        if (!active) return;
        const detail = normalizeCourseDayDetail(detailValue);
        if (!detail) throw new Error("Today’s learning-day response was incomplete. Please retry.");
        setTodayDetail(detail);
        setTodayAssessments(normalizeAssessments(assessmentsValue));
      })
      .catch((planError: unknown) => {
        if (!active) return;
        setTodayPlanError(planError instanceof Error ? planError.message : "Could not load today’s plan.");
      })
      .finally(() => {
        if (active) setTodayPlanLoading(false);
      });

    return () => { active = false; };
  }, [session, stats?.currentDay, todayPlanRetry]);

  const currentDay = stats?.currentDay === null || stats?.currentDay === undefined
    ? undefined
    : days.find((day) => day.dayNumber === stats.currentDay);
  const checklistItems = todayDetail ? getDayChecklistItems(todayDetail, todayAssessments) : [];
  const checklistCompleted = checklistItems.filter((item) => item.done).length;
  const todayProgress = todayDetail
    ? { completed: checklistCompleted, total: checklistItems.length, complete: checklistItems.length > 0 && checklistCompleted === checklistItems.length }
    : null;
  const displayName = session.user.email?.split("@")[0] ?? "learner";

  return (
    <motion.div className="page-enter" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.25 }}>
      <section className="welcome-row">
        <div>
          <span className="eyebrow">YOUR LEARNING SPACE</span>
          <h1>Welcome back, <span>{displayName}.</span></h1>
          <p>Your progress is built from the work you’ve actually completed.</p>
        </div>
        <div className="dashboard-actions">
          <button className="secondary-button" onClick={onOpenAnalytics}>View progress</button>
          <button className="secondary-button" onClick={onOpenRoadmap}>View roadmap <span>↗</span></button>
          <button className="secondary-button" onClick={onOpenPlayground}>
            <span className="terminal-icon">&gt;_</span> Open Concept Library
          </button>
        </div>
      </section>

      {error && <RetryNotice message={error} onRetry={() => void load()} />}
      {loading ? (
        <DashboardSkeleton />
      ) : stats ? (
        <>
          <section className="dashboard-hero-grid">
            <ErrorBoundary componentName="dashboard next-step card" scope="card" onRetry={() => void load()}>
            <article className="glass-card current-day-card">
              <div className="current-day-copy">
                <span className="card-kicker">YOUR NEXT STEP</span>
                {currentDay ? (
                  <>
                    <h2>Day {String(currentDay.dayNumber).padStart(2, "0")} <span>{currentDay.title}</span></h2>
                    <p>{currentDay.summary.split("\n\nLearning objectives:")[0]}</p>
                    <button className="primary-button" onClick={() => onOpenDay(currentDay.dayNumber)}>
                      {currentDay.completionPercent === 0 ? "Start today’s learning" : "Continue learning"} <span>→</span>
                    </button>
                  </>
                ) : stats.examStatus === "available" || stats.examStatus === "in_progress" ? (
                  <>
                    <h2>Your final exam is <span>ready.</span></h2>
                    <p>You’ve completed the {LEARNING_DAYS}-day learning path. Take the capstone when you’re ready.</p>
                    <button className="primary-button" onClick={onOpenExam}>Open final exam <span>→</span></button>
                  </>
                ) : stats.completedDays === LEARNING_DAYS ? (
                  <>
                    <h2>All {LEARNING_DAYS} days <span>complete.</span></h2>
                    <p>{stats.examStatus === "passed" ? "You passed the final exam. Your achievement is recorded." : "Your course progress is complete."}</p>
                  </>
                ) : (
                  <>
                    <h2>Your next lesson is <span>on its way.</span></h2>
                    <p>There isn’t a published unlocked day to continue yet. Your saved progress remains here.</p>
                  </>
                )}
              </div>
              <div className="dashboard-progress-scene-wrap">
                <Suspense fallback={null}><SceneSlot variant="progress" progress={stats.courseProgressPercent} label="Three-dimensional course progress path" /></Suspense>
                <div className="dashboard-progress-ring" style={{ "--progress": `${stats.courseProgressPercent}%` } as CSSProperties}>
                  <div><strong><AnimatedNumber value={stats.courseProgressPercent} suffix="%" /></strong><span>overall</span></div>
                </div>
              </div>
              <div className="current-day-progress">
                <div className="progress-track"><motion.span initial={{ width: 0 }} animate={{ width: `${stats.courseProgressPercent}%` }} /></div>
                <span>{stats.completedDays} of {LEARNING_DAYS} days complete</span>
              </div>
            </article>
            </ErrorBoundary>
            <ErrorBoundary componentName="dashboard exam-status card" scope="card" onRetry={() => void load()}>
              <ExamStatusCard
                session={session}
                status={stats.examStatus}
                score={stats.examScore}
                certificateId={stats.certificateId}
                onOpenExam={onOpenExam}
              />
            </ErrorBoundary>
          </section>

          <ErrorBoundary componentName="dashboard today-plan card" scope="card" onRetry={() => setTodayPlanRetry((attempt) => attempt + 1)}>
            <DashboardTodayPlan
              day={todayDetail}
              assessments={todayAssessments}
              loading={todayPlanLoading}
              error={todayPlanError}
              onRetry={() => setTodayPlanRetry((attempt) => attempt + 1)}
              hasCompletedCourse={stats.completedDays === LEARNING_DAYS}
            />
          </ErrorBoundary>

          <section className="dashboard-stat-grid" aria-label="Learning statistics">
            <ErrorBoundary componentName="dashboard streak card" scope="card" onRetry={() => void load()}><StatCard icon={<StreakFlame />} label="Current streak" value={`${stats.streakDays}`} numericValue={stats.streakDays} unit={stats.streakDays === 1 ? "day" : "days"} detail={`Longest: ${stats.longestStreakDays} days`} tone="violet" /></ErrorBoundary>
            <ErrorBoundary componentName="dashboard problems card" scope="card" onRetry={() => void load()}><StatCard icon="&gt;_" label="Problems solved" value={`${stats.problemsSolved}`} numericValue={stats.problemsSolved} unit="passed" detail="Unique challenges passed" tone="blue" /></ErrorBoundary>
            <ErrorBoundary componentName="dashboard quiz card" scope="card" onRetry={() => void load()}><StatCard icon="◎" label="Quiz average" value={stats.quizAveragePercent === null ? "—" : `${stats.quizAveragePercent}%`} numericValue={stats.quizAveragePercent ?? undefined} suffix="%" unit="" detail={stats.quizAttempts === 0 ? "No quiz attempts yet" : `${stats.quizAttempts} attempts`} tone="mint" /></ErrorBoundary>
            <ErrorBoundary componentName="dashboard learning-time card" scope="card" onRetry={() => void load()}><StatCard icon="◷" label="Learning time" value={formatLearningTime(stats.learningTimeSeconds)} unit="" detail="Visible app time across sessions" tone="blue" /></ErrorBoundary>
          </section>

          <ErrorBoundary
            componentName="dashboard progress overview"
            scope="card"
            onRetry={() => setDashboardProgressRetry((value) => value + 1)}
          >
            <DashboardProgressOverview
              key={dashboardProgressRetry}
              session={session}
              onOpenAnalytics={onOpenAnalytics}
            />
          </ErrorBoundary>

          <ErrorBoundary componentName="dashboard private notes card" scope="card">
            <Suspense fallback={<div className="glass-card dashboard-notes-loading" role="status">Loading your notes…</div>}>
              <StudentNotesWidget session={session} onOpenCalendar={onOpenCalendar} />
            </Suspense>
          </ErrorBoundary>

          <ErrorBoundary componentName="dashboard motivation cards" scope="card"><MotivationDashboard session={session} todayProgress={todayProgress} /></ErrorBoundary>

          <ErrorBoundary componentName="dashboard roadmap card" scope="card" onRetry={() => void load()}>
          <section className="dashboard-roadmap-preview">
            <div className="section-title-row">
              <div><span className="card-kicker">YOUR PATH</span><h2>One day at a time</h2></div>
              <button className="text-button roadmap-link" onClick={onOpenRoadmap}>Open full roadmap <span>→</span></button>
            </div>
            <div className="roadmap-strip">
              {days.slice(0, 7).map((day) => (
                <button
                  type="button"
                  className={`roadmap-step ${day.completionPercent === 100 ? "step-complete" : day.unlocked ? "step-current" : "step-locked"}`}
                  key={day.dayNumber}
                  onClick={() => day.unlocked && onOpenDay(day.dayNumber)}
                  disabled={!day.unlocked}
                  aria-label={`Day ${day.dayNumber} ${day.unlocked ? "unlocked" : "locked"}`}
                >
                  <span className="roadmap-step-icon">{day.completionPercent === 100 ? "✓" : day.unlocked ? String(day.dayNumber).padStart(2, "0") : <LockIcon />}</span>
                  <span>DAY {day.dayNumber}</span>
                </button>
              ))}
              <button type="button" className="roadmap-step roadmap-step-more" onClick={onOpenRoadmap}>
                <span className="roadmap-step-icon">···</span><span>ALL DAYS</span>
              </button>
            </div>
          </section>
          </ErrorBoundary>
        </>
      ) : (
        <div className="glass-card empty-course">
          <h3>Your dashboard couldn’t load</h3>
          <p>Retry to reload your progress and learning stats.</p>
          <button className="secondary-button" onClick={() => void load()}>Retry dashboard</button>
        </div>
      )}
    </motion.div>
  );
}

export function DashboardTodayPlan({
  day,
  assessments,
  loading,
  error,
  onRetry,
  hasCompletedCourse,
}: {
  day: CourseDayDetail | null;
  assessments: unknown;
  loading: boolean;
  error: string;
  onRetry: () => void;
  hasCompletedCourse: boolean;
}) {
  if (loading) {
    return (
      <section className="glass-card dashboard-today-plan" aria-label="Today's plan">
        <div className="section-title-row"><div><span className="card-kicker">TODAY’S PLAN</span><h2>Loading your activities…</h2></div></div>
        <div className="dashboard-plan-skeleton skeleton-block" role="status" aria-label="Loading today’s schedule and checklist" />
      </section>
    );
  }

  if (error) {
    return (
      <section className="glass-card dashboard-today-plan" aria-label="Today's plan">
        <div className="section-title-row"><div><span className="card-kicker">TODAY’S PLAN</span><h2>We couldn’t load your plan</h2></div></div>
        <RetryNotice message={error} onRetry={onRetry} />
      </section>
    );
  }

  if (!day) {
    return (
      <section className="glass-card dashboard-today-plan dashboard-plan-empty" aria-label="Today's plan">
        <span className="card-kicker">TODAY’S PLAN</span>
        <h2>{hasCompletedCourse ? "Your learning plan is complete" : "No active learning day"}</h2>
        <p>{hasCompletedCourse ? "All learning days are complete. Your saved progress is ready for the final exam." : "Your next unlocked learning day and its checklist will appear here."}</p>
      </section>
    );
  }

  const planItems = getTodayPlanItems(day);
  const checklistItems = getDayChecklistItems(day, assessments);
  const completed = checklistItems.filter((item) => item.done).length;
  const progressPercent = checklistItems.length ? Math.round(completed / checklistItems.length * 100) : 0;

  return (
    <section className="glass-card dashboard-today-plan" aria-label="Today's plan">
      <div className="section-title-row dashboard-plan-heading">
        <div><span className="card-kicker">TODAY’S PLAN · DAY {day.dayNumber}</span><h2>Finish today’s plan</h2><p>{day.goal}</p></div>
        <div className="dashboard-plan-progress" role="progressbar" aria-label="Server-confirmed activity progress" aria-valuenow={progressPercent} aria-valuemin={0} aria-valuemax={100}>
          <strong>{completed}/{checklistItems.length}</strong><span>activities</span>
        </div>
      </div>
      <div className="dashboard-plan-columns">
        <div className="dashboard-plan-schedule">
          <h3>Estimated schedule <span>About 2 hours · {day.plan.estimatedMinutes} min</span></h3>
          <ol>
            {planItems.map((item) => (
              <li key={item.label}><span>{item.label}</span><strong>{item.skipped ? "Skipped" : `${item.minutes} min`}</strong></li>
            ))}
          </ol>
        </div>
        <div className="dashboard-plan-checklist">
          <h3>Server-confirmed checklist <span>{completed} of {checklistItems.length} complete</span></h3>
          <ul>
            {checklistItems.map((item) => (
              <li key={item.id} className={item.done ? "checklist-done" : ""}>
                <span className="checklist-indicator" aria-hidden="true">{item.done ? "✓" : "○"}</span>
                <span>{item.title}</span>
                <b>{item.done ? "Done" : "To do"}</b>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p className="dashboard-plan-note">Time is an estimate only. Completion and day unlocks depend on finished activities, not time spent.</p>
    </section>
  );
}

function StreakFlame() {
  const reduceMotion = useReducedMotion();
  return (
    <motion.svg
      className="streak-flame-icon"
      viewBox="0 0 24 24"
      aria-hidden="true"
      initial={false}
      animate={reduceMotion ? { scale: 1 } : { scale: [1, 1.08, 1] }}
      transition={{ duration: 0.36, repeat: reduceMotion ? 0 : Infinity, ease: "easeInOut" }}
    >
      <path d="M12.2 2.5c.8 3.2-.5 4.7-2.1 6.4-1.4 1.5-2.9 3.1-2.9 5.7a4.8 4.8 0 0 0 9.6 0c0-1.4-.5-2.8-1.5-4.1-.1 2-1 2.6-1.8 2.6-.9 0-1.4-.7-1.4-1.6 0-2.5 2.1-4.3 1.3-7.5 2.7 2.1 5.1 5.8 5.1 10.1a7.3 7.3 0 1 1-14.6 0c0-5.3 3.2-8.6 8.3-11.6Z" fill="currentColor" />
    </motion.svg>
  );
}

function StatCard({
  icon,
  label,
  value,
  numericValue,
  suffix,
  unit,
  detail,
  tone,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  numericValue?: number;
  suffix?: string;
  unit: string;
  detail: string;
  tone: "violet" | "blue" | "mint";
}) {
  return (
    <article className="glass-card stat-card">
      <div className={`stat-icon stat-${tone}`} aria-hidden="true">{icon}</div>
      <span className="stat-label">{label}</span>
      <div className="stat-value">{numericValue === undefined ? value : <AnimatedNumber value={numericValue} suffix={suffix} />}<span>{unit}</span></div>
      <span className="stat-detail">{detail}</span>
    </article>
  );
}

interface GamificationPayload {
  totalXp: number;
  level: { name: string; currentLevelXp: number; nextLevelXp: number; progressPercent: number; xpToNextLevel: number };
  streak: { current: number; longest: number; freezeAvailable: boolean };
  dailyGoal: { codingProblemsSolved: number; activeSeconds: number; targetSeconds: number; completed: boolean };
  calendar: Array<{ date: string; completed: boolean; codingProblemsSolved: number; activeSeconds: number }>;
  badges: Array<{ code: string; title: string; description: string; unlockedAt: string | null }>;
  leaderboardOptOut: boolean;
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeGamificationPayload(value: unknown): GamificationPayload | null {
  if (!isObjectRecord(value) || !isObjectRecord(value.level) || !isObjectRecord(value.streak) || !isObjectRecord(value.dailyGoal)) {
    console.error("Gamification API response was incomplete.");
    return null;
  }
  const { level, streak, dailyGoal } = value;
  if (typeof value.totalXp !== "number"
    || typeof level.name !== "string"
    || typeof level.currentLevelXp !== "number"
    || typeof level.nextLevelXp !== "number"
    || typeof level.progressPercent !== "number"
    || typeof level.xpToNextLevel !== "number"
    || typeof streak.current !== "number"
    || typeof streak.longest !== "number"
    || typeof streak.freezeAvailable !== "boolean"
    || typeof dailyGoal.codingProblemsSolved !== "number"
    || typeof dailyGoal.activeSeconds !== "number"
    || typeof dailyGoal.targetSeconds !== "number"
    || typeof dailyGoal.completed !== "boolean"
    || typeof value.leaderboardOptOut !== "boolean") {
    console.error("Gamification API response contained invalid summary data.");
    return null;
  }
  const calendarRows = normalizeArrayField<unknown>(value, "calendar");
  const badgeRows = normalizeArrayField<unknown>(value, "badges");
  const calendar = calendarRows.filter((entry): entry is GamificationPayload["calendar"][number] => (
    isObjectRecord(entry) && typeof entry.date === "string"
      && typeof entry.completed === "boolean"
      && typeof entry.codingProblemsSolved === "number"
      && typeof entry.activeSeconds === "number"
  ));
  const badges = badgeRows.filter((entry): entry is GamificationPayload["badges"][number] => (
    isObjectRecord(entry) && typeof entry.code === "string" && typeof entry.title === "string"
      && typeof entry.description === "string"
      && (entry.unlockedAt === null || typeof entry.unlockedAt === "string")
  ));
  if (calendar.length !== calendarRows.length || badges.length !== badgeRows.length) {
    console.error("Gamification API response contained invalid calendar or badge rows; invalid rows were omitted.");
  }
  return {
    totalXp: value.totalXp,
    level: {
      name: level.name,
      currentLevelXp: level.currentLevelXp,
      nextLevelXp: level.nextLevelXp,
      progressPercent: level.progressPercent,
      xpToNextLevel: level.xpToNextLevel,
    },
    streak: {
      current: streak.current,
      longest: streak.longest,
      freezeAvailable: streak.freezeAvailable,
    },
    dailyGoal: {
      codingProblemsSolved: dailyGoal.codingProblemsSolved,
      activeSeconds: dailyGoal.activeSeconds,
      targetSeconds: dailyGoal.targetSeconds,
      completed: dailyGoal.completed,
    },
    calendar,
    badges,
    leaderboardOptOut: value.leaderboardOptOut,
  };
}

interface RevisionCard {
  questionId: string;
  dayNumber: number | null;
  prompt: string;
  options: string[];
  answer: string;
  explanation: string;
  dueAt: string;
  intervalDays: number;
  repetitions: number;
}

interface LeaderboardEntry {
  rank: number;
  username: string;
  level: string;
  weekly_xp: number;
}

function normalizeLeaderboardEntries(value: unknown): LeaderboardEntry[] {
  return normalizeArrayField<unknown>(value, "entries").filter((entry): entry is LeaderboardEntry => (
    isObjectRecord(entry)
    && typeof entry.rank === "number"
    && typeof entry.username === "string"
    && typeof entry.level === "string"
    && typeof entry.weekly_xp === "number"
  ));
}

function normalizeRevisionCards(value: unknown): RevisionCard[] {
  return normalizeArrayField<unknown>(value, "cards")
    .filter((entry): entry is RevisionCard => (
      isObjectRecord(entry)
      && typeof entry.questionId === "string"
      && (entry.dayNumber === null || typeof entry.dayNumber === "number")
      && typeof entry.prompt === "string"
      && Array.isArray(entry.options)
      && entry.options.every((option) => typeof option === "string")
      && typeof entry.answer === "string"
      && typeof entry.explanation === "string"
      && typeof entry.dueAt === "string"
      && typeof entry.intervalDays === "number"
      && typeof entry.repetitions === "number"
    ));
}

function GamificationNav({ session }: { session: Session }) {
  const [reward, setReward] = useState<GamificationPayload | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const load = () => {
      void api<unknown>(session, "/gamification")
        .then((result) => {
          if (active) {
            const normalized = normalizeGamificationPayload(result);
            if (!normalized) throw new Error("The rewards response was incomplete. Please retry.");
            setReward(normalized);
            setError("");
          }
        })
        .catch((loadError: unknown) => {
          if (!active) return;
          setError(loadError instanceof Error ? loadError.message : "XP could not be loaded.");
        });
    };
    load();
    window.addEventListener(rewardsUpdatedEvent, load);
    const timer = window.setInterval(load, 60_000);
    return () => {
      active = false;
      window.removeEventListener(rewardsUpdatedEvent, load);
      window.clearInterval(timer);
    };
  }, [session]);

  if (!reward) {
    return <span className="xp-nav-loading" role="status">{error ? "XP unavailable" : "Loading XP…"}</span>;
  }
  return (
    <div className="xp-nav" aria-label={`${reward.level.name}, ${reward.totalXp} XP`}>
      <div className="xp-nav-copy"><strong>{reward.level.name}</strong><span>{reward.totalXp} XP</span></div>
      <div className="xp-nav-track" role="progressbar" aria-label="Progress to next level" aria-valuenow={reward.level.progressPercent} aria-valuemin={0} aria-valuemax={100}>
        <motion.span initial={{ width: 0 }} animate={{ width: `${reward.level.progressPercent}%` }} />
      </div>
      {error && <span className="xp-nav-error" title={error} aria-label={error}>!</span>}
    </div>
  );
}

function MotivationDashboard({
  session,
  todayProgress,
}: {
  session: Session;
  todayProgress: { completed: number; total: number; complete: boolean } | null;
}) {
  const [reward, setReward] = useState<GamificationPayload | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [cards, setCards] = useState<RevisionCard[]>([]);
  const [activeCard, setActiveCard] = useState<string | null>(null);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [rewardResponse, leaderboardResponse, revisionResponse] = await Promise.all([
        api<unknown>(session, "/gamification"),
        api<unknown>(session, "/leaderboard"),
        api<unknown>(session, "/revision"),
      ]);
      const nextReward = normalizeGamificationPayload(rewardResponse);
      if (!nextReward) throw new Error("The rewards response was incomplete. Please retry.");
      setReward(nextReward);
      setLeaderboard(normalizeLeaderboardEntries(leaderboardResponse));
      setCards(normalizeRevisionCards(revisionResponse));
      setError("");
      try {
        const key = `python-mastery-badges:${session.user.id}`;
        const previous = window.localStorage.getItem(key);
        const current = nextReward.badges.filter((badge) => badge.unlockedAt).map((badge) => badge.code);
        if (previous !== null) {
          const seen = new Set(JSON.parse(previous) as string[]);
          const unlocked = nextReward.badges.find((badge) => badge.unlockedAt && !seen.has(badge.code));
          if (unlocked) setToast(`Badge unlocked: ${unlocked.title}`);
        }
        window.localStorage.setItem(key, JSON.stringify(current));
      } catch {
        setToast("");
      }
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load rewards and revision activity.");
    }
  }, [session]);

  useEffect(() => {
    void load();
    const refresh = () => { void load(); };
    window.addEventListener(rewardsUpdatedEvent, refresh);
    return () => window.removeEventListener(rewardsUpdatedEvent, refresh);
  }, [load]);

  const useFreeze = async () => {
    setBusy(true);
    setError("");
    try {
      await api(session, "/streak/freeze", { method: "POST", body: JSON.stringify({}) });
      setToast("Streak freeze used. Your streak is protected for today.");
      await load();
    } catch (freezeError) {
      setError(freezeError instanceof Error ? freezeError.message : "Could not use the streak freeze.");
    } finally {
      setBusy(false);
    }
  };

  const updateLeaderboardSetting = async (optOut: boolean) => {
    setBusy(true);
    setError("");
    try {
      await api(session, "/settings/leaderboard", {
        method: "POST",
        body: JSON.stringify({ optOut }),
      });
      await load();
    } catch (settingError) {
      setError(settingError instanceof Error ? settingError.message : "Could not save your leaderboard setting.");
    } finally {
      setBusy(false);
    }
  };

  const review = async (card: RevisionCard, result: "again" | "got_it") => {
    setBusy(true);
    setError("");
    try {
      await api(session, `/revision/${card.questionId}/review`, {
        method: "POST",
        body: JSON.stringify({ result }),
      });
      setCards((current) => current.filter((item) => item.questionId !== card.questionId));
      setActiveCard(null);
    } catch (reviewError) {
      setError(reviewError instanceof Error ? reviewError.message : "Could not schedule this revision card.");
    } finally {
      setBusy(false);
    }
  };

  if (!reward) {
    return error
      ? <RetryNotice message={error} onRetry={() => void load()} />
      : <div className="motivation-loading glass-card" role="status"><span className="skeleton-block" />Loading your achievements…</div>;
  }

  const goalPercent = todayProgress?.total
    ? Math.round(todayProgress.completed / todayProgress.total * 100)
    : 0;
  const calendarByDate = new Map(reward.calendar.map((day) => [day.date, day]));
  const today = new Date();
  const calendarDays = Array.from({ length: 35 }, (_, index) => {
    const date = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - 34 + index));
    const dateString = date.toISOString().slice(0, 10);
    return { date: dateString, activity: calendarByDate.get(dateString) };
  });
  const weakTopics = [...new Set(cards.map((card) => card.dayNumber).filter((day): day is number => day !== null))]
    .slice(0, 3);
  const shownCard = cards.find((card) => card.questionId === activeCard);

  return (
    <section className="motivation-section" aria-label="Your learning rewards">
      {toast && (
        <motion.div className="badge-toast" role="status" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} onAnimationComplete={() => window.setTimeout(() => setToast(""), 3800)}>
          <Suspense fallback={null}><SceneSlot variant="celebration" label="Badge achievement emblem" /></Suspense>
          <CircleCheck size={16} aria-hidden="true" />{toast}
        </motion.div>
      )}
      {error && <RetryNotice message={error} onRetry={() => void load()} />}
      <div className="motivation-grid">
        <ErrorBoundary componentName="dashboard XP card" scope="card" onRetry={() => void load()}>
        <article className="glass-card motivation-card xp-card">
          <div className="section-title-row"><div><span className="card-kicker">LEVEL PROGRESS</span><h2>{reward.level.name}</h2></div><strong className="motivation-xp"><AnimatedNumber value={reward.totalXp} /> XP</strong></div>
          <div className="progress-track xp-large-track" role="progressbar" aria-label="XP to next level" aria-valuenow={reward.level.progressPercent} aria-valuemin={0} aria-valuemax={100}>
            <motion.span initial={{ width: 0 }} animate={{ width: `${reward.level.progressPercent}%` }} transition={{ duration: 0.32 }} />
          </div>
          <p className="muted">{reward.level.xpToNextLevel ? `${reward.level.xpToNextLevel} XP to the next level` : "You’ve reached the highest level."}</p>
        </article>
        </ErrorBoundary>
        <ErrorBoundary componentName="dashboard daily-goal card" scope="card" onRetry={() => void load()}>
        <article className="glass-card motivation-card goal-card">
          <div className="daily-goal-ring" style={{ "--progress": `${goalPercent}%` } as CSSProperties}>
            <div><strong><AnimatedNumber value={goalPercent} suffix="%" /></strong><span>plan</span></div>
          </div>
          <div><span className="card-kicker">TODAY’S PLAN</span><h2>{todayProgress ? todayProgress.complete ? "Plan complete" : "Finish today’s plan" : "No active learning day"}</h2><p>{todayProgress ? `${todayProgress.completed} of ${todayProgress.total} activities confirmed by the server.` : "Your next unlocked day will appear here."}</p></div>
        </article>
        </ErrorBoundary>
        <ErrorBoundary componentName="dashboard streak-history card" scope="card" onRetry={() => void load()}>
        <article className="glass-card motivation-card streak-heatmap-card">
          <div className="section-title-row"><div><span className="card-kicker">CONSISTENCY</span><h2><AnimatedNumber value={reward.streak.current} />-day streak</h2></div>
            {reward.streak.freezeAvailable && <button className="secondary-button compact" onClick={() => void useFreeze()} disabled={busy}>Use weekly freeze</button>}
          </div>
          <div className="streak-heatmap" role="img" aria-label="Daily activity for the past 35 days">
            {calendarDays.map(({ date, activity }) => (
              <span key={date} title={`${date}: ${activity?.completed ? "daily activity milestone reached" : activity ? "activity recorded" : "no activity"}`} className={activity?.completed ? "heatmap-day heatmap-complete" : activity ? "heatmap-day heatmap-active" : "heatmap-day"} />
            ))}
          </div>
          <p className="muted">Longest streak: {reward.streak.longest} days · One server-validated freeze per week.</p>
        </article>
        </ErrorBoundary>
        <ErrorBoundary componentName="dashboard badge-shelf card" scope="card" onRetry={() => void load()}>
        <article className="glass-card motivation-card badge-shelf">
          <div className="section-title-row"><div><span className="card-kicker">ACHIEVEMENTS</span><h2>Badge shelf</h2></div><span className="small-muted">{reward.badges.filter((badge) => badge.unlockedAt).length}/{reward.badges.length} earned</span></div>
          <div className="badge-grid">
            {reward.badges.map((badge) => (
              <div key={badge.code} className={`badge-tile ${badge.unlockedAt ? "badge-unlocked" : "badge-locked"}`} title={badge.description}>
                <div className="badge-tile-top">
                  <span className="badge-icon-wrap"><BadgeIcon code={badge.code} locked={!badge.unlockedAt} /></span>
                  <span className="badge-status">{badge.unlockedAt ? "Earned" : "Locked"}</span>
                </div>
                <strong>{badge.title}</strong>
                <p className="badge-description">{badge.unlockedAt ? badge.description : `How to earn: ${badge.description}`}</p>
              </div>
            ))}
          </div>
        </article>
        </ErrorBoundary>
        <ErrorBoundary componentName="dashboard revision card" scope="card" onRetry={() => void load()}>
        <article className="glass-card motivation-card revision-card">
          <div className="section-title-row"><div><span className="card-kicker">SPACED PRACTICE</span><h2>Revision deck</h2></div><span className="small-muted">{cards.length} due</span></div>
          {cards.length === 0 ? <p className="motivation-empty">No cards due. Missed quiz questions appear here for review.</p> : shownCard ? (
            <div className="flashcard">
              <p>{shownCard.prompt}</p>
              {shownCard.options.map((option) => <span className="flashcard-option" key={option}>{option}</span>)}
              <button className="text-action" onClick={() => setActiveCard(null)}>Hide answer</button>
              <div className="notice success-notice"><strong>{shownCard.answer}</strong><p>{shownCard.explanation}</p></div>
              <div className="flashcard-actions">
                <button className="secondary-button compact" disabled={busy} onClick={() => void review(shownCard, "again")}>Review again · 1 day</button>
                <button className="primary-button compact" disabled={busy} onClick={() => void review(shownCard, "got_it")}>Got it</button>
              </div>
            </div>
          ) : (
            <div className="revision-preview">
              <p>{cards[0]!.prompt}</p>
              <button className="secondary-button compact" onClick={() => setActiveCard(cards[0]!.questionId)}>Show flashcard</button>
              {weakTopics.length > 0 && <p className="weak-topics">Weak topics to revisit: {weakTopics.map((day) => `Day ${day}`).join(", ")}</p>}
            </div>
          )}
        </article>
        </ErrorBoundary>
        <ErrorBoundary componentName="dashboard leaderboard card" scope="card" onRetry={() => void load()}>
        <article className="glass-card motivation-card leaderboard-card">
          <div className="section-title-row"><div><span className="card-kicker">THIS WEEK</span><h2>Leaderboard</h2></div></div>
          <label className="leaderboard-optout"><input type="checkbox" checked={reward.leaderboardOptOut} disabled={busy} onChange={(event) => void updateLeaderboardSetting(event.target.checked)} /> Keep me off the leaderboard</label>
          {reward.leaderboardOptOut ? <p className="motivation-empty">You’re opted out. Change this setting to appear publicly as an anonymous learner handle.</p> : leaderboard.length ? (
            <ol className="leaderboard-list">{leaderboard.slice(0, 5).map((entry) => <li key={`${entry.rank}-${entry.username}`}><span><b>#{entry.rank}</b> {entry.username}</span><span>{entry.level} · {entry.weekly_xp} XP</span></li>)}</ol>
          ) : <p className="motivation-empty">Earn XP this week to join the board.</p>}
          <p className="muted">Only anonymous learner handles and level are shown. No email or profile name is exposed.</p>
        </article>
        </ErrorBoundary>
      </div>
    </section>
  );
}

function ExamStatusCard({
  session,
  status,
  score,
  certificateId,
  onOpenExam,
}: {
  session: Session;
  status: DashboardStats["examStatus"];
  score: number | null;
  certificateId: string | null;
  onOpenExam: () => void;
}) {
  const [downloadError, setDownloadError] = useState("");
  const examAvailable = status === "available" || status === "in_progress";
  const title = status === "passed" ? "Exam passed" : status === "failed" ? "Exam submitted" : status === "in_progress" ? "Exam in progress" : status === "grading" ? "Exam being graded" : examAvailable ? "Final exam unlocked" : "Final exam";
  const detail = status === "passed"
    ? `Your score: ${score ?? 0}/100`
    : status === "failed"
      ? `Your score: ${score ?? 0}/100`
      : status === "grading"
        ? "Your submitted attempt is being graded."
        : status === "in_progress"
        ? "Continue your one allowed attempt."
        : status === "available"
          ? "Your one allowed attempt is ready."
          : `Complete all ${LEARNING_DAYS} days to reveal it.`;
  return (
    <article className={`glass-card exam-status-card ${status === "passed" ? "exam-status-passed" : ""}`}>
      <span className="card-kicker">CAPSTONE · 100 POINTS</span>
      <span className="exam-status-icon">{status === "passed" ? <CircleCheck aria-hidden="true" /> : examAvailable ? <CircleDot aria-hidden="true" /> : <BookOpen aria-hidden="true" />}</span>
      <h3>{title}</h3>
      <p>{detail}</p>
      {examAvailable
        ? <button className="secondary-button compact" onClick={onOpenExam}>{status === "in_progress" ? "Resume exam" : "View exam"} <span>→</span></button>
        : status === "locked" && <button className="secondary-button compact" onClick={onOpenExam}>View remaining progress <span>→</span></button>}
      {status === "passed" && certificateId && (
        <div className="certificate-actions">
          <button className="primary-button" onClick={() => {
            setDownloadError("");
            void downloadCertificatePdf(session, certificateId).catch((error: unknown) => {
              setDownloadError(error instanceof Error ? error.message : "Could not download your certificate.");
            });
          }}>Download certificate PDF</button>
          <a className="certificate-link" href={`/verify/${certificateId}`} target="_blank" rel="noreferrer">Verify publicly</a>
        </div>
      )}
      {downloadError && <p className="record-error" role="alert">{downloadError}</p>}
      {status === "locked" && <div className="exam-mini-track"><span /></div>}
    </article>
  );
}

async function downloadCertificatePdf(session: Session, certificateId: string) {
  const pdf = await apiBlob(session, `/certificates/${encodeURIComponent(certificateId)}/pdf`);
  const url = URL.createObjectURL(pdf);
  const link = document.createElement("a");
  link.href = url;
  link.download = `python-mastery-${certificateId}.pdf`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function formatLearningTime(seconds: number) {
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return hours ? `${hours}h ${remainingMinutes}m` : `${minutes}m`;
}

function LockIcon() {
  return (
    <svg className="lock-icon" viewBox="0 0 16 16" aria-hidden="true">
      <rect x="3" y="7" width="10" height="7" rx="1.5" />
      <path d="M5.25 7V4.75a2.75 2.75 0 0 1 5.5 0V7" />
      <path d="M8 9.5v2" />
    </svg>
  );
}

function RoadmapSkeleton() {
  return (
    <div className="roadmap-skeleton" role="status" aria-label="Loading roadmap">
      {Array.from({ length: 5 }, (_, index) => <div className="skeleton-block" key={index} />)}
    </div>
  );
}

function RoadmapWorkspace({
  session,
  onOpenDay,
  onOpenExam,
  onBack,
}: {
  session: Session;
  onOpenDay: (day: number) => void;
  onOpenExam: () => void;
  onBack: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const [days, setDays] = useState<RoadmapDay[]>([]);
  const [expandedWeeks, setExpandedWeeks] = useState<number[]>([]);
  const [examAvailable, setExamAvailable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [unlockedDayTitle, setUnlockedDayTitle] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api<unknown>(session, "/roadmap");
      const days = normalizeRoadmapDays(response);
      const examAvailable = typeof response === "object" && response !== null && !Array.isArray(response)
        && "examAvailable" in response && response.examAvailable === true;
      try {
        const key = `python-mastery-unlocked-days:${session.user.id}`;
        const previous = window.localStorage.getItem(key);
        const unlocked = days.filter((day) => day.unlocked).map((day) => day.dayNumber);
        if (previous !== null) {
          const priorNumbers = new Set(JSON.parse(previous) as number[]);
          const nextDay = days.find((day) => day.unlocked && !priorNumbers.has(day.dayNumber));
          if (nextDay) setUnlockedDayTitle(`Day ${nextDay.dayNumber}: ${nextDay.title}`);
        }
        window.localStorage.setItem(key, JSON.stringify(unlocked));
      } catch {
        setUnlockedDayTitle("");
      }
      setDays(days);
      const currentDay = findCurrentRoadmapDay(days);
      setExpandedWeeks([currentDay?.week ?? days[0]?.week ?? 1]);
      setExamAvailable(examAvailable);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load the roadmap.");
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => { void load(); }, [load]);

  const completedDays = days.filter((day) => day.completionPercent === 100).length;
  const currentDay = findCurrentRoadmapDay(days);
  const weeks = groupRoadmapWeeks(days);
  const toggleWeek = (week: number) => {
    setExpandedWeeks((current) => current.includes(week)
      ? current.filter((value) => value !== week)
      : [...current, week]);
  };
  return (
    <motion.div className="page-enter roadmap-page" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.25 }}>
      <button className="back-button" onClick={onBack}>← Dashboard</button>
      <header className="roadmap-header">
        <span className="eyebrow">THE {LEARNING_DAYS}-DAY PATH</span>
        <h1>Every day moves you <span>forward.</span></h1>
        <p>Complete each day’s real learning activities to unlock the next step.</p>
        {!loading && days.length > 0 && (
          <div className="roadmap-overall">
            <div className="progress-track"><motion.span initial={{ width: 0 }} animate={{ width: `${Math.round(completedDays / LEARNING_DAYS * 100)}%` }} /></div>
            <strong><AnimatedNumber value={completedDays} /><span> / {LEARNING_DAYS} days complete</span></strong>
          </div>
        )}
      </header>
      {unlockedDayTitle && (
        <motion.div className="day-completion-celebration roadmap-unlock-toast" role="status" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
          <CircleCheck aria-hidden="true" size={16} /><strong>Next day unlocked</strong><span>{unlockedDayTitle}</span>
        </motion.div>
      )}
      {error && <RetryNotice message={error} onRetry={() => void load()} />}
      {loading ? (
        <RoadmapSkeleton />
      ) : days.length === 0 ? (
        <div className="glass-card empty-course">
          <div className="empty-icon"><BookOpen aria-hidden="true" /></div><h3>Your roadmap is being prepared</h3>
          <p>Published learning days will appear here with their live progress and unlock status.</p>
        </div>
      ) : (
        <div className="roadmap-weeks">
          {weeks.map((week) => {
            const expanded = expandedWeeks.includes(week.week);
            const weekId = `roadmap-week-${week.week}`;
            const firstDay = week.days[0]?.dayNumber;
            const lastDay = week.days[week.days.length - 1]?.dayNumber;
            return (
              <section className={`roadmap-week ${week.week === currentDay?.week ? "roadmap-week-current" : ""}`} key={week.week}>
                <button
                  type="button"
                  className="roadmap-week-toggle glass-card"
                  aria-expanded={expanded}
                  aria-controls={weekId}
                  onClick={() => toggleWeek(week.week)}
                >
                  <span className="roadmap-week-copy">
                    <span className="card-kicker">WEEK {week.week}</span>
                    <strong>Days {firstDay}–{lastDay}</strong>
                    <span>{week.completedDays} of {week.days.length} days complete</span>
                  </span>
                  <span className="roadmap-week-ring" role="progressbar" aria-label={`Week ${week.week} progress`} aria-valuenow={week.progressPercent} aria-valuemin={0} aria-valuemax={100} style={{ "--progress": `${week.progressPercent}%` } as CSSProperties}>
                    <span>{week.progressPercent}%</span>
                  </span>
                  <span className="roadmap-week-expand" aria-hidden="true">{expanded ? "−" : "+"}</span>
                </button>
                <AnimatePresence initial={false}>
                  {expanded && (
                    <motion.div
                      id={weekId}
                      className="roadmap-week-days"
                      initial={reduceMotion ? false : { height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={reduceMotion ? undefined : { height: 0, opacity: 0 }}
                      transition={{ duration: reduceMotion ? 0 : 0.24 }}
                    >
                      {week.days.map((day) => {
                        const isCurrentDay = day.dayNumber === currentDay?.dayNumber;
                        return (
                          <motion.button
                            type="button"
                            key={day.dayNumber}
                            className={`roadmap-day glass-card ${day.unlocked ? "roadmap-day-open" : "roadmap-day-locked"} ${day.completionPercent === 100 ? "roadmap-day-done" : ""} ${isCurrentDay ? "roadmap-day-current" : ""}`}
                            onClick={() => day.unlocked && onOpenDay(day.dayNumber)}
                            disabled={!day.unlocked}
                            aria-current={isCurrentDay ? "step" : undefined}
                            aria-label={`Day ${day.dayNumber}: ${day.title}. ${day.unlocked ? "Unlocked" : "Locked"}.${day.isCheckpoint ? " Checkpoint day." : ""} Estimated ${day.estimatedMinutes} minutes.`}
                            initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
                            transition={{ duration: reduceMotion ? 0 : 0.22, delay: reduceMotion ? 0 : Math.min(day.dayNumber * 0.006, 0.1) }}
                          >
                            <span className="roadmap-day-marker">
                              {day.completionPercent === 100 ? "✓" : day.unlocked ? String(day.dayNumber).padStart(2, "0") : <LockIcon />}
                            </span>
                            <span className="roadmap-day-content">
                              <span className="roadmap-day-topline">
                                <span>DAY {String(day.dayNumber).padStart(2, "0")}</span>
                                {day.isCheckpoint && <span className="roadmap-checkpoint-chip">CHECKPOINT</span>}
                                <b>{day.completionPercent === 100 ? "COMPLETE" : day.unlocked ? "UNLOCKED" : "LOCKED"}</b>
                                <span className="roadmap-time-chip">~{Math.round(day.estimatedMinutes / 60)}h</span>
                              </span>
                              <strong>{day.title}</strong>
                              <span className="roadmap-day-summary">{day.summary.split("\n\nLearning objectives:")[0]}</span>
                              <span className="mini-progress"><motion.span initial={{ width: 0 }} animate={{ width: `${day.completionPercent}%` }} transition={{ duration: 0.32 }} /></span>
                            </span>
                            <span className="roadmap-day-percent"><AnimatedNumber value={day.completionPercent} suffix="%" /></span>
                          </motion.button>
                        );
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </section>
            );
          })}
          {examAvailable && (
            <motion.button type="button" className="roadmap-day roadmap-final glass-card" onClick={onOpenExam} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24 }}>
              <span className="roadmap-day-marker"><Milestone aria-hidden="true" /></span>
              <span className="roadmap-day-content">
                <span className="roadmap-day-topline"><span>DAY {EXAM_DAY} · CAPSTONE</span><b>UNLOCKED</b></span>
                <strong>Final examination</strong>
                <span className="roadmap-day-summary">Your randomized 100-point exam. 90 minutes · 40 points to pass.</span>
              </span>
              <span className="roadmap-day-percent">↗</span>
            </motion.button>
          )}
        </div>
      )}
    </motion.div>
  );
}

function LearningSection({
  id,
  number,
  label,
  title,
  minutes,
  previousTopic,
  nextTopic,
  children,
}: {
  id?: string;
  number: string;
  label: string;
  title: string;
  minutes?: number;
  previousTopic?: { label: string; onClick: () => void } | null;
  nextTopic?: { label: string; onClick: () => void } | null;
  children: React.ReactNode;
}) {
  return (
    <section className="learning-section glass-card" id={id} tabIndex={id ? -1 : undefined}>
      {(previousTopic || nextTopic) && <TopicPager previous={previousTopic ?? null} next={nextTopic ?? null} />}
      <div className="learning-section-heading">
        <span className="learning-section-number">{number}</span>
        <div><span className="card-kicker">{label}</span><h2>{title}</h2></div>
        {minutes !== undefined && <span className="activity-time">{minutes} min</span>}
      </div>
      {children}
      {(previousTopic || nextTopic) && <TopicPager previous={previousTopic ?? null} next={nextTopic ?? null} />}
    </section>
  );
}

function runLessonTests(code: string, testCases: PythonTestCase[]): Promise<PythonTestResult[]> {
  return runPythonTestsInWorker(code, testCases);
}

interface PythonSnippetResult {
  output: string;
  error?: string;
}

function runLessonSnippet(code: string, input: string): Promise<PythonSnippetResult> {
  return runPythonSnippet(code, input);
}

function MiniPythonEditor({
  initialCode,
  initialInput = "",
  disabled = false,
  onResult,
}: {
  initialCode: string;
  initialInput?: string;
  disabled?: boolean;
  onResult?: (result: PythonSnippetResult) => void;
}) {
  const [code, setCode] = useState(initialCode);
  const [input, setInput] = useState(initialInput);
  const [result, setResult] = useState<PythonSnippetResult | null>(null);
  const [running, setRunning] = useState(false);

  const run = async () => {
    setRunning(true);
    try {
      const nextResult = await runLessonSnippet(code, input);
      setResult(nextResult);
      onResult?.(nextResult);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="mini-python-editor">
      <label>
        Try it now
        <textarea
          className="mini-code-input"
          rows={Math.min(10, Math.max(4, code.split("\n").length + 1))}
          value={code}
          onChange={(event) => setCode(event.target.value)}
          spellCheck={false}
          aria-label="Editable Python example"
        />
      </label>
      <label>
        Input <span>(optional)</span>
        <textarea
          className="mini-input"
          rows={2}
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Leave empty if the code does not call input()."
          aria-label="Python example input"
        />
      </label>
      <div className="concept-actions">
        <button className="primary-button compact" onClick={() => void run()} disabled={running || disabled}>
          {running ? "Running…" : "Run"}
        </button>
        <button className="secondary-button compact" onClick={() => {
          setCode(initialCode);
          setInput(initialInput);
          setResult(null);
        }}>Reset</button>
      </div>
      {result && (
        <div className={result.error ? "mini-run-output mini-run-error" : "mini-run-output"} role={result.error ? "alert" : "status"}>
          <strong>{result.error ? "Python error" : "Output"}</strong>
          <pre><code>{result.error ?? (result.output || "(no output)")}</code></pre>
        </div>
      )}
    </div>
  );
}

function ShortAnswerCard({ prompt, answer, index }: { prompt: string; answer: string; index: number }) {
  const [response, setResponse] = useState("");
  const [checked, setChecked] = useState(false);
  const [revealed, setRevealed] = useState(false);
  return (
    <article className="short-answer-card">
      <h3>{index + 1}. {prompt}</h3>
      <label>
        Your explanation
        <textarea
          value={response}
          onChange={(event) => { setResponse(event.target.value); setChecked(false); }}
          rows={3}
          aria-label={`Your answer to question ${index + 1}`}
          placeholder="Write a short answer in your own words."
        />
      </label>
      <div className="concept-actions">
        <button className="secondary-button compact" disabled={!response.trim()} onClick={() => setChecked(true)}>Check</button>
        <button className="text-action" onClick={() => setRevealed((value) => !value)}>
          {revealed ? "Hide model answer" : "Reveal model answer"}
        </button>
      </div>
      {checked && <p className="self-check-note" role="status">Compare your explanation with the model answer; this reflection does not affect course progress.</p>}
      {revealed && <div className="model-answer"><strong>Model answer</strong><p>{answer}</p></div>}
    </article>
  );
}

function PredictOutputCard({ code, input, expectedOutput }: { code: string; input: string; expectedOutput: string }) {
  const [prediction, setPrediction] = useState("");
  const [runResult, setRunResult] = useState<PythonSnippetResult | null>(null);
  const [ran, setRan] = useState(false);

  return (
    <article className="predict-output-card">
      <h3>Predict the output</h3>
      <p>Read the code, write what you expect to see, then run it to check your prediction.</p>
      <PythonCodeBlock code={code} label="Example" kind="example" />
      <label>
        Your predicted output
        <textarea
          value={prediction}
          onChange={(event) => { setPrediction(event.target.value); setRan(false); setRunResult(null); }}
          rows={2}
          aria-label="Predicted Python output"
          placeholder="Type the exact output, including line breaks."
        />
      </label>
      <MiniPythonEditor
        initialCode={code}
        initialInput={input}
        disabled={!prediction.trim()}
        onResult={(result) => { setRunResult(result); setRan(true); }}
      />
      {ran && runResult && !runResult.error && (
        <p className={normalizeExampleOutput(runResult.output) === normalizeExampleOutput(prediction) ? "prediction-feedback prediction-match" : "prediction-feedback prediction-mismatch"} role="status">
          {normalizeExampleOutput(runResult.output) === normalizeExampleOutput(prediction) ? "Correct: your prediction matches." : "Not quite: compare your prediction with the actual output below."}
          <span>Expected output: <code>{expectedOutput || "(no output)"}</code></span>
        </p>
      )}
    </article>
  );
}

function LessonVisual({ type }: { type: "variable" | "loop" }) {
  const [active, setActive] = useState(0);
  const reduceMotion = useReducedMotion();
  useEffect(() => {
    if (type !== "loop" || reduceMotion) return;
    const timer = window.setInterval(() => setActive((value) => (value + 1) % 4), 320);
    return () => window.clearInterval(timer);
  }, [reduceMotion, type]);

  if (type === "variable") {
    return (
      <motion.div className="lesson-visual variable-visual" role="img" aria-label="A variable is a labelled box that holds a value" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}>
        <span className="visual-caption">name</span><strong>learner_name</strong>
        <span className="visual-arrow" aria-hidden="true">↓</span>
        <span className="visual-caption">stored value</span><strong className="variable-value">"Mina"</strong>
      </motion.div>
    );
  }
  return (
    <div className="lesson-visual loop-visual" role="img" aria-label={`A loop visits each item; currently on item ${active + 1} of 4`}>
      <span className="visual-caption">for item in [1, 2, 3, 4]</span>
      <div className="loop-items">{[1, 2, 3, 4].map((item, index) => (
        <motion.span key={item} animate={{ scale: active === index ? 1.12 : 1, opacity: active === index ? 1 : 0.55 }} className={active === index ? "loop-item loop-item-active" : "loop-item"}>{item}</motion.span>
      ))}</div>
      <span className="visual-caption" aria-live="polite">Iteration {active + 1}: use the current item</span>
    </div>
  );
}

function renderTutorText(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, index) => (
    part.startsWith("**") && part.endsWith("**")
      ? <strong key={index}>{part.slice(2, -2)}</strong>
      : part
  ));
}

function splitIntoShortParagraphs(text: string) {
  const sentences = text.split(/(?<=[.!?])\s+(?=[A-Z0-9])/g).map((sentence) => sentence.trim()).filter(Boolean);
  const paragraphs: string[] = [];
  for (let index = 0; index < sentences.length; index += 3) {
    paragraphs.push(sentences.slice(index, index + 3).join(" "));
  }
  return paragraphs;
}

function TheoryBody({
  section,
}: {
  section: CourseDayDetail["sections"][number];
}) {
  const content = splitIntoShortParagraphs(section.body);
  return (
    <div className="theory-body">
      {section.inShort && <p className="in-short"><strong>In short:</strong> {renderTutorText(section.inShort)}</p>}
      {content.map((paragraph, index) => <p className="lesson-copy" key={index}>{renderTutorText(paragraph)}</p>)}
      {section.analogy && <p className="lesson-analogy"><strong>Think of it this way:</strong> {section.analogy}</p>}
      {section.syntax && (
        <div className="lesson-syntax">
          <PythonCodeBlock code={section.syntax} label="Syntax" />
          {section.syntaxNotes.map((note, index) => (
            <p className="lesson-copy" key={index}>
              <code>{note.part}</code> — {note.note ?? note.explanation}
            </p>
          ))}
        </div>
      )}
      {section.commonMistakes.length > 0 && (
        <details className="common-mistakes-accordion">
          <summary>Common mistakes to watch for</summary>
          <div className="common-mistakes-list">
            {section.commonMistakes.map((mistake, index) => (
              <div className="common-mistake-item" key={index}>
                <div><span>Instead of</span><PythonCodeBlock code={mistake.wrong} label="Common mistake" /></div>
                <div><span>Use this</span><PythonCodeBlock code={mistake.correct} label="Better approach" /></div>
                <p>{mistake.explanation}</p>
              </div>
            ))}
          </div>
        </details>
      )}
      {section.whyItMatters && <p className="why-it-matters"><strong>Why it matters:</strong> {section.whyItMatters}</p>}
    </div>
  );
}

function normalizeExampleOutput(output: string | null | undefined) {
  return (output ?? "").replace(/\r\n/g, "\n").replace(/\n$/, "");
}

function CourseExampleCard({
  session,
  example,
  onRefresh,
  onTryExample,
  nextUp,
}: {
  session: Session;
  example: CourseExample;
  onRefresh: () => Promise<void>;
  onTryExample: (example: TryItExample, conceptSlug?: string) => void;
  nextUp: string | null;
}) {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const hasRunnableData = typeof example.code === "string" && typeof example.expectedOutput === "string";

  const markCompleted = async () => {
    setBusy(true);
    setError("");
    try {
      await api(session, "/progress/example", {
        method: "POST",
        body: JSON.stringify({ exampleId: example.id }),
      });
      setMessage("Example reviewed and saved.");
      await onRefresh();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save this example.");
    } finally {
      setBusy(false);
    }
  };

  const handleResult = (result: PythonSnippetResult) => {
    if (result.error) {
      setMessage("");
      return;
    }
    if (!hasRunnableData) {
      setMessage("This example is missing its code or documented output and cannot be marked complete yet.");
      return;
    }
    if (normalizeExampleOutput(result.output) !== normalizeExampleOutput(example.expectedOutput)) {
      setMessage("The output differs from the documented result. Check the code or input and try again.");
      return;
    }
    void markCompleted();
  };

  return (
    <article className="course-example-card" id={`example-${example.id}`} tabIndex={-1}>
      <div className="section-title-row">
        <div><span className="card-kicker">EXAMPLE</span><h3>{example.title}</h3></div>
        <span className="activity-time">{example.estimatedMinutes} min</span>
      </div>
      {typeof example.code === "string" && (
        <button
          className="secondary-button compact"
          type="button"
          onClick={() => onTryExample({
            title: example.title,
            code: example.code ?? "",
            input: example.stdin ?? "",
            expectedOutput: example.expectedOutput ?? "",
            runnable: example.runnable,
            runLocalNote: example.runLocalNote,
          })}
        >Try it yourself</button>
      )}
      {typeof example.code === "string" && <PythonCodeBlock code={example.code} label="Example" kind="example" />}
      {typeof example.expectedOutput === "string" && <PythonCodeBlock code={example.expectedOutput} label="Output" kind="output" />}
      {example.runnable && hasRunnableData ? (
        <MiniPythonEditor
          initialCode={example.code}
          initialInput={typeof example.stdin === "string" ? example.stdin : ""}
          onResult={handleResult}
        />
      ) : example.runnable ? (
        <RetryNotice message="This example is missing its code or documented output." onRetry={onRefresh} />
      ) : (
        <>
          <div className="run-locally-note">
            <strong>Run locally</strong>
            <p>{example.runLocalNote || "Follow the local setup instructions for this topic before running it."}</p>
          </div>
          <button className={example.completed ? "complete-button" : "secondary-button compact"} onClick={() => void markCompleted()} disabled={busy || example.completed}>
            {example.completed ? "✓ Reviewed" : busy ? "Saving…" : "Mark as reviewed"}
          </button>
        </>
      )}
      {error && <RetryNotice message={error} onRetry={() => void markCompleted()} />}
      {message && <p className="copy-feedback" role="status">{message}</p>}
      {example.completed && <p className="next-up-note">Saved by the server. {nextUp ? `Next up: ${nextUp}` : "All required activities are complete."}</p>}
    </article>
  );
}

function CourseAssignmentCard({
  session,
  assignment,
  onRefresh,
  nextUp,
}: {
  session: Session;
  assignment: CourseAssignment;
  onRefresh: () => Promise<void>;
  nextUp: string | null;
}) {
  const [response, setResponse] = useState(assignment.response ?? "");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api(session, "/progress/assignment", {
        method: "POST",
        body: JSON.stringify({ assignmentId: assignment.id, response }),
      });
      setMessage("Assignment saved. Your course progress has been refreshed.");
      await onRefresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not save your assignment.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="course-assignment">
      <div className="section-title-row">
        <div><span className="card-kicker">MINI ASSIGNMENT · {assignment.estimatedMinutes} MIN</span><h3>{assignment.title}</h3></div>
        {assignment.submitted && <span className="passed-pill">✓ Saved</span>}
      </div>
      <p className="learning-section-copy">{assignment.prompt}</p>
      <ul className="assignment-checklist">{assignment.checklist.map((item) => <li key={item}>{item}</li>)}</ul>
      <label>
        Your work or notes
        <textarea
          value={response}
          onChange={(event) => setResponse(event.target.value)}
          rows={4}
          maxLength={20_000}
          aria-label="Your mini assignment response"
          placeholder="Write what you built or paste a short explanation."
        />
      </label>
      {error && <RetryNotice message={error} onRetry={() => void submit()} />}
      {message && <p className="next-up-note" role="status">{message} {nextUp ? `Next up: ${nextUp}` : "All required activities are complete."}</p>}
      <button className="primary-button compact" onClick={() => void submit()} disabled={busy || !response.trim()}>
        {busy ? "Saving…" : assignment.submitted ? "Update assignment" : "Submit assignment"}
      </button>
      <article className="cheat-sheet-card">
        <div className="section-title-row">
          <div><span className="card-kicker">QUICK REFERENCE</span><h4>Today’s cheat sheet</h4></div>
        </div>
        <PythonCodeBlock code={assignment.cheatSheet} label="Cheat sheet" kind="cheat-sheet" />
      </article>
    </div>
  );
}

interface DayPlanItem {
  label: string;
  minutes: number;
  skipped?: boolean;
}

function getTodayPlanItems(day: CourseDayDetail): DayPlanItem[] {
  return [
    { label: "Warm-up recap", minutes: day.plan.warmupMinutes, skipped: day.dayNumber === 1 },
    { label: day.isCheckpoint ? "Review focus" : "Theory", minutes: day.plan.theoryMinutes },
    { label: "Examples", minutes: day.plan.examplesMinutes },
    { label: "Coding challenges", minutes: day.plan.codingMinutes },
    { label: "Quiz", minutes: day.plan.quizMinutes },
    { label: day.isCheckpoint ? "Mixed timed test" : "Day test", minutes: day.plan.dayTestMinutes },
    { label: "Mini assignment", minutes: day.plan.assignmentMinutes },
  ];
}

function TodayPlanTimeline({ day }: { day: CourseDayDetail }) {
  const planItems = getTodayPlanItems(day);
  return (
    <section className="today-plan glass-card" aria-label="Today's estimated time plan">
      <div className="section-title-row"><div><span className="card-kicker">ABOUT TWO HOURS</span><h3>Today’s plan</h3></div><strong>{day.plan.estimatedMinutes} min</strong></div>
      <ol>
        {planItems.map((item) => (
          <li key={item.label}>
            <span>{item.label}</span>
            <strong>{item.skipped ? "Skipped" : `${item.minutes} min`}</strong>
          </li>
        ))}
      </ol>
      <p>These are estimates only. Time spent never unlocks a day or changes completion.</p>
    </section>
  );
}

function DayChecklist({
  day,
  assessments,
  onNavigate,
}: {
  day: CourseDayDetail;
  assessments: Assessment[];
  onNavigate: (targetId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLElement>(null);
  const restoreFocusRef = useRef(true);
  const items = getDayChecklistItems(day, assessments);
  const completed = items.filter((item) => item.done).length;
  const progress = items.length ? Math.round(completed / items.length * 100) : 0;
  const assessmentTypeById = new Map(assessments.map((assessment) => [assessment.id, assessment.type]));
  const groups = [
    { title: "Read", items: items.filter((item) => item.id.startsWith("section-")) },
    { title: "Practice", items: items.filter((item) => item.id.startsWith("example-") || item.id.startsWith("coding-")) },
    {
      title: "Quiz",
      items: items.filter((item) => item.id.startsWith("assessment-")
        && assessmentTypeById.get(item.id.slice("assessment-".length)) !== "day_test"),
    },
    {
      title: "Day test",
      items: items.filter((item) => item.id.startsWith("assessment-")
        && assessmentTypeById.get(item.id.slice("assessment-".length)) === "day_test"),
    },
    { title: "Assignment", items: items.filter((item) => item.id.startsWith("assignment-")) },
  ];

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      const isEditing = target instanceof HTMLElement
        && (target.isContentEditable || target.matches("input, textarea, select"));
      if (event.key.toLowerCase() === "t" && !event.altKey && !event.ctrlKey && !event.metaKey && !isEditing) {
        event.preventDefault();
        setOpen((current) => !current);
        return;
      }
      if (!open) return;
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
      } else if (event.key === "Tab") {
        const focusable = drawerRef.current?.querySelectorAll<HTMLElement>(
          "button:not(:disabled), [href], input:not(:disabled), textarea:not(:disabled), select:not(:disabled), [tabindex]:not([tabindex='-1'])",
        );
        if (!focusable?.length) {
          event.preventDefault();
          drawerRef.current?.focus();
          return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && (document.activeElement === first || document.activeElement === drawerRef.current)) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && (document.activeElement === last || document.activeElement === drawerRef.current)) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    drawerRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      if (restoreFocusRef.current) triggerRef.current?.focus();
      restoreFocusRef.current = true;
    };
  }, [open]);

  const jumpTo = (itemId: string) => {
    const targetId = itemId.startsWith("coding-")
      ? itemId.replace("coding-", "exercise-")
      : itemId.startsWith("assessment-")
        ? itemId.replace("assessment-", "assessment-card-")
        : itemId === `assignment-${day.assignment.id}`
          ? "day-assignment"
          : itemId;
    restoreFocusRef.current = false;
    setOpen(false);
    onNavigate(targetId);
  };

  return typeof document === "undefined" ? null : createPortal(
    <>
      <button
        ref={triggerRef}
        className="todo-floating-trigger"
        type="button"
        aria-label={`To-do: ${completed} of ${items.length} activities complete`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? "day-todo-drawer" : undefined}
        onClick={() => setOpen(true)}
      >
        <span className="todo-progress-ring" style={{ "--todo-progress": `${progress}%` } as CSSProperties} aria-hidden="true">
          <span>{completed}/{items.length}</span>
        </span>
        <span>To-do</span>
      </button>
      {open && (
        <div className="todo-drawer-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setOpen(false);
        }}>
          <section
            ref={drawerRef}
            id="day-todo-drawer"
            className="todo-drawer-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="day-todo-title"
            tabIndex={-1}
          >
            <header className="todo-drawer-header">
              <div>
                <span className="card-kicker">DAY {String(day.dayNumber).padStart(2, "0")} · SERVER CONFIRMED</span>
                <h2 id="day-todo-title">Today’s checklist</h2>
                <p>{completed} of {items.length} activities complete</p>
              </div>
              <button type="button" className="todo-drawer-close" aria-label="Close checklist" onClick={() => setOpen(false)}>×</button>
            </header>
            <div className="todo-drawer-groups">
              {groups.map((group) => (
                <section className="todo-group" key={group.title} aria-label={group.title}>
                  <h3>{group.title}<span>{group.items.filter((item) => item.done).length}/{group.items.length}</span></h3>
                  {group.items.length ? (
                    <ul>
                      {group.items.map((item) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            className={item.done ? "todo-item todo-item-done" : "todo-item"}
                            onClick={() => jumpTo(item.id)}
                          >
                            <span className="todo-item-status" aria-hidden="true">{item.done ? "✓" : "○"}</span>
                            <span>{item.title}</span>
                            <b>{item.done ? "Done" : "Open"}</b>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="todo-group-empty">Nothing in this group today.</p>}
                </section>
              ))}
            </div>
            <p className="todo-drawer-note">Completion changes only when the server confirms the activity.</p>
          </section>
        </div>
      )}
    </>,
    document.body,
  );
}

function LearningPathMap({ day, assessments }: { day: CourseDayDetail; assessments: Assessment[] }) {
  const stages = getLearningPathStages(day, assessments);
  const currentStage = getCurrentLearningStage(stages);
  const reduceMotion = useReducedMotion();

  const goToStage = (stage: (typeof stages)[number]) => {
    if (!stage.available) return;
    const target = document.getElementById(stage.targetId);
    target?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    target?.focus({ preventScroll: true });
  };

  return (
    <nav className="learning-path-card" aria-label="Learning path">
      <span className="card-kicker">LEARNING PATH</span>
      <ol className="learning-path-steps">
        {stages.map((stage, index) => {
          const current = stage.id === currentStage;
          const state = stage.complete ? "complete" : current ? "current" : stage.available ? "upcoming" : "not-published";
          return (
            <li className={`learning-path-step learning-path-${state}`} key={stage.id}>
              <button
                type="button"
                onClick={() => goToStage(stage)}
                disabled={!stage.available}
                aria-current={current ? "step" : undefined}
                aria-label={`${stage.label}: ${stage.complete ? "complete" : current ? "current step" : stage.available ? "up next" : "not published"}`}
              >
                <span className="learning-path-marker" aria-hidden="true">{stage.complete ? "✓" : index + 1}</span>
                <span>{stage.label}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function getLearningObjectives(summary: string) {
  const section = summary.split("Learning objectives:\n")[1] ?? "";
  return section.split("\n").map((line) => line.replace(/^- /, "").trim()).filter(Boolean);
}

type ActivityReference = { type: "section" | "example" | "coding" | "warmup" | "quiz" | "day_test" | "assignment"; id: string };

function getNextActivity(day: CourseDayDetail, assessments: Assessment[], current?: ActivityReference) {
  const assessmentActivities = assessments
    .slice()
    .sort((left, right) => {
      const order = { warmup: 0, quiz: 1, day_test: 2 };
      return order[left.type] - order[right.type];
    })
    .map((assessment) => ({ type: assessment.type, id: assessment.id, title: assessment.title, done: assessment.passed }));
  const activities = [
    ...assessmentActivities.filter((activity) => activity.type === "warmup"),
    ...day.sections.map((section) => ({ type: "section" as const, id: section.id, title: `Read “${section.title}”`, done: section.read })),
    ...day.examples.map((example) => ({ type: "example" as const, id: example.id, title: example.title, done: example.completed })),
    ...day.exercises.map((exercise) => ({ type: "coding" as const, id: exercise.id, title: exercise.title, done: exercise.passed })),
    ...assessmentActivities.filter((activity) => activity.type !== "warmup"),
    { type: "assignment" as const, id: day.assignment.id, title: day.assignment.title, done: day.assignment.submitted },
  ];
  const currentIndex = current
    ? activities.findIndex((activity) => activity.type === current.type && activity.id === current.id)
    : -1;
  const next = activities.slice(currentIndex + 1).find((activity) => !activity.done)
    ?? activities.find((activity) => !activity.done);
  return next?.title ?? null;
}

function DayWorkspace({
  session,
  theme,
  dayNumber,
  onBack,
  onOpenDay,
  initialTargetId,
  onTryExample,
}: {
  session: Session;
  theme: AppTheme;
  dayNumber: number;
  onBack: () => void;
  onOpenDay: (day: number) => void;
  initialTargetId: string | null;
  onTryExample: (example: TryItExample, conceptSlug?: string) => void;
}) {
  const [day, setDay] = useState<CourseDayDetail | null>(null);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const hasLoadedRef = useRef(false);
  const previousCompletionRef = useRef<number | null>(null);
  const [dayJustCompleted, setDayJustCompleted] = useState(false);
  const [activeTopic, setActiveTopic] = useState("");
  const hasNavigatedToInitialTarget = useRef(false);

  const load = useCallback(async () => {
    if (!hasLoadedRef.current) setLoading(true);
    setError("");
    try {
      const [detail, assessmentResult] = await Promise.all([
        api<unknown>(session, `/day/${dayNumber}`),
        api<CourseAssessmentsResponse>(session, `/day/${dayNumber}/assessments`),
      ]);
      const normalizedDetail = normalizeCourseDayDetail(detail);
      if (!normalizedDetail) throw new Error("The learning-day response was incomplete. Please retry.");
      if (previousCompletionRef.current !== null
        && previousCompletionRef.current < 100
        && normalizedDetail.completionPercent === 100) {
        setDayJustCompleted(true);
      }
      previousCompletionRef.current = normalizedDetail.completionPercent;
      setDay(normalizedDetail);
      setAssessments(normalizeAssessments(assessmentResult));
      hasLoadedRef.current = true;
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not open this day.");
    } finally {
      setLoading(false);
    }
  }, [dayNumber, session]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (!day || !initialTargetId || hasNavigatedToInitialTarget.current) return;
    setActiveTopic(initialTargetId);
    const frame = window.requestAnimationFrame(() => {
      const target = document.getElementById(initialTargetId);
      target?.scrollIntoView({ behavior: "smooth", block: "start" });
      target?.focus({ preventScroll: true });
      hasNavigatedToInitialTarget.current = true;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [day, initialTargetId]);

  if (loading) return <LoadingScreen label={`Opening Day ${dayNumber}`} />;
  if (error) {
    return (
      <div className="workspace-error">
        <button className="back-button" onClick={onBack}>← Back to course</button>
        <RetryNotice message={error} onRetry={() => void load()} />
      </div>
    );
  }
  if (!day) return null;
  const objectives = getLearningObjectives(day.summary);
  const warmup = assessments.filter((assessment) => assessment.type === "warmup");
  const quickQuiz = assessments.filter((assessment) => assessment.type === "quiz");
  const completionTest = assessments.filter((assessment) => assessment.type === "day_test");
  const topicGroups: LearningTopicGroup[] = [
    {
      id: "lesson-topics",
      title: "Learn",
      items: [
        ...day.sections.map((section) => ({
          id: `section-${section.id}`,
          title: section.title,
          targetId: `section-${section.id}`,
          completed: section.read,
        })),
        ...day.examples.map((example) => ({
          id: `example-${example.id}`,
          title: example.title,
          targetId: `example-${example.id}`,
          completed: example.completed,
        })),
      ],
    },
    {
      id: "practice-topics",
      title: "Practice",
      items: [
        ...day.exercises.map((exercise) => ({
          id: `exercise-${exercise.id}`,
          title: exercise.title,
          targetId: `exercise-${exercise.id}`,
          completed: exercise.passed,
        })),
        {
          id: `assignment-${day.assignment.id}`,
          title: day.assignment.title,
          targetId: "day-assignment",
          completed: day.assignment.submitted,
        },
      ],
    },
    {
      id: "assessment-topics",
      title: "Check your learning",
      items: [
        ...assessments.map((assessment) => ({
          id: `assessment-${assessment.id}`,
          title: assessment.title,
          targetId: `assessment-card-${assessment.id}`,
          completed: assessment.passed,
        })),
      ],
    },
  ];
  const defaultTopic = topicGroups.flatMap((group) => group.items).find((item) => !item.completed)?.id
    ?? topicGroups.flatMap((group) => group.items)[0]?.id
    ?? "day-theory";
  const scrollToTopic = (targetId: string) => {
    setActiveTopic(topicGroups.flatMap((group) => group.items).find((item) => item.targetId === targetId)?.id ?? targetId);
    const target = document.getElementById(targetId);
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
    target?.focus({ preventScroll: true });
  };
  const previousDay = day.dayNumber > 1
    ? { label: `Day ${day.dayNumber - 1}`, onClick: () => onOpenDay(day.dayNumber - 1) }
    : null;
  const nextDay = day.completionPercent === 100 && day.dayNumber < LEARNING_DAYS
    ? { label: `Day ${day.dayNumber + 1}`, onClick: () => onOpenDay(day.dayNumber + 1) }
    : null;
  const remainingActivities = day.sections.filter((section) => !section.read).length
    + day.examples.filter((example) => !example.completed).length
    + day.exercises.filter((exercise) => !exercise.passed).length
    + assessments.filter((assessment) => !assessment.passed).length
    + Number(!day.assignment.submitted);

  const markRead = async (sectionId: string) => {
    try {
      await api(session, "/progress/section", {
        method: "POST",
        body: JSON.stringify({ sectionId }),
      });
      notifyRewardsUpdated();
      await load();
    } catch (markError) {
      setError(markError instanceof Error ? markError.message : "Could not save your progress.");
    }
  };

  const continueAfterAssessment = (assessment: Assessment) => {
    if (assessment.type === "warmup") {
      document.getElementById(day.sections.length ? "day-theory" : "day-practice")?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (assessment.type === "quiz" && completionTest[0]) {
      document.getElementById(`assessment-card-${completionTest[0].id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    onBack();
  };

  return (
    <motion.div className="page-enter workspace" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.25 }}>
      <TopicBreadcrumbs items={[
        { label: "Dashboard", onClick: onBack },
        { label: "Roadmap" },
        { label: `Day ${day.dayNumber}: ${day.title}` },
      ]} />
      <TopicPager previous={previousDay} next={nextDay} />
      <section className="day-hero glass-card" aria-labelledby="day-heading">
        <div className="day-hero-copy">
          <span className="eyebrow">DAY {String(day.dayNumber).padStart(2, "0")}</span>
          <h1 id="day-heading">{day.title}</h1>
          <p><strong>Today’s goal:</strong> {day.goal}</p>
          <p className="day-build-line"><strong>You’ll build:</strong> {day.build}</p>
          <p className="day-encouragement" role="status">
            {getDayEncouragement(day.dayNumber, day.completionPercent, remainingActivities)}
          </p>
        </div>
        <div className="day-hero-progress">
          <span className="day-time-estimate">About two hours · {day.plan.estimatedMinutes} min estimate</span>
          <div className="day-progress-line">
            <span>Daily progress</span>
            <div className="progress-track" role="progressbar" aria-label="Day completion" aria-valuenow={day.completionPercent} aria-valuemin={0} aria-valuemax={100}>
              <motion.span initial={{ width: 0 }} animate={{ width: `${day.completionPercent}%` }} transition={{ duration: 0.32 }} />
            </div>
            <strong>{day.completionPercent}%</strong>
          </div>
        </div>
        <LearningPathMap day={day} assessments={assessments} />
      </section>
      <TodayPlanTimeline day={day} />
      {dayJustCompleted && (
        <motion.div className="day-completion-celebration" role="status" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.3 }}>
          <CelebrationConfetti />
          <CircleCheck size={18} aria-hidden="true" /><strong>Day complete — your next step is unlocking!</strong><span>XP and rewards were calculated from your completed activities.</span>
        </motion.div>
      )}
      {error && <RetryNotice message={error} onRetry={() => void load()} />}
      <div className="learning-topic-page-layout day-topic-page-layout">
        <TopicSidebar
          title="Today’s topics"
          groups={topicGroups}
          activeId={activeTopic || defaultTopic}
          onSelect={(item) => scrollToTopic(item.targetId ?? item.id)}
        />
        <div className="learning-layout">
        <section className="lesson-column">
          {warmup.map((assessment) => (
            <LearningSection key={assessment.id} id="day-warmup" number="00" label="WARM-UP RECAP" title="Start with a quick review" minutes={assessment.estimatedMinutes}>
              <p className="learning-section-copy">Recall the previous day’s key ideas. This recap is skipped on Day 1 and never blocks access based on time.</p>
              <AssessmentCard
                session={session}
                assessment={assessment}
                onRefresh={load}
                onContinue={() => continueAfterAssessment(assessment)}
                nextUp={getNextActivity(day, assessments, { type: assessment.type, id: assessment.id })}
              />
            </LearningSection>
          ))}
          <LearningSection number="01" label={day.isCheckpoint ? "CHECKPOINT REVIEW" : "TODAY AT A GLANCE"} title={day.isCheckpoint ? "Review before the mixed test" : "Your learning focus"}>
            <p className="learning-section-copy">{day.goal}</p>
            <div className="daily-focus-chips">
              <span>{day.sections.length} theory sections</span>
              <span>{day.examples.length} examples</span>
              <span>{day.exercises.length} coding challenges</span>
              <span>{assessments.length} assessments</span>
            </div>
            {objectives.length > 0 && (
              <ul className="objective-list">{objectives.map((objective) => <li key={objective}><span aria-hidden="true">✓</span>{objective}</li>)}</ul>
            )}
          </LearningSection>
          {day.sections.length > 0 ? <>
            <span id="day-theory" className="day-section-anchor" tabIndex={-1} />
            {day.sections.map((section, index) => (
            <LearningSection
              id={`section-${section.id}`}
              key={section.id}
              number={String(index + 2).padStart(2, "0")}
              label={day.isCheckpoint ? "REVIEW" : "CORE CONCEPT"}
              title={section.title}
              minutes={section.estimatedMinutes}
              previousTopic={index > 0 ? {
                label: day.sections[index - 1].title,
                onClick: () => scrollToTopic(`section-${day.sections[index - 1].id}`),
              } : null}
              nextTopic={index < day.sections.length - 1 ? {
                label: day.sections[index + 1].title,
                onClick: () => scrollToTopic(`section-${day.sections[index + 1].id}`),
              } : null}
            >
              <TheoryBody section={section} />
              {index === 0 && /variable|assignment/.test(section.title.toLowerCase()) && <LessonVisual type="variable" />}
              {index === 0 && /loop|iteration|range/.test(section.title.toLowerCase()) && <LessonVisual type="loop" />}
              <button
                className={section.read ? "complete-button" : "text-action"}
                onClick={() => void markRead(section.id)}
                disabled={section.read}
              >
                {section.read ? "✓ Section read" : "Mark section as read"}
              </button>
              {section.read && (
                <p className="next-up-note" role="status">
                  Next up: {getNextActivity(day, assessments, { type: "section", id: section.id }) ?? "Review your day progress."}
                </p>
              )}
            </LearningSection>
          ))}</> : (
            <LearningSection id="day-theory" number="02" label="NO NEW THEORY" title="Checkpoint day">
              <p className="learning-section-copy">Use the challenge set and mixed test to revisit earlier topics. There is no new theory to read today.</p>
            </LearningSection>
          )}
          <LearningSection id="day-examples" number="03" label="EXAMPLES" title="Try each example">
            {day.examples.length > 0
              ? day.examples.map((example) => (
                <CourseExampleCard
                  key={example.id}
                  session={session}
                  example={example}
                  onRefresh={load}
                  onTryExample={onTryExample}
                  nextUp={getNextActivity(day, assessments, { type: "example", id: example.id })}
                />
              ))
              : <p className="learning-section-copy">Examples are not published for this day yet.</p>}
          </LearningSection>
          <LearningSection id="day-reflection" number="04" label="REFLECTION & RECALL" title="Explain and predict">
            <ShortAnswerCard
              prompt={`What is one important idea from ${day.title}?`}
              answer={day.goal}
              index={0}
            />
            {day.examples[0]?.runnable && (
              <PredictOutputCard
                code={day.examples[0].code}
                input={day.examples[0].stdin}
                expectedOutput={day.examples[0].expectedOutput}
              />
            )}
            {day.sections.some((section) => section.commonMistakes.length > 0) && (
              <details className="common-mistakes-accordion">
                <summary>Common mistakes for today</summary>
                <div className="common-mistakes-list">
                  {day.sections.flatMap((section) => section.commonMistakes.map((mistake, index) => (
                    <div className="common-mistake-item" key={`${section.id}-${index}`}>
                      <div><span>Instead of</span><PythonCodeBlock code={mistake.wrong} label="Common mistake" /></div>
                      <div><span>Use this</span><PythonCodeBlock code={mistake.correct} label="Better approach" /></div>
                      <p>{mistake.explanation}</p>
                    </div>
                  )))}
                </div>
              </details>
            )}
          </LearningSection>
          <LearningSection id="day-practice" number="05" label="PRACTICE" title="Coding challenges">
            {day.exercises.length === 0
              ? <p className="learning-section-copy">Coding challenges are not published for this day yet.</p>
              : day.exercises.map((exercise) => (
                <ExerciseCard
                  key={exercise.id}
                  session={session}
                  theme={theme}
                  exercise={exercise}
                  onRefresh={load}
                  nextUp={getNextActivity(day, assessments, { type: "coding", id: exercise.id })}
                />
              ))}
          </LearningSection>
          <LearningSection id="day-assignment" number="06" label="MINI ASSIGNMENT" title="Put today’s ideas to work">
            <CourseAssignmentCard
              session={session}
              assignment={day.assignment}
              onRefresh={load}
              nextUp={getNextActivity(day, assessments, { type: "assignment", id: day.assignment.id })}
            />
          </LearningSection>
          {[5, 9, 14].includes(day.dayNumber) && <MiniProjectCard session={session} theme={theme} dayNumber={day.dayNumber} />}
        </section>
        <aside className="assessment-column">
          <LearningSection id="day-quiz" number="06" label="KNOWLEDGE CHECK" title="Quiz" minutes={quickQuiz[0]?.estimatedMinutes}>
            {quickQuiz.length
              ? quickQuiz.map((assessment) => (
                <AssessmentCard
                  key={assessment.id}
                  session={session}
                  assessment={assessment}
                  onRefresh={load}
                  onContinue={() => continueAfterAssessment(assessment)}
                  nextUp={getNextActivity(day, assessments, { type: assessment.type, id: assessment.id })}
                />
              ))
              : <p className="learning-section-copy">The quiz will appear here when it is published.</p>}
          </LearningSection>
          <LearningSection id="day-test" number="07" label={day.isCheckpoint ? "MIXED CHECKPOINT TEST" : "DAY TEST"} title={day.isCheckpoint ? "Timed review (optional timer)" : "Show what you know"} minutes={completionTest[0]?.estimatedMinutes}>
            {completionTest.length
              ? completionTest.map((assessment) => (
                <AssessmentCard
                  key={assessment.id}
                  session={session}
                  assessment={assessment}
                  onRefresh={load}
                  onContinue={() => continueAfterAssessment(assessment)}
                  nextUp={getNextActivity(day, assessments, { type: assessment.type, id: assessment.id })}
                />
              ))
              : <p className="learning-section-copy">The Day test will appear here when it is published.</p>}
          </LearningSection>
          <LearningSection number="08" label="YOUR PROGRESS" title="One step at a time">
            <div className="day-progress-summary">
              <div className="progress-ring" style={{ "--progress": `${day.completionPercent}%` } as CSSProperties}><span>{day.completionPercent}%</span></div>
              <p>{day.completionPercent === 100 ? "All published activities for this day are complete." : "Progress updates when you finish real learning activities."}</p>
            </div>
            <div className="progress-track"><motion.span initial={{ width: 0 }} animate={{ width: `${day.completionPercent}%` }} transition={{ duration: 0.32 }} /></div>
            <button className="secondary-button roadmap-return" onClick={onBack}>Return to dashboard <span>→</span></button>
          </LearningSection>
        </aside>
        </div>
      </div>
      <TopicPager previous={previousDay} next={nextDay} />
      <DayChecklist day={day} assessments={assessments} onNavigate={scrollToTopic} />
    </motion.div>
  );
}

function ExerciseCard({
  session,
  theme,
  exercise,
  onRefresh,
  nextUp,
}: {
  session: Session;
  theme: AppTheme;
  exercise: CourseDayDetail["exercises"][number];
  onRefresh: () => Promise<void>;
  nextUp: string | null;
}) {
  const [code, setCode] = useState(exercise.starterCode);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sampleResults, setSampleResults] = useState<PythonTestResult[] | null>(null);
  const [sampleBusy, setSampleBusy] = useState(false);
  const [sampleError, setSampleError] = useState("");
  const [hintBusy, setHintBusy] = useState(false);
  const [hints, setHints] = useState<Record<number, string>>({});
  const [hintXpCosts, setHintXpCosts] = useState<Record<number, number>>({});
  const [hintError, setHintError] = useState("");
  const [hintRetryLevel, setHintRetryLevel] = useState<number | null>(null);
  const [visualizerSteps, setVisualizerSteps] = useState<VisualizerStep[] | null>(null);
  const [visualizerError, setVisualizerError] = useState("");

  const runSamples = async () => {
    setSampleBusy(true);
    setSampleError("");
    setSampleResults(null);
    try {
      setSampleResults(await runLessonTests(code, exercise.visibleTests));
    } catch (runError) {
      setSampleError(runError instanceof Error ? runError.message : "Could not run the sample tests.");
    } finally {
      setSampleBusy(false);
    }
  };

  const submit = async () => {
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const result = await api<{ passed: boolean }>(
        session,
        "/progress/course-challenge",
        { method: "POST", body: JSON.stringify({ challengeId: exercise.id, code }) },
      );
      setStatus(result.passed
        ? "All hidden checks passed. Your challenge is recorded as complete."
        : "The hidden checks did not all pass. Review the visible sample results and check your output format.");
      notifyRewardsUpdated();
      if (result.passed) await onRefresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "The code could not be graded.");
    } finally {
      setBusy(false);
    }
  };

  const revealHint = async (level: number) => {
    if (level === 3 && !window.confirm("Show the full solution? This can cost 5 XP the first time for this challenge.")) return;
    setHintBusy(true);
    setHintError("");
    try {
      const response = await api<{ level: number; hint: string; xpCost: number }>(session, `/course-challenges/${exercise.id}/hint`, {
        method: "POST",
        body: JSON.stringify({ level }),
      });
      setHints((current) => ({ ...current, [response.level]: response.hint }));
      setHintXpCosts((current) => ({ ...current, [response.level]: response.xpCost }));
      setHintRetryLevel(null);
      notifyRewardsUpdated();
    } catch (hintRequestError) {
      setHintError(hintRequestError instanceof Error ? hintRequestError.message : "Could not load this hint.");
      setHintRetryLevel(level);
    } finally {
      setHintBusy(false);
    }
  };

  const visualize = () => {
    setVisualizerError("");
    try {
      setVisualizerSteps(visualizePythonSnippet(code));
    } catch (visualizeError) {
      setVisualizerError(visualizeError instanceof Error ? visualizeError.message : "Could not visualize this snippet.");
    }
  };

  const samplePassCount = sampleResults?.filter((result) => result.passed).length ?? 0;
  const difficultyClass = `difficulty-${exercise.difficulty.toLowerCase()}`;

  return (
    <motion.article
      className="glass-card exercise-card"
      id={`exercise-${exercise.id}`}
      tabIndex={-1}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, delay: Math.min(exercise.position * 0.035, 0.14) }}
    >
      <div className="exercise-heading">
        <div>
          <span className="card-kicker">CHALLENGE {String(exercise.position).padStart(2, "0")}</span>
          <h3>{exercise.title}</h3>
        </div>
        <div className="exercise-heading-badges">
          <span className={`difficulty-pill ${difficultyClass}`}>{exercise.difficulty}</span>
          <span className="activity-time">{exercise.estimatedMinutes} min</span>
          {exercise.passed && <span className="passed-pill">✓ Passed</span>}
        </div>
      </div>
      <div className="coding-problem-details">
        <section>
          <h4>Problem</h4>
          <p className="exercise-prompt">{exercise.prompt}</p>
        </section>
        <div className="coding-format-grid">
          <section><h4>Input format</h4><p>{exercise.inputFormat}</p></section>
          <section><h4>Output format</h4><p>{exercise.outputFormat}</p></section>
        </div>
        {exercise.constraints && <section><h4>Constraints</h4><p>{exercise.constraints}</p></section>}
      </div>
      <div className="visible-tests">
        <div className="section-title-row">
          <h4>Visible sample tests</h4>
          <span className="small-muted">Output must match exactly</span>
        </div>
        <div className="visible-test-grid">
          {exercise.visibleTests.map((testCase, index) => (
            <article className="visible-test" key={`${exercise.id}-${index}`}>
              <strong>Sample {index + 1}</strong>
              <span>Input</span><code>{testCase.input || "(no input)"}</code>
              <span>Expected output</span><code>{testCase.expectedOutput || "(no output)"}</code>
            </article>
          ))}
        </div>
      </div>
      <div className="editor-frame">
        <Suspense fallback={<div className="editor-loading">Loading editor…</div>}>
          <ResilientEditor
            height="220px"
            language="python"
            theme={getPythonMonacoTheme(theme)}
            beforeMount={registerPythonMonacoThemes}
            value={code}
            onChange={(value) => {
              setCode(value ?? "");
              setSampleResults(null);
              setSampleError("");
              setStatus("");
            }}
            options={{ ariaLabel: `Python code editor for ${exercise.title}`, minimap: { enabled: false }, fontSize: 13, scrollBeyondLastLine: false, padding: { top: 14 } }}
          />
        </Suspense>
      </div>
      {error && <RetryNotice message={error} onRetry={() => void submit()} />}
      {status && (
        <div className={`notice ${status.startsWith("All") ? "success-notice" : "neutral-notice"}`} role="status">
          {status}
          {status.startsWith("All") && nextUp && <p className="next-up-note">Next up: {nextUp}</p>}
        </div>
      )}
      <div className="coding-action-row">
        <button className="secondary-button compact" onClick={() => void runSamples()} disabled={sampleBusy || !exercise.visibleTests.length}>
          {sampleBusy ? "Running sample tests…" : "Run sample tests"}
        </button>
        <button className="primary-button compact submit-code" onClick={() => void submit()} disabled={busy || exercise.passed}>
          {busy ? "Checking hidden tests…" : exercise.passed ? "Challenge passed" : "Submit"}
        </button>
      </div>
      {sampleError && <RetryNotice message={sampleError} onRetry={() => void runSamples()} />}
      {sampleResults && (
        <section className="sample-results" aria-label="Visible sample test results" aria-live="polite">
          <div className="sample-results-heading">
            <h4>Sample results</h4>
            <strong>{samplePassCount}/{sampleResults.length} passed</strong>
          </div>
          {samplePassCount < sampleResults.length && (
            <p className="sample-encouragement">
              {samplePassCount} of {sampleResults.length} tests pass — check your output format and try again.
            </p>
          )}
          {sampleResults.map((result, index) => (
            <article className={`sample-test-result ${result.passed ? "sample-test-passed" : "sample-test-failed"}`} key={index}>
              <h5><span>{result.passed ? "Passed" : "Needs a tweak"}</span> Sample {index + 1}</h5>
              <div className="sample-test-io">
                <div><span>Input</span><pre>{exercise.visibleTests[index]?.input || "(no input)"}</pre></div>
                <div><span>Expected</span><pre>{result.expected || "(no output)"}</pre></div>
                <div><span>Actual</span><pre>{result.actual || "(no output)"}</pre></div>
              </div>
              {result.error && (
                <div className="what-this-means">
                  <strong>What this means</strong>
                  <p>{explainPythonError(result.error)}</p>
                  <details><summary>Show Python traceback</summary><pre>{result.error}</pre></details>
                </div>
              )}
            </article>
          ))}
          {samplePassCount === sampleResults.length && (
            <p className="sample-encouragement">All visible samples pass. Submit when you’re ready for the hidden checks.</p>
          )}
        </section>
      )}
      <div className="coding-help-tools">
        <div className="hint-controls" aria-label="Coding hints">
          {[1, 2, 3].map((level) => (
            <button
              className="secondary-button compact"
              key={level}
              title="Costs 5 XP the first time for this hint; later reveals are free."
              aria-label={`${level === 1 ? "Small nudge" : level === 2 ? "Bigger hint" : "Show solution"}. Costs 5 XP the first time for this hint.`}
              disabled={hintBusy}
              onClick={() => void revealHint(level)}
            >
              {level === 1 ? "Small nudge" : level === 2 ? "Bigger hint" : "Show solution"}
            </button>
          ))}
        </div>
        <button className="text-action" onClick={visualize}>Visualize this snippet</button>
      </div>
      {hintError && <RetryNotice message={hintError} onRetry={() => hintRetryLevel !== null && void revealHint(hintRetryLevel)} />}
      {Object.entries(hints).sort(([a], [b]) => Number(a) - Number(b)).map(([level, hint]) => (
        <div className="notice neutral-notice" key={level}>
          <strong>{level === "1" ? "Small nudge" : level === "2" ? "Bigger hint" : "Solution"} · {hintXpCosts[Number(level)] ? `${hintXpCosts[Number(level)]} XP used` : "no XP cost"}</strong>
          <p>{hint}</p>
        </div>
      ))}
      {visualizerError && <div className="notice error-notice" role="alert">{visualizerError}</div>}
      {visualizerSteps && (
        <div className="code-visualizer" aria-label="Step-by-step code visualization">
          <div className="section-title-row"><strong>Snippet trace</strong><button className="text-button" onClick={() => setVisualizerSteps(null)}>Close</button></div>
          {visualizerSteps.map((step, index) => (
            <div className="visualizer-step" key={`${step.line}-${index}`}><code>{step.line}. {step.source || "(blank line)"}</code><span>{Object.keys(step.variables).length ? JSON.stringify(step.variables) : "No variables yet"}</span></div>
          ))}
        </div>
      )}
    </motion.article>
  );
}

interface MiniProjectPayload {
  id: string;
  title: string;
  instructions: string;
  starterCode: string;
  testCases: Array<{ stdin: string; expected_stdout: string }>;
  passed: boolean;
}

function MiniProjectCard({ session, theme, dayNumber }: { session: Session; theme: AppTheme; dayNumber: number }) {
  const [project, setProject] = useState<MiniProjectPayload | null>(null);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    void api<unknown>(session, `/day/${dayNumber}/mini-project`)
      .then((response) => {
        if (!active) return;
        if (!isObjectRecord(response) || typeof response.id !== "string"
          || typeof response.title !== "string" || typeof response.instructions !== "string"
          || typeof response.starterCode !== "string" || typeof response.passed !== "boolean") {
          throw new Error("The mini-project response was incomplete.");
        }
        const testCases = normalizeArrayField<unknown>(response, "testCases");
        if (testCases.length === 0 || !testCases.every((test): test is MiniProjectPayload["testCases"][number] => (
          isObjectRecord(test) && typeof test.stdin === "string" && typeof test.expected_stdout === "string"
        ))) {
          throw new Error("The mini-project response contained invalid sample tests.");
        }
        const loaded: MiniProjectPayload = {
          id: response.id,
          title: response.title,
          instructions: response.instructions,
          starterCode: response.starterCode,
          testCases,
          passed: response.passed,
        };
        setProject(loaded);
        setCode(loaded.starterCode);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Could not load the mini project.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [dayNumber, loadAttempt, session]);

  const submit = async () => {
    if (!project) return;
    setBusy(true);
    setError("");
    setResult("");
    try {
      const response = await api<{ passed: boolean }>(session, `/mini-projects/${project.id}/submissions`, {
        method: "POST",
        body: JSON.stringify({ code }),
      });
      setResult(response.passed ? "All project checks passed." : "Some project checks failed. Keep iterating.");
      if (response.passed) setProject({ ...project, passed: true });
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not submit the mini project.");
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <div className="glass-card mini-project-card" role="status">Loading your mini project…</div>;
  if (!project) return (
    <RetryNotice
      message={error || "This mini project is not available."}
      onRetry={() => setLoadAttempt((attempt) => attempt + 1)}
    />
  );
  return (
    <LearningSection number="07A" label="MINI PROJECT" title={project.title}>
      <p className="learning-section-copy">{project.instructions}</p>
      <div className="visible-test-grid">
        {project.testCases.map((test, index) => (
          <article className="visible-test" key={`${project.id}-${index}`}>
            <strong>Visible check {index + 1}</strong><span>Input</span><code>{test.stdin || "(no input)"}</code>
            <span>Expected output</span><code>{test.expected_stdout || "(no output)"}</code>
          </article>
        ))}
      </div>
      <div className="editor-frame mini-project-editor">
        <Suspense fallback={<div className="editor-loading">Loading editor…</div>}>
          <ResilientEditor height="260px" language="python" theme={getPythonMonacoTheme(theme)} beforeMount={registerPythonMonacoThemes} value={code} onChange={(value) => setCode(value ?? "")}
            options={{ minimap: { enabled: false }, fontSize: 13, scrollBeyondLastLine: false }} />
        </Suspense>
      </div>
      {error && <RetryNotice message={error} onRetry={() => void submit()} />}
      {result && <div className={`notice ${project.passed ? "success-notice" : "neutral-notice"}`} role="status">{result} Mini projects are optional and do not alter sequential course completion.</div>}
      <button className="primary-button submit-code" onClick={() => void submit()} disabled={busy}>{busy ? "Grading in the sandbox…" : "Submit mini project"}</button>
    </LearningSection>
  );
}

function AssessmentCard({
  session,
  assessment,
  onRefresh,
  onContinue,
  nextUp,
}: {
  session: Session;
  assessment: Assessment;
  onRefresh: () => Promise<void>;
  onContinue: () => void;
  nextUp: string | null;
}) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<Record<string, AssessmentReview>>({});
  const [result, setResult] = useState<AssessmentAttemptResult | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [checkingQuestion, setCheckingQuestion] = useState<string | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [retryQuestionIds, setRetryQuestionIds] = useState<string[] | null>(null);
  const [retryAnswer, setRetryAnswer] = useState<{ question: AssessmentQuestion; answer: string } | null>(null);
  const questionPanelRef = useRef<HTMLDivElement>(null);
  const resultHeadingRef = useRef<HTMLHeadingElement>(null);

  const activeQuestions = retryQuestionIds
    ? assessment.questions.filter((question) => retryQuestionIds.includes(question.id))
    : assessment.questions;
  const questionFlow = getQuizFlowStep(activeQuestions, currentIndex, feedback);
  const currentQuestion = questionFlow.currentQuestion;

  useEffect(() => {
    if (result) resultHeadingRef.current?.focus();
    else questionPanelRef.current?.focus();
  }, [currentQuestion?.id, result]);

  const checkAnswer = async (question: AssessmentQuestion, answer: string) => {
    if (feedback[question.id] || checkingQuestion) return;
    setCheckingQuestion(question.id);
    setError("");
    setAnswers((current) => ({ ...current, [question.id]: answer }));
    try {
      const responseValue = await api<unknown>(
        session,
        "/progress/quiz/answer",
        {
          method: "POST",
          body: JSON.stringify({ quizId: assessment.id, questionId: question.id, answer }),
        },
      );
      const response = normalizeAssessmentReview(responseValue);
      if (!response) throw new Error("The answer-check response was incomplete. Please retry.");
      setFeedback((current) => ({ ...current, [question.id]: response }));
      setRetryAnswer(null);
    } catch (checkError) {
      setAnswers((current) => {
        const next = { ...current };
        delete next[question.id];
        return next;
      });
      setRetryAnswer({ question, answer });
      setError(checkError instanceof Error ? checkError.message : "Could not check this answer.");
    } finally {
      setCheckingQuestion(null);
    }
  };

const submit = async () => {
  setBusy(true);
  setError("");
  try {
    const responseValue = await api<unknown>(
      session,
      "/progress/quiz",
      { method: "POST", body: JSON.stringify({ quizId: assessment.id, answers }) },
    );
    const response = normalizeAssessmentAttemptResult(responseValue);
    if (!response) throw new Error("The assessment result was incomplete. Please retry.");
    setResult(response);
    notifyRewardsUpdated();
    await onRefresh();
  } catch (submitError) {
    setRetryAnswer(null);
    setError(submitError instanceof Error ? submitError.message : "Could not submit this assessment.");
  } finally {
    setBusy(false);
  }
};

const retryAssessmentAction = async () => {
  if (result) {
    try {
      await onRefresh();
      setError("");
    } catch (refreshError) {
      setError(refreshError instanceof Error ? refreshError.message : "Could not refresh course progress.");
    }
  } else if (retryAnswer) {
    void checkAnswer(retryAnswer.question, retryAnswer.answer);
  } else {
    void submit();
  }
};

const continueQuestion = () => {
  if (!currentQuestion || !questionFlow.canContinue) return;
  if (currentIndex + 1 < activeQuestions.length) {
    setCurrentIndex(questionFlow.nextIndex);
    return;
  }
  if (assessment.questions.every((question) => feedback[question.id])) void submit();
};

const handleQuizKey = (event: ReactKeyboardEvent<HTMLElement>) => {
  if (!currentQuestion || result || busy || checkingQuestion) return;
  if (/^[1-4]$/.test(event.key) && !feedback[currentQuestion.id]) {
    event.preventDefault();
    const option = currentQuestion.options[Number(event.key) - 1];
    if (option) void checkAnswer(currentQuestion, option);
  } else if (event.key === "Enter" && feedback[currentQuestion.id]) {
    event.preventDefault();
    continueQuestion();
  }
};

const retryMissed = () => {
  if (!result) return;
  const missedIds = result.review.filter((item) => !item.correct).map((item) => item.questionId);
  if (!missedIds.length) return;
  setAnswers((current) => {
    const next = { ...current };
    missedIds.forEach((questionId) => { delete next[questionId]; });
    return next;
  });
  setFeedback((current) => {
    const next = { ...current };
    missedIds.forEach((questionId) => { delete next[questionId]; });
    return next;
  });
  setRetryQuestionIds(missedIds);
  setCurrentIndex(0);
  setResult(null);
  setError("");
};

const resultSummary = result ? getQuizResultSummary(result) : null;
const questionById = new Map(assessment.questions.map((question) => [question.id, question]));
const assessmentLabel = assessment.type === "warmup" ? "WARM-UP COMPLETE"
  : assessment.type === "quiz" ? "QUIZ COMPLETE" : "DAY TEST COMPLETE";

if (result) {
  const reviewedMisses = resultSummary?.missedQuestionIds
    .map((questionId) => result.review.find((item) => item.questionId === questionId))
    .filter((item): item is AssessmentReview => Boolean(item)) ?? [];
  return (
    <article className={`glass-card assessment-card quiz-result-card ${resultSummary?.passed ? "quiz-result-passed" : "quiz-result-retry"}`} id={`assessment-card-${assessment.id}`}>
      {resultSummary?.passed && assessment.type === "quiz" && <QuizConfetti />}
      <div className="quiz-result-heading">
        <span className="card-kicker">{assessmentLabel}</span>
        <h3 ref={resultHeadingRef} tabIndex={-1}>Your result</h3>
        <p>{resultSummary?.passed ? "You passed. Nice work sticking with it!" : "Not passed yet. Review the explanations and try the missed questions again."}</p>
      </div>
      <div className="quiz-result-summary">
        <motion.div
          className="quiz-score-ring"
          role="img"
          aria-label={`Server score ${resultSummary?.scorePercent ?? 0} percent`}
          style={{ "--score": `${resultSummary?.scorePercent ?? 0}%` } as CSSProperties}
          initial={{ opacity: 0, scale: 0.82 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.32, ease: "easeOut" }}
        >
          <div><strong>{resultSummary?.scorePercent}%</strong><span>server score</span></div>
        </motion.div>
        <div className="quiz-result-stats">
          <strong className={resultSummary?.passed ? "quiz-status-pass" : "quiz-status-fail"}>
            {resultSummary?.passed ? "✓ Passed" : "✕ Not passed"}
          </strong>
          <span>Pass mark: {resultSummary?.passPercent}%</span>
          <span>{resultSummary?.xpEarned} XP earned for this activity</span>
        </div>
      </div>
      {reviewedMisses.length > 0 ? (
        <section className="missed-question-review" aria-label="Missed questions and explanations">
          <h4>Review these questions</h4>
          {reviewedMisses.map((item, index) => {
            const question = questionById.get(item.questionId);
            return (
              <article className="missed-question-item" key={item.questionId}>
                <strong>{index + 1}. {question?.prompt ?? "Question"}</strong>
                <p><span>Your answer:</span> {answers[item.questionId] ?? "No answer"}</p>
                <p><span>Correct answer:</span> {item.correctAnswer}</p>
                <p>{item.explanation}</p>
              </article>
            );
          })}
        </section>
      ) : (
        <p className="quiz-perfect-note" role="status">Every answer was correct. Keep building on that understanding.</p>
      )}
      {error && <RetryNotice message={error} onRetry={() => void retryAssessmentAction()} />}
      <div className="quiz-result-actions">
        {reviewedMisses.length > 0 && (
          <button className="secondary-button compact" onClick={retryMissed}>Retry missed questions</button>
        )}
        <button className="primary-button compact" onClick={onContinue}>Continue</button>
      </div>
      {nextUp && <p className="next-up-note">Next up: {nextUp}</p>}
    </article>
  );
}

const currentFeedback = questionFlow.feedback;
const answeredCount = questionFlow.answeredCount;
const progressPercent = questionFlow.progressPercent;

return (
  <article
    className="glass-card assessment-card quiz-card"
    id={`assessment-card-${assessment.id}`}
    onKeyDown={handleQuizKey}
  >
    <span className="card-kicker">{assessment.type === "warmup" ? "WARM-UP RECAP" : assessment.type === "quiz" ? "QUICK QUIZ" : "DAY TEST"}</span>
    <h3>{assessment.title}</h3>
    <p className="muted">
      {assessment.questions.length} questions · Pass mark: {assessment.passPercent}%
      {assessment.timerMinutes ? ` · Suggested timer: ${assessment.timerMinutes} minutes (not enforced)` : ""}
    </p>
    {currentQuestion && (
      <div className="quiz-question-panel" ref={questionPanelRef} tabIndex={-1}>
        <div className="quiz-progress-copy">
          <span>{retryQuestionIds ? "Missed-question retry" : `Question ${currentIndex + 1} of ${activeQuestions.length}`}</span>
          <span>{answeredCount}/{activeQuestions.length} answered</span>
        </div>
        <div className="quiz-progress-track" role="progressbar" aria-label="Quiz question progress" aria-valuenow={progressPercent} aria-valuemin={0} aria-valuemax={100}>
          <motion.span initial={{ width: 0 }} animate={{ width: `${progressPercent}%` }} />
        </div>
        <div className="quiz-question-heading">
          <span className="quiz-question-number">{String(currentQuestion.position).padStart(2, "0")}</span>
          <h4>{currentQuestion.prompt}</h4>
        </div>
        <span className={`difficulty-pill difficulty-${currentQuestion.difficulty}`}>{currentQuestion.difficulty}</span>
        <div className="quiz-option-list" role="radiogroup" aria-label={`Answer choices for question ${currentQuestion.position}`}>
          {currentQuestion.options.map((option, index) => {
            const letter = String.fromCharCode(65 + index);
            const isCorrect = currentFeedback?.correctAnswer === option;
            const isWrongChoice = answers[currentQuestion.id] === option && currentFeedback && !currentFeedback.correct;
            const optionClass = [
              "quiz-option-card",
              answers[currentQuestion.id] === option ? "quiz-option-selected" : "",
              isCorrect ? "quiz-option-correct" : "",
              isWrongChoice ? "quiz-option-incorrect" : "",
            ].filter(Boolean).join(" ");
            return (
              <button
                type="button"
                className={optionClass}
                key={option}
                role="radio"
                aria-checked={answers[currentQuestion.id] === option}
                aria-label={`Option ${letter}: ${option}${isCorrect ? ", correct answer" : isWrongChoice ? ", your incorrect answer" : ""}`}
                disabled={Boolean(currentFeedback) || checkingQuestion !== null || busy}
                onClick={() => void checkAnswer(currentQuestion, option)}
              >
                <span className="quiz-option-letter">{letter}<small>{index + 1}</small></span>
                <span className="quiz-option-text">{option}</span>
                {isCorrect && <span className="quiz-option-mark">Correct</span>}
                {isWrongChoice && <span className="quiz-option-mark">Your choice</span>}
              </button>
            );
          })}
        </div>
        {checkingQuestion === currentQuestion.id && <p className="answer-checking" role="status">Checking your answer…</p>}
        {currentFeedback && (
          <motion.div
            key={currentFeedback.questionId}
            className={`quiz-answer-feedback ${currentFeedback.correct ? "quiz-feedback-correct" : "quiz-feedback-incorrect"}`}
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, x: currentFeedback.correct ? 0 : -5, scale: currentFeedback.correct ? 0.97 : 1 }}
            animate={{ opacity: 1, x: currentFeedback.correct ? 0 : [0, -4, 4, -2, 2, 0], scale: 1 }}
            transition={{ duration: currentFeedback.correct ? 0.25 : 0.38 }}
          >
            <motion.span className="feedback-icon" aria-hidden="true" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 400, damping: 15 }}>
              {currentFeedback.correct ? "✓" : "!"}
            </motion.span>
            <div>
              <strong>{currentFeedback.correct ? "Nice! You got it." : "Close — here’s why."}</strong>
              {!currentFeedback.correct && <p>Correct answer: {currentFeedback.correctAnswer}</p>}
              <p>{currentFeedback.explanation}</p>
            </div>
          </motion.div>
        )}
        {error && <RetryNotice message={error} onRetry={() => void retryAssessmentAction()} />}
        <div className="quiz-navigation-row">
          <span>Choose A–D or press 1–4. Press Enter to continue after feedback.</span>
          <button
            className="primary-button compact"
            onClick={continueQuestion}
            disabled={!currentFeedback || checkingQuestion !== null || busy}
          >
            {busy ? "Saving result…" : currentIndex + 1 === activeQuestions.length ? "Finish quiz" : "Continue"}
          </button>
        </div>
      </div>
    )}
  </article>
);
}

function QuizConfetti() {
const reduceMotion = useReducedMotion();
if (reduceMotion) return null;
const colors = ["#9c7aff", "#55c8ff", "#72e6c1", "#ffd080"];
return (
  <div className="quiz-confetti" aria-hidden="true">
    {Array.from({ length: 22 }, (_, index) => (
      <motion.span
        key={index}
        style={{ left: `${(index * 37) % 100}%`, backgroundColor: colors[index % colors.length] }}
        initial={{ y: -16, opacity: 0, rotate: 0 }}
        animate={{ y: [0, 80 + (index % 4) * 22], opacity: [1, 1, 0], rotate: 250 + (index % 5) * 70 }}
        transition={{ duration: 0.34, delay: (index % 7) * 0.008, ease: "easeOut" }}
      />
    ))}
  </div>
);
}

function CelebrationConfetti() {
  const reduceMotion = useReducedMotion();
  if (reduceMotion) return null;
  const colors = ["#9c7aff", "#55c8ff", "#72e6c1", "#ffd080"];
  return (
    <span className="celebration-confetti" aria-hidden="true">
      {Array.from({ length: 14 }, (_, index) => (
        <motion.i
          key={index}
          style={{ left: `${(index * 41) % 100}%`, backgroundColor: colors[index % colors.length] }}
          initial={{ y: -5, opacity: 0 }}
          animate={{ y: 34 + (index % 3) * 7, opacity: [1, 0.8, 0] }}
          transition={{ duration: 0.32, delay: (index % 5) * 0.01, ease: "easeOut" }}
        />
      ))}
    </span>
  );
}

function ExamWorkspace({ session, onBack }: { session: Session; onBack: () => void }) {
  const [attempt, setAttempt] = useState<ExamAttempt | null>(null);
  const [eligibility, setEligibility] = useState<{
    eligible: boolean;
    completedDays: number;
    totalDays: number;
    remainingProgressPercent: number;
    remainingDays: Array<{ dayNumber: number; title: string; completionPercent: number }>;
  } | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [error, setError] = useState("");
  const [activeQuestion, setActiveQuestion] = useState(0);
  const [savedQuestion, setSavedQuestion] = useState("");
  const [dirtyAnswers, setDirtyAnswers] = useState<Record<string, { question: ExamQuestion; answer: string }>>({});
  const [failedSave, setFailedSave] = useState<{ question: ExamQuestion; answer: string } | null>(null);
  const [retryMode, setRetryMode] = useState<"reload" | "save" | "submit" | "certificate">("reload");
  const dirtyAnswersRef = useRef(dirtyAnswers);

  const loadAttempt = useCallback(async () => {
    try {
      const current = await api<unknown>(session, "/exams/final/current");
      if (!isObjectRecord(current) || !("attempt" in current)) throw new Error("The current exam response was incomplete.");
      const attempt = current.attempt === null ? null : normalizeExamAttempt(current.attempt);
      if (current.attempt !== null && !attempt) throw new Error("The current exam response was invalid. Please retry.");
      setAttempt(attempt);
      if (attempt) setAnswers(attempt.savedAnswers);
      setError("");
      setRetryMode("reload");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load the exam.");
      setRetryMode("reload");
    } finally {
      setLoading(false);
    }
  }, [session]);

  const loadEligibility = useCallback(async () => {
    try {
      const response = await api<unknown>(session, "/exams/final/eligibility");
      const status = normalizeExamEligibility(response);
      if (!status) throw new Error("The exam eligibility response was incomplete. Please retry.");
      setEligibility(status);
    } catch (eligibilityError) {
      setError(eligibilityError instanceof Error ? eligibilityError.message : "Could not check exam eligibility.");
      setRetryMode("reload");
    }
  }, [session]);

  useEffect(() => {
    void Promise.all([loadAttempt(), loadEligibility()]);
  }, [loadAttempt, loadEligibility]);

  useEffect(() => {
    dirtyAnswersRef.current = dirtyAnswers;
  }, [dirtyAnswers]);

  useEffect(() => {
    if (!attempt || attempt.state !== "in_progress") return;
    const update = () => setSecondsLeft(Math.max(0, Math.ceil((Date.parse(attempt.endsAt) - Date.now()) / 1000)));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [attempt?.state, attempt?.endsAt]);

  useEffect(() => {
    if (!attempt || (attempt.state !== "grading" && (attempt.state !== "in_progress" || secondsLeft > 0))) return;
    const poll = window.setInterval(() => void loadAttempt(), 5000);
    if (attempt.state === "in_progress") void loadAttempt();
    return () => window.clearInterval(poll);
  }, [attempt?.state, attempt?.endsAt, loadAttempt, secondsLeft]);

  const saveAnswer = useCallback(async (question: ExamQuestion, answer: string) => {
    if (!attempt?.id) return false;
    try {
      await api(session, `/exams/final/${attempt.id}/answers`, {
        method: "PUT",
        body: JSON.stringify({ questionId: question.id, answer }),
      });
      setSavedQuestion(question.id);
      setError("");
      setFailedSave(null);
      setRetryMode("reload");
      setDirtyAnswers((current) => {
        if (current[question.id]?.answer !== answer) return current;
        return Object.fromEntries(Object.entries(current).filter(([id]) => id !== question.id));
      });
      return true;
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not autosave your answer.");
      setFailedSave({ question, answer });
      setRetryMode("save");
      return false;
    }
  }, [attempt?.id, session]);

  useEffect(() => {
    const pending = Object.values(dirtyAnswers);
    if (pending.length === 0) return;
    const timer = window.setTimeout(() => {
      void Promise.all(pending.map(({ question, answer }) => saveAnswer(question, answer)));
    }, 500);
    return () => window.clearTimeout(timer);
  }, [dirtyAnswers, saveAnswer]);

  useEffect(() => {
    if (!attempt || attempt.state !== "in_progress") return;
    const timer = window.setInterval(() => {
      const pending = Object.values(dirtyAnswersRef.current);
      if (pending.length) void Promise.all(pending.map(({ question, answer }) => saveAnswer(question, answer)));
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [attempt?.id, attempt?.state, saveAnswer]);

  const start = async () => {
    setBusy(true);
    setError("");
    try {
      const response = await api<unknown>(session, "/exams/final/start", { method: "POST" });
      const newAttempt = normalizeExamAttempt(response);
      if (!newAttempt) throw new Error("The server returned an invalid exam session. Please retry.");
      setAttempt(newAttempt);
      setAnswers(newAttempt.savedAnswers);
      setRetryMode("reload");
    } catch (startError) {
      setError(startError instanceof Error ? startError.message : "Could not start the exam.");
      setRetryMode("reload");
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => {
    if (!attempt) return;
    setBusy(true);
    setError("");
    try {
      const pendingSaves = await Promise.all(
        Object.values(dirtyAnswers).map(({ question, answer }) => saveAnswer(question, answer)),
      );
      if (pendingSaves.some((saved) => !saved)) return;
      const response = await api<unknown>(
        session,
        `/exams/final/${attempt.id}/submit`,
        { method: "POST" },
      );
      if (!isObjectRecord(response) || !("attempt" in response)) throw new Error("The exam result response was incomplete.");
      const submittedAttempt = normalizeExamAttempt(response.attempt);
      if (!submittedAttempt) throw new Error("The server returned an invalid exam result. Please retry.");
      setAttempt(submittedAttempt);
      setRetryMode("reload");
      if (submittedAttempt.passed) notifyRewardsUpdated();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not submit the exam.");
      setRetryMode("submit");
    } finally {
      setBusy(false);
    }
  };

  const retryExamAction = () => {
    if (retryMode === "save" && failedSave) {
      void saveAnswer(failedSave.question, failedSave.answer);
      return;
    }
    if (retryMode === "submit" && attempt?.state === "in_progress") {
      void submit();
      return;
    }
    if (retryMode === "certificate" && attempt?.certificateId) {
      void downloadCertificatePdf(session, attempt.certificateId).catch((downloadError: unknown) => {
        setError(downloadError instanceof Error ? downloadError.message : "Could not download your certificate.");
      });
      return;
    }
    setLoading(true);
    void Promise.all([loadAttempt(), loadEligibility()]);
  };

  const question = attempt?.questions[activeQuestion];
  const timeLabel = `${String(Math.floor(secondsLeft / 3600)).padStart(2, "0")}:${String(Math.floor((secondsLeft % 3600) / 60)).padStart(2, "0")}:${String(secondsLeft % 60).padStart(2, "0")}`;

  if (loading) return <LoadingScreen label="Checking your exam status" />;
  if (!attempt) {
    return (
      <motion.div className="exam-intro glass-card page-enter" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <button className="back-button" onClick={onBack}>← Back to course</button>
        <span className="eyebrow">FINAL EXAM ELIGIBILITY</span>
        <h1>{eligibility?.eligible ? "Your capstone is unlocked" : "Complete your remaining course progress"}</h1>
        <p>
          {eligibility?.eligible
            ? `You have completed Days 1–${LEARNING_DAYS}. Your one randomized, 90-minute attempt is ready when you are.`
            : `${eligibility?.completedDays ?? 0} of ${eligibility?.totalDays ?? LEARNING_DAYS} days complete. Finish every remaining activity to unlock the exam.`}
        </p>
        {eligibility && !eligibility.eligible && (
          <section className="exam-remaining-progress" aria-label="Remaining course progress">
            <div className="remaining-progress-summary">
              <span>{eligibility.remainingDays.length} days remaining</span>
              <strong>{eligibility.remainingProgressPercent}% course progress left</strong>
            </div>
            {eligibility.remainingDays.map((day) => (
              <div className="remaining-day" key={day.dayNumber}>
                <div><span>DAY {String(day.dayNumber).padStart(2, "0")} · {day.title}</span><strong>{day.completionPercent}%</strong></div>
                <div className="progress-track"><span style={{ width: `${day.completionPercent}%` }} /></div>
              </div>
            ))}
          </section>
        )}
        {eligibility?.eligible && (
          <>
            <div className="exam-facts">
              <span><strong>90</strong> minutes</span>
              <span><strong>100</strong> points</span>
              <span><strong>40</strong> to pass</span>
            </div>
            <p className="exam-start-note">Questions are randomized when you start. Answers autosave every 30 seconds and the server submits when time expires.</p>
          </>
        )}
        {error && <RetryNotice message={error} onRetry={retryExamAction} />}
        {eligibility?.eligible && (
          <button className="primary-button" onClick={() => void start()} disabled={busy}>
            {busy ? "Preparing your randomized exam…" : "Start my exam"}
            {!busy && <span>→</span>}
          </button>
        )}
      </motion.div>
    );
  }

  if (attempt.state === "submitted") {
    return (
      <motion.div className="exam-result glass-card page-enter" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <span className={`result-mark ${attempt.passed ? "result-pass" : "result-retry"}`}>{attempt.passed ? "✓" : "↗"}</span>
        <span className="eyebrow">EXAM COMPLETE</span>
        <h1>{attempt.passed ? "You did it." : "Keep building."}</h1>
        {attempt.passed && <div className="day-completion-celebration exam-pass-celebration" role="status"><Suspense fallback={null}><SceneSlot variant="celebration" label="Final exam achievement emblem" /></Suspense><Trophy size={18} aria-hidden="true" /><strong>Python Pro achievement unlocked!</strong></div>}
        <p className="muted">Your final result is based on server-side grading of your submitted answers.</p>
        <div className="score-display">{attempt.score ?? 0}<span> / 100 · {attempt.resultDetails?.percentage ?? attempt.score ?? 0}%</span></div>
        <div className={`notice ${attempt.passed ? "success-notice" : "neutral-notice"}`}>
          {attempt.passed ? "You passed the final examination." : "The passing score is 40 points."}
        </div>
        {attempt.resultDetails && <ExamResultReport result={attempt.resultDetails} />}
        {attempt.passed && attempt.certificateId && (
          <div className="certificate-actions">
            <button className="primary-button" onClick={() => {
              setError("");
              void downloadCertificatePdf(session, attempt.certificateId!).catch((downloadError: unknown) => {
                setError(downloadError instanceof Error ? downloadError.message : "Could not download your certificate.");
                setRetryMode("certificate");
              });
            }}>Download your PDF certificate</button>
            <a className="certificate-link" href={`/verify/${attempt.certificateId}`} target="_blank" rel="noreferrer">Public verification page</a>
          </div>
        )}
        {error && <RetryNotice message={error} onRetry={retryExamAction} />}
        <button className="secondary-button" onClick={onBack}>Return to your course</button>
      </motion.div>
    );
  }

  if (attempt.state === "grading") {
    return <LoadingScreen label="Your exam is being graded in the sandbox" />;
  }

  return (
    <motion.div className="exam-session page-enter" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      <div className="exam-session-top">
        <div><span className="eyebrow">FINAL EXAM · ONE ATTEMPT</span><h1>Stay focused. You’ve got this.</h1></div>
        <div className={`timer-pill ${secondsLeft < 300 ? "timer-warning" : ""}`}>
          <span className="timer-dot" /> {timeLabel}
        </div>
      </div>
      <div className="exam-progress-track">
        <span style={{ width: `${((activeQuestion + 1) / attempt.questions.length) * 100}%` }} />
      </div>
      <div className="exam-body">
        <nav className="question-nav glass-card" aria-label="Exam questions">
          <span className="card-kicker">QUESTIONS</span>
          <div className="question-grid">
            {attempt.questions.map((item, index) => (
              <button
                key={item.id}
                className={`question-number ${activeQuestion === index ? "selected" : ""} ${answers[item.id] ? "answered" : ""}`}
                onClick={() => setActiveQuestion(index)}
              >
                {index + 1}
              </button>
            ))}
          </div>
          <p className="question-key"><i className="key-dot answered-dot" /> Answered <i className="key-dot" /> To do</p>
        </nav>
        <section className="question-panel glass-card">
          {question && (
            <>
              <div className="question-meta">
                <span className="card-kicker">{question.category.replace("_", " ").toUpperCase()}</span>
                <span className="points-pill">{question.points} {question.points === 1 ? "point" : "points"}</span>
              </div>
              <h2>{question.prompt}</h2>
              {question.options ? (
                <div className="exam-options">
                  {question.options.map((option) => (
                    <label className={`exam-option ${answers[question.id] === option ? "option-selected" : ""}`} key={option}>
                      <input
                        type="radio"
                        name={question.id}
                        value={option}
                        checked={answers[question.id] === option}
                        onChange={() => {
                          setAnswers((current) => ({ ...current, [question.id]: option }));
                          void saveAnswer(question, option);
                        }}
                      />
                      <span className="custom-radio" />
                      <span>{option}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <textarea
                  className="code-answer"
                  placeholder="Write your Python solution here…"
                  value={answers[question.id] ?? ""}
                  onChange={(event) => {
                    const answer = event.target.value;
                    setAnswers((current) => ({ ...current, [question.id]: answer }));
                    setSavedQuestion("");
                    setDirtyAnswers((current) => ({
                      ...current,
                      [question.id]: { question, answer },
                    }));
                  }}
                  rows={12}
                  spellCheck={false}
                />
              )}
              <div className="question-controls">
                <span className="save-status">{savedQuestion === question.id ? "✓ Saved" : "Answers autosave"}</span>
                <div>
                  <button className="quiet-button" onClick={() => setActiveQuestion(Math.max(activeQuestion - 1, 0))} disabled={activeQuestion === 0}>← Previous</button>
                  {activeQuestion < attempt.questions.length - 1 ? (
                    <button className="primary-button" onClick={() => setActiveQuestion(activeQuestion + 1)}>Next question →</button>
                  ) : (
                    <button className="primary-button" onClick={() => void submit()} disabled={busy}>
                      {busy ? "Submitting…" : "Submit exam"}
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
        </section>
      </div>
      {error && <RetryNotice message={error} onRetry={retryExamAction} />}
      <p className="exam-footnote">The server controls the exam timer. Answers autosave as you work and every 30 seconds; expiry triggers server-side submission and grading.</p>
    </motion.div>
  );
}

function ExamResultReport({ result }: { result: ExamResultDetails }) {
  return (
    <div className="exam-result-report">
      <section className="result-section-card">
        <div className="section-title-row"><h2>Section marks</h2><span className="small-muted">Score by topic</span></div>
        <div className="result-section-list">
          {result.sections.map((section) => (
            <div className="result-section-row" key={section.category}>
              <div><span>{section.title}</span><strong>{section.earnedPoints}/{section.totalPoints} · {section.percentage}%</strong></div>
              <div className="progress-track"><span style={{ width: `${section.percentage}%` }} /></div>
            </div>
          ))}
        </div>
      </section>
      {result.weakAreas.length > 0 && (
        <section className="notice weak-area-notice">
          <strong>Areas to strengthen</strong>
          <ul>{result.weakAreas.map((area) => <li key={area.category}>{area.title} — {area.percentage}%</li>)}</ul>
        </section>
      )}
      <details className="exam-review-details">
        <summary>Question-by-question review ({result.review.filter((item) => item.correct).length} correct · {result.review.filter((item) => !item.correct).length} incorrect)</summary>
        <div className="exam-review-list">
          {result.review.map((item, index) => (
            <article className={`exam-review-item ${item.correct ? "review-correct" : "review-incorrect"}`} key={item.questionId}>
              <div className="exam-review-heading">
                <strong>Question {index + 1} · {item.category.replace("_", " ")}</strong>
                <span>{item.correct ? `Correct · ${item.earnedPoints}/${item.points}` : `Incorrect · 0/${item.points}`}</span>
              </div>
              <p>{item.prompt}</p>
              {item.coding ? (
                <p className="coding-result-summary">
                  Hidden tests: {item.coding.passedTests}/{item.coding.totalTests} passed · {item.coding.passed ? "solution accepted" : "solution needs work"}
                </p>
              ) : (
                <>
                  <p>Your answer: <strong>{item.submittedAnswer ?? "No answer"}</strong></p>
                  {!item.correct && <p>Correct answer: <strong>{item.correctAnswer}</strong></p>}
                </>
              )}
            </article>
          ))}
        </div>
      </details>
    </div>
  );
}

interface PlaygroundTestResult {
  actual: string;
  expected: string;
  passed: boolean;
  error?: string;
}

interface PendingPracticeSave {
  challengeId: string;
  code: string;
  testResults: PlaygroundTestResult[];
  executionStatus: "completed" | "timed_out" | "error";
}

interface PlaygroundWorkerMessage {
  type: "ready" | "started" | "result" | "error";
  results?: PlaygroundTestResult[];
  error?: string;
}

function Playground({ session, theme, onBack }: { session: Session; theme: AppTheme; onBack: () => void }) {
  const [challengeId, setChallengeId] = useState(playgroundChallenges[0].id);
  const challenge = playgroundChallenges.find((item) => item.id === challengeId) ?? playgroundChallenges[0];
  const [code, setCode] = useState(challenge.starterCode);
  const [results, setResults] = useState<PlaygroundTestResult[]>([]);
  const [running, setRunning] = useState(false);
  const [runtimeReady, setRuntimeReady] = useState(false);
  const [runtimeError, setRuntimeError] = useState("");
  const [recording, setRecording] = useState(false);
  const [recordMessage, setRecordMessage] = useState("");
  const [recordError, setRecordError] = useState("");
  const [pendingSave, setPendingSave] = useState<PendingPracticeSave | null>(null);
  const [explanationLanguage, setExplanationLanguage] = useState<ExplanationLanguage>("en");
  const [explainedErrors, setExplainedErrors] = useState<Set<number>>(new Set());
  const workerRef = useRef<Worker | null>(null);
  const runTimeoutRef = useRef<number | null>(null);
  const loadTimeoutRef = useRef<number | null>(null);
  const activeRunRef = useRef<{ challenge: typeof challenge; code: string } | null>(null);

  const savePracticeRun = useCallback(async (
    selectedChallenge: typeof challenge,
    sourceCode: string,
    testResults: PlaygroundTestResult[],
    executionStatus: "completed" | "timed_out" | "error",
  ) => {
    setRecording(true);
    setRecordError("");
    setRecordMessage("Recording this practice run…");
    const pending = {
      challengeId: selectedChallenge.id,
      code: sourceCode,
      testResults,
      executionStatus,
    } satisfies PendingPracticeSave;
    setPendingSave(pending);
    try {
      let saved: { passedTests: number; totalTests: number } | null = null;
      let lastError: unknown;
      for (let attempt = 1; attempt <= 2; attempt += 1) {
        try {
          saved = await api<{
            passedTests: number;
            totalTests: number;
          }>(session, "/practice/submissions", {
            method: "POST",
            body: JSON.stringify({
              challengeKey: selectedChallenge.id,
              code: sourceCode,
              executionStatus,
              testResults: testResults.map(({ actual, expected, error }) => ({
                actual,
                expected,
                ...(error ? { error } : {}),
              })),
            }),
          });
          break;
        } catch (error) {
          lastError = error;
          const message = error instanceof Error ? error.message : "";
          const transient = message.startsWith("Cannot reach the API server") || message.startsWith("The server had a temporary problem");
          if (attempt === 2 || !transient) break;
          await new Promise((resolve) => window.setTimeout(resolve, 350));
        }
      }
      if (!saved) throw lastError instanceof Error ? lastError : new Error("Could not save practice history.");
      setRecordMessage(`Practice run recorded · ${saved.passedTests}/${saved.totalTests} tests passed`);
      setPendingSave(null);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not record this practice run.";
      setRecordError(message);
      setRecordMessage("");
    } finally {
      setRecording(false);
    }
  }, [session]);

  const finishRun = useCallback((testResults: PlaygroundTestResult[], status: "completed" | "timed_out" | "error") => {
    if (runTimeoutRef.current !== null) window.clearTimeout(runTimeoutRef.current);
    if (loadTimeoutRef.current !== null) window.clearTimeout(loadTimeoutRef.current);
    runTimeoutRef.current = null;
    loadTimeoutRef.current = null;
    const activeRun = activeRunRef.current;
    activeRunRef.current = null;
    if (!activeRun) return;
    setResults(testResults);
    setRunning(false);
    void savePracticeRun(activeRun.challenge, activeRun.code, testResults, status);
  }, [savePracticeRun]);

  const startWorker = useCallback(() => {
    workerRef.current?.terminate();
    const worker = new Worker(new URL("./python.worker.ts", import.meta.url), { type: "module" });
    workerRef.current = worker;
    setRuntimeReady(false);
    setRuntimeError("");
    worker.onmessage = (event: MessageEvent<PlaygroundWorkerMessage>) => {
      const message = event.data;
      if (message.type === "ready") {
        if (loadTimeoutRef.current !== null) window.clearTimeout(loadTimeoutRef.current);
        loadTimeoutRef.current = null;
        setRuntimeReady(true);
      } else if (message.type === "started") {
        if (loadTimeoutRef.current !== null) window.clearTimeout(loadTimeoutRef.current);
        loadTimeoutRef.current = null;
        runTimeoutRef.current = window.setTimeout(() => {
          const activeRun = activeRunRef.current;
          worker.terminate();
          if (workerRef.current === worker) workerRef.current = null;
          setRuntimeReady(false);
          if (activeRun) {
            const timeoutResults = activeRun.challenge.testCases.map((testCase) => ({
              actual: "",
              expected: testCase.expectedOutput,
              passed: false,
              error: "Execution stopped after the five-second limit.",
            }));
            finishRun(timeoutResults, "timed_out");
          }
          startWorker();
        }, 5_000);
      } else if (message.type === "result") {
        const testResults = message.results ?? [];
        finishRun(testResults, testResults.some((result) => result.error) ? "error" : "completed");
      } else if (message.type === "error") {
        const activeRun = activeRunRef.current;
        worker.terminate();
        if (workerRef.current === worker) workerRef.current = null;
        setRuntimeReady(false);
        if (activeRun) {
          setRuntimeError(message.error ?? "Python runtime failed. Retry to restart it.");
          finishRun(activeRun.challenge.testCases.map((testCase) => ({
            actual: "",
            expected: testCase.expectedOutput,
            passed: false,
            error: message.error ?? "Python runtime failed.",
          })), "error");
        } else {
          if (loadTimeoutRef.current !== null) window.clearTimeout(loadTimeoutRef.current);
          loadTimeoutRef.current = null;
          setRuntimeError(message.error ?? "Could not load the Python runtime.");
        }
      }
    };
    worker.onerror = (event) => {
      const activeRun = activeRunRef.current;
      worker.terminate();
      if (workerRef.current === worker) workerRef.current = null;
      setRuntimeReady(false);
      if (activeRun) {
        setRuntimeError(event.message || "The Python worker failed. Retry to restart it.");
        finishRun(activeRun.challenge.testCases.map((testCase) => ({
          actual: "",
          expected: testCase.expectedOutput,
          passed: false,
          error: event.message || "The Python worker failed.",
        })), "error");
      } else {
        if (loadTimeoutRef.current !== null) window.clearTimeout(loadTimeoutRef.current);
        loadTimeoutRef.current = null;
        setRuntimeError(event.message || "Could not start the Python worker.");
      }
    };
    worker.postMessage({ type: "init" });
    loadTimeoutRef.current = window.setTimeout(() => {
      worker.terminate();
      if (workerRef.current === worker) workerRef.current = null;
      setRuntimeError("Loading Pyodide took too long. Check your connection and retry.");
    }, 60_000);
  }, [finishRun]);

  useEffect(() => {
    startWorker();
    return () => {
      if (runTimeoutRef.current !== null) window.clearTimeout(runTimeoutRef.current);
      if (loadTimeoutRef.current !== null) window.clearTimeout(loadTimeoutRef.current);
      workerRef.current?.terminate();
    };
  }, [startWorker]);

  useEffect(() => {
    setCode(challenge.starterCode);
    setResults([]);
    setRecordMessage("");
    setRecordError("");
    setPendingSave(null);
  }, [challenge]);

  const runCode = () => {
    const activeWorker = workerRef.current;
    if (!runtimeReady || !activeWorker || !code.trim()) return;
    activeRunRef.current = { challenge, code };
    setResults([]);
    setRecordMessage("");
    setRecordError("");
    setPendingSave(null);
    setRunning(true);
    activeWorker.postMessage({
      type: "run",
      code,
      testCases: challenge.testCases,
    });
  };

  const passedCount = results.filter((result) => result.passed).length;
  const updateCode = (nextCode: string) => {
    setCode(nextCode);
    setResults([]);
    setRecordMessage("");
    setRecordError("");
    setPendingSave(null);
  };
  const clearCode = () => updateCode("");
  const retrySave = () => {
    if (!pendingSave) return;
    const savedChallenge = playgroundChallenges.find((item) => item.id === pendingSave.challengeId);
    if (!savedChallenge) {
      setRecordError("This practice challenge is no longer available. Run it again to save a new result.");
      return;
    }
    void savePracticeRun(
      savedChallenge,
      pendingSave.code,
      pendingSave.testResults,
      pendingSave.executionStatus,
    );
  };

  return (
    <motion.div className="playground page-enter" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      <button className="back-button" onClick={onBack}>← Back to course</button>
      <div className="workspace-heading playground-heading">
        <span className="eyebrow">BROWSER-BASED · PYODIDE</span>
        <h1>Your Python playground</h1>
        <p>Practice challenges run in a dedicated browser worker. Code is never sent to the API for execution.</p>
      </div>
      <section className="glass-card challenge-card">
        <div className="challenge-selector">
          <label htmlFor="playground-challenge">Practice challenge</label>
          <select
            id="playground-challenge"
            value={challengeId}
            disabled={running || recording}
            onChange={(event) => setChallengeId(event.target.value)}
          >
            {playgroundChallenges.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
          </select>
        </div>
        <div className="challenge-instructions">
          <span className="eyebrow">YOUR TASK</span>
          <p>{challenge.instructions}</p>
        </div>
        <div className="visible-tests">
          <div className="section-title-row">
            <h2>Visible test cases</h2>
            <span className="small-muted">Output must match exactly</span>
          </div>
          <div className="visible-test-grid">
            {challenge.testCases.map((testCase, index) => (
              <article className="visible-test" key={`${challenge.id}-${index}`}>
                <strong>Test {index + 1}</strong>
                <span>Input</span><code>{testCase.stdin || "(no input)"}</code>
                <span>Expected output</span><code>{testCase.expectedOutput || "(no output)"}</code>
              </article>
            ))}
          </div>
        </div>
      </section>
      <div className="playground-grid">
        <section className="glass-card playground-editor">
          <div className="editor-title">
            <span><i className="live-dot" /> main.py</span>
            <span>{runtimeReady ? "Python 3 · Web Worker" : "Loading Python runtime…"}</span>
          </div>
          <Suspense fallback={<div className="editor-loading">Loading editor…</div>}>
            <ResilientEditor
              height="430px"
              language="python"
              theme={getPythonMonacoTheme(theme)}
              beforeMount={registerPythonMonacoThemes}
              value={code}
              onChange={(value) => updateCode(value ?? "")}
              options={{ minimap: { enabled: false }, fontSize: 14, scrollBeyondLastLine: false, padding: { top: 18 } }}
            />
          </Suspense>
          <div className="playground-controls">
            <button className="secondary-button" disabled={running || recording} onClick={clearCode}>Clear</button>
            <button className="secondary-button" disabled={running || recording} onClick={() => updateCode(challenge.starterCode)}>Reset</button>
            <button className="secondary-button" disabled={running || recording} onClick={() => updateCode(challenge.sampleCode)}>Sample code</button>
            <button
              className="primary-button"
              disabled={running || recording || !runtimeReady || !code.trim()}
              onClick={runCode}
            >
              {running ? "Running…" : recording ? "Recording…" : !runtimeReady ? "Loading Python…" : "▶  Run tests"}
            </button>
          </div>
          {runtimeError && (
            <div className="notice error-notice playground-notice" role="alert">
              {runtimeError} <button className="quiet-button" onClick={startWorker}>Retry</button>
            </div>
          )}
        </section>
        <section className="glass-card output-panel">
          <div className="editor-title">
            <span>TEST RESULTS</span>
            <span className={results.length > 0 && passedCount === results.length ? "output-indicator" : "output-status"}>
              {running ? "● RUNNING" : results.length ? `${passedCount}/${results.length} PASSED` : "● READY"}
            </span>
          </div>
          {results.length === 0 && !running ? (
            <div className="empty-output">Run your solution to see each test result here.</div>
          ) : (
            <div className="test-result-list" aria-live="polite">
              {results.map((result, index) => (
                <article className={`test-result ${result.passed ? "test-passed" : "test-failed"}`} key={index}>
                  <div className="test-result-heading">
                    <strong>Test {index + 1}</strong>
                    <span>{result.passed ? "PASSED" : result.error ? "ERROR" : "FAILED"}</span>
                  </div>
                  {result.error && <pre className="test-error">{result.error}</pre>}
                  {result.error && (
                    <>
                      <button className="text-action" onClick={() => setExplainedErrors((current) => new Set(current).add(index))}>
                        Explain this error
                      </button>
                      {explainedErrors.has(index) && <p className="error-explanation">{explainPythonError(result.error, explanationLanguage)}</p>}
                    </>
                  )}
                  <span>Expected</span><pre>{result.expected || "(no output)"}</pre>
                  <span>Actual</span><pre>{result.actual || "(no output)"}</pre>
                </article>
              ))}
            </div>
          )}
          {running && <p className="execution-hint">Runs are stopped automatically after five seconds.</p>}
          {results.some((result) => result.error) && (
            <label className="error-language-toggle">Explanation language
              <select value={explanationLanguage} onChange={(event) => setExplanationLanguage(event.target.value as ExplanationLanguage)}>
                <option value="en">English</option><option value="hi">Hinglish</option>
              </select>
            </label>
          )}
          {recordMessage && <p className="record-status" role="status">{recordMessage}</p>}
          {recordError && (
            <p className="record-error" role="alert">
              Run completed, but could not be saved: {recordError}
              {pendingSave && <button className="quiet-button" disabled={recording} onClick={retrySave}>Retry save</button>}
            </p>
          )}
          <div className="output-note">Practice results are saved for your history only and never affect course completion. Exam code is graded separately by the sandbox service.</div>
        </section>
      </div>
    </motion.div>
  );
}

export default App;
