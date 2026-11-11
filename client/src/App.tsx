import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { CSSProperties, FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import type {
  CourseDay,
  CourseDayDetail,
  ExamAttempt,
  ExamQuestion,
  ExamResultDetails,
} from "@python-mastery/contracts";
import { playgroundChallenges } from "./data/playground";
import { api, apiBlob } from "./lib/api";
import { supabase, supabaseConfigured } from "./lib/supabase";
import CertificateVerification from "./CertificateVerification";
import AdminPanel from "./AdminPanel";

type Screen = "dashboard" | "roadmap" | "day" | "exam" | "playground" | "admin";
type AuthView = "landing" | "login" | "signup";
const Editor = lazy(() => import("@monaco-editor/react"));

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

interface AssessmentQuestion {
  id: string;
  position: number;
  prompt: string;
  options: string[];
  points: number;
  difficulty: "easy" | "medium" | "hard";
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
  review: AssessmentReview[];
}

interface Assessment {
  id: string;
  type: "quiz" | "day_test";
  title: string;
  passPercent: number;
  questions: AssessmentQuestion[];
}

function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [passwordRecovery, setPasswordRecovery] = useState(false);
  const [sessionError, setSessionError] = useState("");
  const [screen, setScreen] = useState<Screen>("dashboard");
  const [authView, setAuthView] = useState<AuthView>("landing");
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const learningSessionId = useRef<string | null>(null);
  const verificationMatch = window.location.pathname.match(/^\/verify\/([A-Fa-f0-9]{24})\/?$/);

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
      return;
    }
    let active = true;
    void api<{ isAdmin: boolean }>(session, "/admin/session")
      .then((result) => { if (active) setIsAdmin(result.isAdmin); })
      .catch(() => { if (active) setIsAdmin(false); });
    return () => { active = false; };
  }, [session]);

  useEffect(() => {
    if (!session) {
      learningSessionId.current = null;
      return;
    }

    const storageKey = `python-mastery-learning-session:${session.user.id}`;
    if (!learningSessionId.current) {
      try {
        learningSessionId.current = sessionStorage.getItem(storageKey) ?? crypto.randomUUID();
        sessionStorage.setItem(storageKey, learningSessionId.current);
      } catch (error) {
        console.error("Could not persist the learning session identifier", error);
        learningSessionId.current = crypto.randomUUID();
      }
    }
    const sessionId = learningSessionId.current;
    const heartbeat = () => {
      if (document.visibilityState !== "visible") return;
      void api(session, "/learning-time/heartbeat", {
        method: "POST",
        body: JSON.stringify({
          sessionId,
          dayNumber: screen === "day" ? selectedDay : null,
        }),
      }).catch((error: unknown) => {
        console.error("Could not record active learning time", error);
        setSessionError("Learning time could not be recorded. Please check your connection and try again.");
      });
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
      ? <LandingPage onLogin={() => setAuthView("login")} onSignup={() => setAuthView("signup")} />
      : <SetupNotice onBack={() => setAuthView("landing")} />;
  }
  if (authLoading) {
    return <LoadingScreen label="Preparing your workspace" />;
  }
  if (passwordRecovery) {
    return <PasswordRecoveryScreen onComplete={() => setPasswordRecovery(false)} />;
  }
  if (!session) {
    return authView === "landing"
      ? <LandingPage onLogin={() => setAuthView("login")} onSignup={() => setAuthView("signup")} />
      : (
        <AuthScreen
          key={authView}
          initialMode={authView}
          onBack={() => setAuthView("landing")}
          onSwitchMode={(mode) => setAuthView(mode)}
        />
      );
  }

  const openDay = (dayNumber: number) => {
    setSelectedDay(dayNumber);
    setScreen("day");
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
          {isAdmin && <button className={screen === "admin" ? "nav-link nav-link-active" : "nav-link"} onClick={() => setScreen("admin")}>Admin</button>}
        </nav>
        <div className="topbar-right">
          <span className="signed-in">{session.user.email}</span>
          <button
            className="quiet-button"
            onClick={() => void signOut()}
          >
            Sign out
          </button>
        </div>
      </header>
      {sessionError && (
        <div className="main-content"><div className="notice error-notice" role="alert">{sessionError}</div></div>
      )}
      <main className="main-content">
        <AnimatePresence mode="wait">
          {screen === "dashboard" && (
            <Dashboard
              key="dashboard"
              session={session}
              onOpenDay={openDay}
              onOpenRoadmap={() => setScreen("roadmap")}
              onOpenExam={() => setScreen("exam")}
              onOpenPlayground={() => setScreen("playground")}
            />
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
              dayNumber={selectedDay}
              onBack={returnHome}
            />
          )}
          {screen === "exam" && (
            <ExamWorkspace key="exam" session={session} onBack={returnHome} />
          )}
          {screen === "playground" && (
            <Playground key="playground" session={session} onBack={returnHome} />
          )}
          {screen === "admin" && isAdmin && (
            <AdminPanel key="admin" session={session} onBack={returnHome} />
          )}
        </AnimatePresence>
      </main>
      <footer className="site-footer">
        <span>One focused step at a time.</span>
        <span>Built for curious minds <span className="footer-spark">✦</span></span>
      </footer>
    </div>
  );
}

function LandingPage({ onLogin, onSignup }: { onLogin: () => void; onSignup: () => void }) {
  return (
    <div className="public-shell">
      <header className="topbar public-topbar">
        <a className="brand" href="/" aria-label="Python Mastery home">
          <span className="brand-mark">Py</span>
          <span>python<span className="brand-light">mastery</span></span>
        </a>
        <nav className="public-nav" aria-label="Public navigation">
          <a href="#how-it-works">How it works</a>
          <button className="quiet-button" onClick={onLogin}>Log in</button>
          <button className="primary-button compact" onClick={onSignup}>Start learning <span>→</span></button>
        </nav>
      </header>
      <main>
        <section className="landing-hero">
          <div className="landing-copy">
            <span className="eyebrow"><i className="proof-dot blue" /> YOUR 15-DAY PYTHON JOURNEY</span>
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
            <div className="landing-orbit orbit-outer" />
            <div className="landing-orbit orbit-inner" />
            <div className="landing-code-card glass-card">
              <div className="code-card-top"><span /><span /><span /><small>your_first_program.py</small></div>
              <pre><code><i>01</i> <b>def</b> greet(learner):{"\n"}<i>02</i>     <b>return</b> <em>f"Hello, {"{"}learner{"}"}!"</em>{"\n\n"}<i>04</i> <b>print</b>(greet(<em>"you"</em>)){"\n"}<i>05</i> <strong>→ Hello, you!</strong></code></pre>
              <div className="code-card-status"><span>✓</span> First step complete <b>01 / 15</b></div>
            </div>
            <div className="landing-float float-one"><span>✦</span> Learn by doing</div>
            <div className="landing-float float-two"><span>↗</span> One day at a time</div>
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
            <article className="glass-card feature-card"><span className="feature-icon feature-mint">↗</span><h3>Earn every unlock</h3><p>Complete each day’s learning, coding, quiz, and test to unlock what comes next.</p></article>
          </div>
          <div className="landing-bottom-cta glass-card">
            <div><span className="card-kicker">YOUR NEXT CHAPTER STARTS HERE</span><h2>Ready to think in Python?</h2></div>
            <button className="primary-button" onClick={onSignup}>Create your free account <span>→</span></button>
          </div>
        </section>
      </main>
      <footer className="site-footer"><span>One focused step at a time.</span><span>Built for curious minds <span className="footer-spark">✦</span></span></footer>
    </div>
  );
}

function SetupNotice({ onBack }: { onBack: () => void }) {
  return (
    <main className="setup-screen">
      <div className="setup-card glass-card">
        <span className="eyebrow">LOCAL SETUP</span>
        <h1>Connect your learning space</h1>
        <p>
          Add your Supabase project URL and public anon key to <code>client/.env</code>,
          then restart the development server.
        </p>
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

function AuthScreen({
  initialMode,
  onBack,
  onSwitchMode,
}: {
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
      setError(submitError instanceof Error ? submitError.message : "Sign-in failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="auth-layout">
      <section className="auth-story">
        <button className="back-button auth-back" onClick={onBack}>← Python Mastery</button>
        <span className="eyebrow">15 DAYS · ONE NEW SUPERPOWER</span>
        <h1>Think in Python.<br /><span>Build with confidence.</span></h1>
        <p>A guided path from your first line of code to solving real problems.</p>
        <div className="auth-proof">
          <span><i className="proof-dot blue" /> Learn at your own pace</span>
          <span><i className="proof-dot violet" /> Practice in a safe sandbox</span>
          <span><i className="proof-dot mint" /> Prove what you know</span>
        </div>
        <div className="story-glow" aria-hidden="true" />
      </section>
      <motion.section
        className="auth-card glass-card"
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
      >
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

function PasswordRecoveryScreen({ onComplete }: { onComplete: () => void }) {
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
      setError(updateError instanceof Error ? updateError.message : "Could not update your password.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="setup-screen">
      <form className="auth-card glass-card form-stack" onSubmit={(event) => void submit(event)}>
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
}: {
  session: Session;
  onOpenDay: (day: number) => void;
  onOpenRoadmap: () => void;
  onOpenExam: () => void;
  onOpenPlayground: () => void;
}) {
  const [days, setDays] = useState<CourseDay[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const [roadmap, dashboardStats] = await Promise.all([
        api<{ days: CourseDay[] }>(session, "/roadmap"),
        api<DashboardStats>(session, "/dashboard"),
      ]);
      setDays(roadmap.days);
      setStats(dashboardStats);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load your dashboard.");
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => { void load(); }, [load]);

  const currentDay = stats?.currentDay === null || stats?.currentDay === undefined
    ? undefined
    : days.find((day) => day.dayNumber === stats.currentDay);
  const displayName = session.user.email?.split("@")[0] ?? "learner";

  return (
    <motion.div className="page-enter" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      <section className="welcome-row">
        <div>
          <span className="eyebrow">YOUR LEARNING SPACE</span>
          <h1>Welcome back, <span>{displayName}.</span></h1>
          <p>Your progress is built from the work you’ve actually completed.</p>
        </div>
        <div className="dashboard-actions">
          <button className="secondary-button" onClick={onOpenRoadmap}>View roadmap <span>↗</span></button>
          <button className="secondary-button" onClick={onOpenPlayground}>
            <span className="terminal-icon">&gt;_</span> Open playground
          </button>
        </div>
      </section>

      {error && <div className="notice error-notice" role="alert">{error}</div>}
      {loading ? (
        <div className="empty-state"><div className="loading-orb small-orb" /><p>Gathering your learning stats…</p></div>
      ) : stats && (
        <>
          <section className="dashboard-hero-grid">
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
                    <p>You’ve completed the 14-day learning path. Take the capstone when you’re ready.</p>
                    <button className="primary-button" onClick={onOpenExam}>Open final exam <span>→</span></button>
                  </>
                ) : stats.completedDays === 14 ? (
                  <>
                    <h2>All 14 days <span>complete.</span></h2>
                    <p>{stats.examStatus === "passed" ? "You passed the final exam. Your achievement is recorded." : "Your course progress is complete."}</p>
                  </>
                ) : (
                  <>
                    <h2>Your next lesson is <span>on its way.</span></h2>
                    <p>There isn’t a published unlocked day to continue yet. Your saved progress remains here.</p>
                  </>
                )}
              </div>
              <div className="dashboard-progress-ring" style={{ "--progress": `${stats.courseProgressPercent}%` } as CSSProperties}>
                <div><strong>{stats.courseProgressPercent}%</strong><span>overall</span></div>
              </div>
              <div className="current-day-progress">
                <div className="progress-track"><motion.span initial={{ width: 0 }} animate={{ width: `${stats.courseProgressPercent}%` }} /></div>
                <span>{stats.completedDays} of 14 days complete</span>
              </div>
            </article>
            <ExamStatusCard
              session={session}
              status={stats.examStatus}
              score={stats.examScore}
              certificateId={stats.certificateId}
              onOpenExam={onOpenExam}
            />
          </section>

          <section className="dashboard-stat-grid" aria-label="Learning statistics">
            <StatCard icon="✦" label="Current streak" value={`${stats.streakDays}`} unit={stats.streakDays === 1 ? "day" : "days"} detail={`Longest: ${stats.longestStreakDays} days`} tone="violet" />
            <StatCard icon="&gt;_" label="Problems solved" value={`${stats.problemsSolved}`} unit="passed" detail="Unique challenges passed" tone="blue" />
            <StatCard icon="◎" label="Quiz average" value={stats.quizAveragePercent === null ? "—" : `${stats.quizAveragePercent}%`} unit="" detail={stats.quizAttempts === 0 ? "No quiz attempts yet" : `${stats.quizAttempts} attempts`} tone="mint" />
            <StatCard icon="◷" label="Learning time" value={formatLearningTime(stats.learningTimeSeconds)} unit="" detail="Visible app time across sessions" tone="blue" />
          </section>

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
        </>
      )}
    </motion.div>
  );
}

function StatCard({
  icon,
  label,
  value,
  unit,
  detail,
  tone,
}: {
  icon: string;
  label: string;
  value: string;
  unit: string;
  detail: string;
  tone: "violet" | "blue" | "mint";
}) {
  return (
    <article className="glass-card stat-card">
      <div className={`stat-icon stat-${tone}`} aria-hidden="true">{icon}</div>
      <span className="stat-label">{label}</span>
      <div className="stat-value">{value}<span>{unit}</span></div>
      <span className="stat-detail">{detail}</span>
    </article>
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
          : "Complete all 14 days to reveal it.";
  return (
    <article className={`glass-card exam-status-card ${status === "passed" ? "exam-status-passed" : ""}`}>
      <span className="card-kicker">CAPSTONE · 100 POINTS</span>
      <span className="exam-status-icon">{status === "passed" ? "✓" : examAvailable ? "✦" : "⌑"}</span>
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
  const [days, setDays] = useState<CourseDay[]>([]);
  const [examAvailable, setExamAvailable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void api<{ days: CourseDay[]; examAvailable?: true }>(session, "/roadmap")
      .then((response) => {
        if (!active) return;
        setDays(response.days);
        setExamAvailable(response.examAvailable === true);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(loadError instanceof Error ? loadError.message : "Could not load the roadmap.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [session]);

  const completedDays = days.filter((day) => day.completionPercent === 100).length;
  return (
    <motion.div className="page-enter roadmap-page" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      <button className="back-button" onClick={onBack}>← Dashboard</button>
      <header className="roadmap-header">
        <span className="eyebrow">THE 15-DAY PATH</span>
        <h1>Every day moves you <span>forward.</span></h1>
        <p>Complete each day’s real learning activities to unlock the next step.</p>
        {!loading && days.length > 0 && (
          <div className="roadmap-overall">
            <div className="progress-track"><motion.span initial={{ width: 0 }} animate={{ width: `${Math.round(completedDays / 14 * 100)}%` }} /></div>
            <strong>{completedDays}<span> / 14 days complete</span></strong>
          </div>
        )}
      </header>
      {error && <div className="notice error-notice" role="alert">{error}</div>}
      {loading ? (
        <div className="empty-state"><div className="loading-orb small-orb" /><p>Loading your roadmap…</p></div>
      ) : days.length === 0 ? (
        <div className="glass-card empty-course">
          <div className="empty-icon">✧</div><h3>Your roadmap is being prepared</h3>
          <p>Published learning days will appear here with their live progress and unlock status.</p>
        </div>
      ) : (
        <div className="roadmap-list">
          <div className="roadmap-connector" aria-hidden="true" />
          {days.map((day) => (
            <motion.button
              type="button"
              key={day.dayNumber}
              className={`roadmap-day glass-card ${day.unlocked ? "roadmap-day-open" : "roadmap-day-locked"} ${day.completionPercent === 100 ? "roadmap-day-done" : ""}`}
              onClick={() => day.unlocked && onOpenDay(day.dayNumber)}
              disabled={!day.unlocked}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(day.dayNumber * 0.025, 0.35) }}
            >
              <span className="roadmap-day-marker">
                {day.completionPercent === 100 ? "✓" : day.unlocked ? String(day.dayNumber).padStart(2, "0") : <LockIcon />}
              </span>
              <span className="roadmap-day-content">
                <span className="roadmap-day-topline"><span>DAY {String(day.dayNumber).padStart(2, "0")}</span><b>{day.completionPercent === 100 ? "COMPLETE" : day.unlocked ? "UNLOCKED" : "LOCKED"}</b></span>
                <strong>{day.title}</strong>
                <span className="roadmap-day-summary">{day.summary.split("\n\nLearning objectives:")[0]}</span>
                <span className="mini-progress"><motion.span initial={{ width: 0 }} animate={{ width: `${day.completionPercent}%` }} transition={{ duration: 0.6 }} /></span>
              </span>
              <span className="roadmap-day-percent">{day.completionPercent}%</span>
            </motion.button>
          ))}
          {examAvailable && (
            <motion.button type="button" className="roadmap-day roadmap-final glass-card" onClick={onOpenExam} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
              <span className="roadmap-day-marker">✦</span>
              <span className="roadmap-day-content">
                <span className="roadmap-day-topline"><span>DAY 15 · CAPSTONE</span><b>UNLOCKED</b></span>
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
  number,
  label,
  title,
  children,
}: {
  number: string;
  label: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="learning-section glass-card">
      <div className="learning-section-heading">
        <span className="learning-section-number">{number}</span>
        <div><span className="card-kicker">{label}</span><h2>{title}</h2></div>
      </div>
      {children}
    </section>
  );
}

function TheoryBody({ body }: { body: string }) {
  const [explanation, example] = body.split("\n\nExample:\n");
  return (
    <div className="theory-body">
      <p className="lesson-copy">{explanation}</p>
      {example !== undefined && <pre className="theory-example"><code>{example}</code></pre>}
    </div>
  );
}

function getDayOverview(summary: string) {
  return summary.split("\n\nLearning objectives:\n")[0] ?? summary;
}

function getLearningObjectives(summary: string) {
  const section = summary.split("Learning objectives:\n")[1] ?? "";
  return section.split("\n").map((line) => line.replace(/^- /, "").trim()).filter(Boolean);
}

function getPracticeQuestions(sectionBody: string | undefined) {
  const practice = sectionBody?.match(/\n\nPractice questions:\n([\s\S]*)$/)?.[1] ?? "";
  return practice.split("\n").flatMap((line) => {
    const match = line.match(/^\d+\.\s*(.+)$/);
    return match ? [match[1]] : [];
  });
}

function getTheoryBody(sectionBody: string) {
  return sectionBody.replace(/\n\nPractice questions:\n[\s\S]*$/, "");
}

function DayWorkspace({
  session,
  dayNumber,
  onBack,
}: {
  session: Session;
  dayNumber: number;
  onBack: () => void;
}) {
  const [day, setDay] = useState<CourseDayDetail | null>(null);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const hasLoadedRef = useRef(false);

  const load = useCallback(async () => {
    if (!hasLoadedRef.current) setLoading(true);
    setError("");
    try {
      const [detail, assessmentResult] = await Promise.all([
        api<CourseDayDetail & { requirementCount: number }>(session, `/day/${dayNumber}`),
        api<{ assessments: Assessment[] }>(session, `/day/${dayNumber}/assessments`),
      ]);
      setDay(detail);
      setAssessments(assessmentResult.assessments);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not open this day.");
    } finally {
      hasLoadedRef.current = true;
      setLoading(false);
    }
  }, [dayNumber, session]);

  useEffect(() => { void load(); }, [load]);

  if (loading) return <LoadingScreen label={`Opening Day ${dayNumber}`} />;
  if (error) {
    return (
      <div className="workspace-error">
        <button className="back-button" onClick={onBack}>← Back to course</button>
        <div className="notice error-notice" role="alert">{error}</div>
      </div>
    );
  }
  if (!day) return null;
  const objectives = getLearningObjectives(day.summary);
  const practiceQuestions = getPracticeQuestions(day.sections.at(-1)?.body);
  const quickQuiz = assessments.filter((assessment) => assessment.type === "quiz");
  const completionTest = assessments.filter((assessment) => assessment.type === "day_test");

  const markRead = async (sectionId: string) => {
    try {
      await api(session, "/progress/section", {
        method: "POST",
        body: JSON.stringify({ sectionId }),
      });
      await load();
    } catch (markError) {
      setError(markError instanceof Error ? markError.message : "Could not save your progress.");
    }
  };

  return (
    <motion.div className="page-enter workspace" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      <button className="back-button" onClick={onBack}>← Back to dashboard</button>
      <div className="workspace-heading">
        <span className="eyebrow">DAY {String(day.dayNumber).padStart(2, "0")}</span>
        <h1>{day.title}</h1>
        <p>{getDayOverview(day.summary)}</p>
        <div className="day-progress-line">
          <span>Daily progress</span>
          <div className="progress-track"><span style={{ width: `${day.completionPercent}%` }} /></div>
          <strong>{day.completionPercent}%</strong>
        </div>
      </div>
      {error && <div className="notice error-notice" role="alert">{error}</div>}
      <div className="learning-layout">
        <section className="lesson-column">
          <LearningSection number="01" label="TODAY AT A GLANCE" title="Your learning focus">
            <p className="learning-section-copy">{getDayOverview(day.summary)}</p>
            <div className="daily-focus-chips"><span>{day.sections.length} theory sections</span><span>{day.exercises.length} coding challenges</span><span>{assessments.length} assessments</span></div>
          </LearningSection>
          <LearningSection number="02" label="LEARNING OBJECTIVES" title="By the end of today, you can…">
            {objectives.length ? (
              <ul className="objective-list">{objectives.map((objective) => <li key={objective}><span>✓</span>{objective}</li>)}</ul>
            ) : <p className="learning-section-copy">Learning objectives will be added with this lesson.</p>}
          </LearningSection>
          {day.sections.slice(0, 3).map((section, index) => (
            <LearningSection
              key={section.id}
              number={String(index + 3).padStart(2, "0")}
              label={index === 2 ? "REAL-WORLD APPLICATION" : "CORE CONCEPT"}
              title={section.title}
            >
              <TheoryBody body={getTheoryBody(section.body)} />
              <button
                className={section.read ? "complete-button" : "text-action"}
                onClick={() => void markRead(section.id)}
                disabled={section.read}
              >
                {section.read ? "✓ Section read" : "Mark section as read"}
              </button>
            </LearningSection>
          ))}
          {day.sections.length === 0 && (
            <LearningSection number="03" label="CORE CONCEPTS" title="Lesson content">
              <p className="learning-section-copy">This day’s theory sections are not published yet.</p>
            </LearningSection>
          )}
          <LearningSection number="06" label="REFLECTION & RECALL" title="Practice questions">
            {practiceQuestions.length ? (
              <ol className="practice-question-list">{practiceQuestions.map((question, index) => <li key={`${index}-${question}`}>{question}</li>)}</ol>
            ) : <p className="learning-section-copy">Practice prompts are not published for this day yet.</p>}
          </LearningSection>
          <LearningSection number="07" label="HANDS-ON PRACTICE" title="Coding challenges">
            {day.exercises.length === 0
              ? <p className="learning-section-copy">Coding challenges are not published for this day yet.</p>
              : day.exercises.map((exercise) => <ExerciseCard key={exercise.id} session={session} exercise={exercise} onRefresh={load} />)}
          </LearningSection>
        </section>
        <aside className="assessment-column">
          <LearningSection number="08" label="KNOWLEDGE CHECK" title="Quick quiz">
            {quickQuiz.length
              ? quickQuiz.map((assessment) => <AssessmentCard key={assessment.id} session={session} assessment={assessment} onRefresh={load} />)
              : <p className="learning-section-copy">The quiz will appear here when it is published.</p>}
          </LearningSection>
          <LearningSection number="09" label="DAY COMPLETION TEST" title="Show what you know">
            {completionTest.length
              ? completionTest.map((assessment) => <AssessmentCard key={assessment.id} session={session} assessment={assessment} onRefresh={load} />)
              : <p className="learning-section-copy">The completion test will appear here when it is published.</p>}
          </LearningSection>
          <LearningSection number="10" label="YOUR PROGRESS" title="One step at a time">
            <div className="day-progress-summary">
              <div className="progress-ring" style={{ "--progress": `${day.completionPercent}%` } as CSSProperties}><span>{day.completionPercent}%</span></div>
              <p>{day.completionPercent === 100 ? "All published activities for this day are complete." : "Progress updates when you finish real learning activities."}</p>
            </div>
            <div className="progress-track"><motion.span initial={{ width: 0 }} animate={{ width: `${day.completionPercent}%` }} /></div>
            <button className="secondary-button roadmap-return" onClick={onBack}>Return to dashboard <span>→</span></button>
          </LearningSection>
        </aside>
      </div>
    </motion.div>
  );
}

function ExerciseCard({
  session,
  exercise,
  onRefresh,
}: {
  session: Session;
  exercise: CourseDayDetail["exercises"][number];
  onRefresh: () => Promise<void>;
}) {
  const [code, setCode] = useState(exercise.starterCode);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const result = await api<{ passed: boolean }>(
        session,
        "/progress/coding",
        { method: "POST", body: JSON.stringify({ codingProblemId: exercise.id, code }) },
      );
      setStatus(result.passed ? "All hidden tests passed." : "Some tests did not pass. Adjust your solution and try again.");
      if (result.passed) await onRefresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "The code could not be graded.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="glass-card exercise-card">
      <div className="exercise-heading">
        <div><span className="card-kicker">CHALLENGE {String(exercise.position).padStart(2, "0")}</span><h3>{exercise.title}</h3></div>
        {exercise.passed && <span className="passed-pill">✓ Passed</span>}
      </div>
      <p className="exercise-prompt">{exercise.prompt}</p>
      <div className="editor-frame">
        <Suspense fallback={<div className="editor-loading">Loading editor…</div>}>
          <Editor
            height="220px"
            language="python"
            theme="vs-dark"
            value={code}
            onChange={(value) => setCode(value ?? "")}
            options={{ minimap: { enabled: false }, fontSize: 13, scrollBeyondLastLine: false, padding: { top: 14 } }}
          />
        </Suspense>
      </div>
      {error && <div className="notice error-notice">{error}</div>}
      {status && <div className={`notice ${status.startsWith("All") ? "success-notice" : "neutral-notice"}`} role="status">{status}</div>}
      <button className="primary-button submit-code" onClick={() => void submit()} disabled={busy || exercise.passed}>
        {busy ? "Running in the sandbox…" : exercise.passed ? "Exercise passed" : "Run hidden tests"}
        {!busy && !exercise.passed && <span>→</span>}
      </button>
    </article>
  );
}

function AssessmentCard({
  session,
  assessment,
  onRefresh,
}: {
  session: Session;
  assessment: Assessment;
  onRefresh: () => Promise<void>;
}) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<Record<string, AssessmentReview>>({});
  const [result, setResult] = useState<AssessmentAttemptResult | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [checkingQuestion, setCheckingQuestion] = useState<string | null>(null);

  const checkAnswer = async (question: AssessmentQuestion, answer: string) => {
    setCheckingQuestion(question.id);
    setError("");
    setAnswers((current) => ({ ...current, [question.id]: answer }));
    try {
      const response = await api<AssessmentReview>(
        session,
        "/progress/quiz/answer",
        {
          method: "POST",
          body: JSON.stringify({ quizId: assessment.id, questionId: question.id, answer }),
        },
      );
      setFeedback((current) => ({ ...current, [question.id]: response }));
    } catch (checkError) {
      setAnswers((current) => {
        const next = { ...current };
        delete next[question.id];
        return next;
      });
      setError(checkError instanceof Error ? checkError.message : "Could not check this answer.");
    } finally {
      setCheckingQuestion(null);
    }
  };

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      const response = await api<AssessmentAttemptResult>(
        session,
        "/progress/quiz",
        { method: "POST", body: JSON.stringify({ quizId: assessment.id, answers }) },
      );
      setResult(response);
      if (response.passed) await onRefresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not submit this assessment.");
    } finally {
      setBusy(false);
    }
  };

  const retake = () => {
    setAnswers({});
    setFeedback({});
    setResult(null);
    setError("");
  };
  const answeredCount = Object.keys(feedback).length;
  const totalPoints = assessment.questions.reduce((total, question) => total + question.points, 0);
  const earnedPoints = assessment.questions.reduce(
    (total, question) => total + (feedback[question.id]?.correct ? question.points : 0),
    0,
  );
  const provisionalScore = totalPoints ? Math.floor((earnedPoints * 100) / totalPoints) : 0;
  const allAnswered = assessment.questions.length > 0 && answeredCount === assessment.questions.length;

  return (
    <article className="glass-card assessment-card">
      <span className="card-kicker">{assessment.type === "quiz" ? "QUICK QUIZ" : "DAY TEST"}</span>
      <h3>{assessment.title}</h3>
      <p className="muted">{assessment.questions.length} questions · Pass mark: {assessment.passPercent}% · Answer each question for instant feedback.</p>
      {assessment.questions.map((question) => (
        <fieldset className="assessment-question" key={question.id}>
          <legend><span className="assessment-question-prompt">{question.position}. {question.prompt}</span><span className={`difficulty-pill difficulty-${question.difficulty}`}>{question.difficulty}</span></legend>
          {question.options.map((option) => (
            <label
              className={[
                "option-row",
                feedback[question.id]?.correctAnswer === option ? "option-correct" : "",
                answers[question.id] === option && feedback[question.id] && !feedback[question.id].correct ? "option-incorrect" : "",
              ].filter(Boolean).join(" ")}
              key={option}
            >
              <input
                type="radio"
                name={question.id}
                value={option}
                checked={answers[question.id] === option}
                onChange={() => void checkAnswer(question, option)}
                disabled={Boolean(feedback[question.id]) || checkingQuestion !== null || Boolean(result)}
              />
              <span>{option}</span>
            </label>
          ))}
          {checkingQuestion === question.id && <p className="answer-checking" role="status">Checking your answer…</p>}
          {feedback[question.id] && (
            <div className={`notice ${feedback[question.id].correct ? "success-notice" : "neutral-notice"} answer-feedback`} role="status">
              <strong>
                {feedback[question.id].correct
                  ? "Correct"
                  : `Not quite — correct answer: ${feedback[question.id].correctAnswer}`}
              </strong>
              <p>{feedback[question.id].explanation}</p>
            </div>
          )}
        </fieldset>
      ))}
      {error && <div className="notice error-notice" role="alert">{error}</div>}
      {result && (
        <div className={`notice ${result.passed ? "success-notice" : "neutral-notice"}`} role="status">
          Server score: {result.scorePercent}% — {result.passed ? "passed" : `not passed (need ${result.passPercent}%)`}.
          {result.passed ? " This quiz is recorded as passed." : " Retake to try again."}
        </div>
      )}
      {!result && (
        <>
          <div className="quiz-score-preview" aria-live="polite">
            {answeredCount}/{assessment.questions.length} answered
            {answeredCount > 0 && <> · Provisional score: <strong>{provisionalScore}%</strong></>}
          </div>
          <button className="secondary-button compact" onClick={() => void submit()} disabled={busy || checkingQuestion !== null || !allAnswered}>
            {busy ? "Recording score…" : allAnswered ? "Finish quiz" : "Answer every question to finish"}
          </button>
        </>
      )}
      {result && (
        <button className="secondary-button compact" onClick={retake} disabled={busy}>
          Retake quiz
        </button>
      )}
    </article>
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
  const dirtyAnswersRef = useRef(dirtyAnswers);

  const loadAttempt = useCallback(async () => {
    try {
      const current = await api<{ attempt: ExamAttempt | null }>(session, "/exams/final/current");
      setAttempt(current.attempt);
      if (current.attempt) setAnswers(current.attempt.savedAnswers);
      setError("");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load the exam.");
    } finally {
      setLoading(false);
    }
  }, [session]);

  const loadEligibility = useCallback(async () => {
    try {
      const status = await api<{
        eligible: boolean;
        completedDays: number;
        totalDays: number;
        remainingProgressPercent: number;
        remainingDays: Array<{ dayNumber: number; title: string; completionPercent: number }>;
      }>(session, "/exams/final/eligibility");
      setEligibility(status);
    } catch (eligibilityError) {
      setError(eligibilityError instanceof Error ? eligibilityError.message : "Could not check exam eligibility.");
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
      setDirtyAnswers((current) => {
        if (current[question.id]?.answer !== answer) return current;
        return Object.fromEntries(Object.entries(current).filter(([id]) => id !== question.id));
      });
      return true;
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not autosave your answer.");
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
      const newAttempt = await api<ExamAttempt>(session, "/exams/final/start", { method: "POST" });
      setAttempt(newAttempt);
      setAnswers(newAttempt.savedAnswers);
    } catch (startError) {
      setError(startError instanceof Error ? startError.message : "Could not start the exam.");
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
      const response = await api<{ attempt: ExamAttempt }>(
        session,
        `/exams/final/${attempt.id}/submit`,
        { method: "POST" },
      );
      setAttempt(response.attempt);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not submit the exam.");
    } finally {
      setBusy(false);
    }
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
            ? "You have completed Days 1–14. Your one randomized, 90-minute attempt is ready when you are."
            : `${eligibility?.completedDays ?? 0} of ${eligibility?.totalDays ?? 14} days complete. Finish every remaining activity to unlock the exam.`}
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
        {error && <div className="notice error-notice">{error}</div>}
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
              });
            }}>Download your PDF certificate</button>
            <a className="certificate-link" href={`/verify/${attempt.certificateId}`} target="_blank" rel="noreferrer">Public verification page</a>
          </div>
        )}
        {error && <div className="notice error-notice" role="alert">{error}</div>}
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
      {error && <div className="notice error-notice" role="alert">{error}</div>}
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

interface PlaygroundWorkerMessage {
  type: "ready" | "started" | "result" | "error";
  results?: PlaygroundTestResult[];
  error?: string;
}

function Playground({ session, onBack }: { session: Session; onBack: () => void }) {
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
    try {
      const saved = await api<{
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
      setRecordMessage(`Practice run recorded · ${saved.passedTests}/${saved.totalTests} tests passed`);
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
  }, [challenge]);

  const runCode = () => {
    const activeWorker = workerRef.current;
    if (!runtimeReady || !activeWorker || !code.trim()) return;
    activeRunRef.current = { challenge, code };
    setResults([]);
    setRecordMessage("");
    setRecordError("");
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
  };
  const clearCode = () => updateCode("");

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
            <Editor
              height="430px"
              language="python"
              theme="vs-dark"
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
                  <span>Expected</span><pre>{result.expected || "(no output)"}</pre>
                  <span>Actual</span><pre>{result.actual || "(no output)"}</pre>
                </article>
              ))}
            </div>
          )}
          {running && <p className="execution-hint">Runs are stopped automatically after five seconds.</p>}
          {recordMessage && <p className="record-status" role="status">{recordMessage}</p>}
          {recordError && <p className="record-error" role="alert">Run completed, but could not be saved: {recordError}</p>}
          <div className="output-note">Practice results are saved for your history only and never affect course completion. Exam code is graded separately by the sandbox service.</div>
        </section>
      </div>
    </motion.div>
  );
}

export default App;
