export interface LearningActivityStage {
  id: "theory" | "practice" | "quiz" | "day-test";
  label: string;
  targetId: string;
  available: boolean;
  complete: boolean;
}

interface DayActivityState {
  sections: Array<{ read: boolean }>;
  exercises: Array<{ passed: boolean }>;
}

interface AssessmentActivityState {
  type: "warmup" | "quiz" | "day_test";
  passed: boolean;
}

export function getLearningPathStages(
  day: DayActivityState,
  assessments: AssessmentActivityState[],
): LearningActivityStage[] {
  const stages: Array<Omit<LearningActivityStage, "complete"> & { doneItems: boolean[] }> = [
    { id: "theory", label: "Theory", targetId: "day-theory", available: day.sections.length > 0, doneItems: day.sections.map((item) => item.read) },
    { id: "practice", label: "Practice", targetId: "day-practice", available: day.exercises.length > 0, doneItems: day.exercises.map((item) => item.passed) },
    { id: "quiz", label: "Quiz", targetId: "day-quiz", available: assessments.some((item) => item.type === "quiz"), doneItems: assessments.filter((item) => item.type === "quiz").map((item) => item.passed) },
    { id: "day-test", label: "Day test", targetId: "day-test", available: assessments.some((item) => item.type === "day_test"), doneItems: assessments.filter((item) => item.type === "day_test").map((item) => item.passed) },
  ];

  return stages.map(({ doneItems, ...stage }) => ({
    ...stage,
    complete: stage.available && doneItems.length > 0 && doneItems.every(Boolean),
  }));
}

export function getCurrentLearningStage(stages: LearningActivityStage[]): LearningActivityStage["id"] | null {
  return stages.find((stage) => stage.available && !stage.complete)?.id ?? null;
}

export function getDayEncouragement(dayNumber: number, completionPercent: number, remainingActivities: number): string {
  if (completionPercent >= 100) return `Day ${dayNumber} is complete. Your next step is ready when you are.`;
  if (remainingActivities <= 0) return `Day ${dayNumber} progress is up to date. New activities will appear here when published.`;
  if (remainingActivities <= 1) return `Day ${dayNumber} is ${completionPercent}% done — one small step to go.`;
  return `Day ${dayNumber} is ${completionPercent}% done — ${remainingActivities} small steps to go.`;
}

export interface QuizFlowQuestion {
  id: string;
}

export interface QuizFlowFeedback {
  questionId: string;
  correct: boolean;
  correctAnswer: string;
  explanation: string;
}

export function getQuizFlowStep<Q extends QuizFlowQuestion>(
  questions: Q[],
  currentIndex: number,
  feedbackByQuestion: Record<string, QuizFlowFeedback>,
) {
  const safeIndex = Math.min(Math.max(currentIndex, 0), Math.max(questions.length - 1, 0));
  const currentQuestion = questions[safeIndex];
  const feedback = currentQuestion ? feedbackByQuestion[currentQuestion.id] : undefined;

  return {
    currentQuestion,
    feedback,
    canContinue: Boolean(feedback),
    nextIndex: feedback && safeIndex + 1 < questions.length ? safeIndex + 1 : safeIndex,
    answeredCount: questions.filter((question) => Boolean(feedbackByQuestion[question.id])).length,
    progressPercent: questions.length ? Math.round(((safeIndex + 1) / questions.length) * 100) : 0,
  };
}

export interface QuizResultPayload {
  scorePercent: number;
  passed: boolean;
  passPercent: number;
  xpEarned: number;
  review: Array<{ questionId: string; correct: boolean }>;
}

export function getQuizResultSummary(result: QuizResultPayload) {
  return {
    scorePercent: result.scorePercent,
    passed: result.passed,
    passPercent: result.passPercent,
    xpEarned: result.xpEarned,
    missedQuestionIds: result.review.filter((item) => !item.correct).map((item) => item.questionId),
  };
}
