export interface GradedAssessmentQuestion {
  id: string;
  correct_answer: unknown;
  points: number;
  explanation: string;
}

export function getAssessmentPassMark(quizType: "warmup" | "quiz" | "day_test", configuredPassMark: number) {
  return quizType === "warmup" || quizType === "quiz" ? 70 : configuredPassMark;
}

export function gradeAssessment(
  questions: GradedAssessmentQuestion[],
  answers: Record<string, string>,
  passMark: number,
) {
  const totalPoints = questions.reduce((total, question) => total + question.points, 0);
  const earnedPoints = questions.reduce((total, question) => {
    const correctAnswer = typeof question.correct_answer === "string"
      ? question.correct_answer
      : JSON.stringify(question.correct_answer);
    return total + (answers[question.id]?.trim() === correctAnswer ? question.points : 0);
  }, 0);
  const scorePercent = totalPoints > 0 ? Math.floor((earnedPoints * 100) / totalPoints) : 0;
  return { scorePercent, passed: scorePercent >= passMark };
}

export function formatCorrectAnswer(answer: unknown) {
  return typeof answer === "string" ? answer : JSON.stringify(answer);
}
