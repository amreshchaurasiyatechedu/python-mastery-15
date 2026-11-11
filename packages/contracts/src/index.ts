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

export interface TheorySection {
  id: string;
  title: string;
  body: string;
  position: number;
  read: boolean;
}

export interface CourseExercise {
  id: string;
  title: string;
  prompt: string;
  starterCode: string;
  position: number;
  passed: boolean;
}

export interface CourseDayDetail extends CourseDay {
  sections: TheorySection[];
  exercises: CourseExercise[];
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
