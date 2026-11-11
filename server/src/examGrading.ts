import { examComposition } from "./rules.js";

export interface ExamGradeQuestion {
  id: string;
  category: string;
  prompt: string;
  correctAnswer: unknown;
  answer: string | null;
}

export interface CodingGradeResult {
  passed: boolean;
  passedTests: number;
  totalTests: number;
}

const categoryTitles: Record<string, string> = {
  mcq: "Multiple choice",
  variables: "Variables, conditions & loops",
  collections: "Lists, strings & functions",
  logic: "Searching, sorting & logic",
  coding: "Coding challenges",
};

function answerText(value: unknown) {
  return typeof value === "string" ? value : JSON.stringify(value);
}

export function buildExamResultDetails(
  questions: ExamGradeQuestion[],
  codingResults: Map<string, CodingGradeResult>,
) {
  const review = questions.map((question) => {
    const coding = question.category === "coding"
      ? codingResults.get(question.id) ?? { passed: false, passedTests: 0, totalTests: 0 }
      : null;
    const correctAnswer = question.category === "coding" ? null : answerText(question.correctAnswer);
    const correct = coding ? coding.passed : question.answer?.trim() === correctAnswer;
    const points = examComposition.find((item) => item.category === question.category)?.pointsEach ?? 0;
    return {
      questionId: question.id,
      category: question.category,
      prompt: question.prompt,
      points,
      earnedPoints: correct ? points : 0,
      correct,
      submittedAnswer: question.answer,
      correctAnswer,
      coding,
    };
  });

  const sections = examComposition.map(({ category }) => {
    const categoryReview = review.filter((item) => item.category === category);
    const totalPoints = categoryReview.reduce((sum, item) => sum + item.points, 0);
    const earnedPoints = categoryReview.reduce((sum, item) => sum + item.earnedPoints, 0);
    return {
      category,
      title: categoryTitles[category] ?? category,
      earnedPoints,
      totalPoints,
      percentage: totalPoints ? Math.floor((earnedPoints * 100) / totalPoints) : 0,
    };
  });
  const totalScore = sections.reduce((sum, section) => sum + section.earnedPoints, 0);

  return {
    totalScore,
    details: {
      percentage: totalScore,
      sections,
      review,
      weakAreas: sections
        .filter((section) => section.totalPoints > 0 && section.percentage < 60)
        .map(({ category, title, percentage }) => ({ category, title, percentage })),
    },
  };
}
