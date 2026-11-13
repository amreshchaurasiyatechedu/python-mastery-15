export const LEARNING_DAYS = 29;
export const EXAM_DAY = 30;
export const CURRICULUM_VERSION = 2;

export interface ApiError {
  error: string;
}

export interface CourseDay {
  dayNumber: number;
  title: string;
  summary: string;
  unlocked: boolean;
  completionPercent: number;
}

export interface RoadmapDay extends CourseDay {
  week: number;
  isCheckpoint: boolean;
  estimatedMinutes: number;
}

export interface TheorySection {
  id: string;
  title: string;
  body: string;
  inShort: string;
  analogy: string;
  syntax: string;
  syntaxNotes: Array<{ part: string; note?: string; explanation?: string }>;
  commonMistakes: Array<{ wrong: string; correct: string; explanation: string }>;
  whyItMatters: string;
  position: number;
  estimatedMinutes: number;
  read: boolean;
}

export interface VisibleCodingTest {
  input: string;
  expectedOutput: string;
}

export interface CourseExercise {
  id: string;
  title: string;
  prompt: string;
  starterCode: string;
  position: number;
  passed: boolean;
  difficulty: "Easy" | "Medium" | "Hard";
  inputFormat: string;
  outputFormat: string;
  constraints: string;
  estimatedMinutes: number;
  visibleTests: VisibleCodingTest[];
}

export interface CourseExample {
  id: string;
  title: string;
  code: string;
  stdin: string;
  expectedOutput: string;
  runnable: boolean;
  runLocalNote: string | null;
  estimatedMinutes: number;
  completed: boolean;
}

export interface CourseAssignment {
  id: string;
  title: string;
  prompt: string;
  checklist: string[];
  cheatSheet: string;
  estimatedMinutes: number;
  submitted: boolean;
  response: string | null;
}

export interface CourseDayPlan {
  warmupMinutes: number;
  theoryMinutes: number;
  examplesMinutes: number;
  codingMinutes: number;
  quizMinutes: number;
  dayTestMinutes: number;
  assignmentMinutes: number;
  estimatedMinutes: number;
}

export interface CourseDayDetail extends CourseDay {
  week: number;
  goal: string;
  build: string;
  isCheckpoint: boolean;
  plan: CourseDayPlan;
  sections: TheorySection[];
  exercises: CourseExercise[];
  examples: CourseExample[];
  assignment: CourseAssignment;
}

export type CourseAssessmentType = "warmup" | "quiz" | "day_test";

export interface CourseAssessmentQuestion {
  id: string;
  position: number;
  prompt: string;
  options: string[];
  points: number;
  difficulty: "easy" | "medium" | "hard";
}

export interface CourseAssessment {
  id: string;
  type: CourseAssessmentType;
  title: string;
  passPercent: number;
  estimatedMinutes: number;
  timerMinutes: number | null;
  passed: boolean;
  questions: CourseAssessmentQuestion[];
}

export interface CourseAssessmentsResponse {
  assessments: CourseAssessment[];
}

export interface StudentAnalyticsSummary {
  completedDays: number;
  totalDays: number;
  activitiesDone: number;
  activitiesRemaining: number;
  activitiesTotal: number;
  overallCompletionPercent: number;
  currentStreak: number;
  longestStreak: number;
  totalXp: number;
  level: {
    name: string;
    currentLevelXp: number;
    nextLevelXp: number;
    progressPercent: number;
    xpToNextLevel: number;
  };
  totalStudyMinutes: number;
  averageStudyMinutesPerActiveDay: number;
  activeDays: number;
  averageQuizScore: number | null;
}

export interface StudentAnalyticsPayload {
  from: string;
  to: string;
  timeZone: string;
  completedLearningDays: number;
  overallCompletionPercent: number;
  summary: StudentAnalyticsSummary;
  activityBreakdown: Array<{ type: string; label: string; completed: number; total: number }>;
  dailyActivity: Array<{
    goal_date: string;
    active_seconds: number;
    coding_problems_solved: number;
    activity_count: number;
    completed_at: string | null;
  }>;
  studyMinutesByDate: Array<{ date: string; minutes: number }>;
  studySessions: Array<{
    sessionId: string;
    dayNumber: number | null;
    startedAt: string;
    endedAt: string | null;
    lastHeartbeatAt: string;
    activeMinutes: number;
    active: boolean;
  }>;
  studyHeatmap: Array<{ weekday: string; hour: number; sessionsStarted: number }>;
  dayProgress: Array<{
    dayNumber: number;
    title: string;
    status: "not_started" | "in_progress" | "done";
    completionPercent: number;
    studyMinutes: number;
    quizScore: number | null;
    completedAt: string | null;
  }>;
  cumulativeProgress: Array<{ dayNumber: number; title: string; percent: number }>;
  quizScores: Array<{ scorePercent: number; submittedAt: string; dayNumber: number; title: string }>;
  weakestTopics: Array<{ dayNumber: number; title: string; averageScore: number; attempts: number }>;
}

export type StudentNoteTag = "Important" | "Revision" | "Doubt" | "Exam" | "Other";

export interface StudentNote {
  id: string;
  noteDate: string;
  title: string;
  body: string;
  tag: StudentNoteTag;
  pinned: boolean;
  reminderDate: string | null;
  linkedDay: number | null;
  linkedConceptSlug: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StudentNoteInput {
  noteDate: string;
  title: string;
  body: string;
  tag: StudentNoteTag;
  pinned: boolean;
  reminderDate?: string | null;
  linkedDay?: number | null;
  linkedConceptSlug?: string | null;
}

export interface CompleteCourseModule {
  id: string;
  slug: string;
  title: string;
  summary: string;
  position: number;
  topics: Array<{
    id: string;
    slug: string;
    title: string;
    summary: string;
    position: number;
    sourceConceptSlug: string | null;
    completed: boolean;
  }>;
  completedTopics: number;
  totalTopics: number;
  moduleTestPassed: boolean;
}

export interface CompleteCourseTopicExample {
  title: string;
  code: string;
  stdin: string;
  expectedOutput: string;
  steps: string[];
}

export interface CompleteCourseTopic {
  id: string;
  slug: string;
  moduleSlug: string;
  moduleTitle: string;
  title: string;
  summary: string;
  sourceConceptSlug: string | null;
  content: {
    explanation: string;
    whyItMatters: string;
    realWorldExample: string;
    syntax: string;
    runnable: boolean;
    runLocalSteps: string[];
    examples: CompleteCourseTopicExample[];
    commonMistakes: Array<{ mistake: string; correction: string; reason: string }>;
    practiceQuestions: Array<{ prompt: string; answer: string; explanation: string }>;
  };
  quiz: Array<{ id: string; prompt: string; options: string[] }>;
  passed: boolean;
  bestScore: number;
  attempts: number;
}

export interface ExamQuestion {
  id: string;
  category: string;
  prompt: string;
  options: string[] | null;
  points: number;
}

export interface ExamAttempt {
  id: string;
  state: "in_progress" | "grading" | "submitted";
  endsAt: string;
  questions: ExamQuestion[];
  savedAnswers: Record<string, string>;
  score: number | null;
  passed: boolean | null;
  certificateId: string | null;
  resultDetails: ExamResultDetails | null;
}

export interface ExamResultDetails {
  percentage: number;
  sections: Array<{
    category: string;
    title: string;
    earnedPoints: number;
    totalPoints: number;
    percentage: number;
  }>;
  review: Array<{
    questionId: string;
    category: string;
    prompt: string;
    points: number;
    earnedPoints: number;
    correct: boolean;
    submittedAnswer: string | null;
    correctAnswer: string | null;
    coding: { passed: boolean; passedTests: number; totalTests: number } | null;
  }>;
  weakAreas: Array<{
    category: string;
    title: string;
    percentage: number;
  }>;
}
