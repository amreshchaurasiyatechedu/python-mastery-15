import { normalizeArray, normalizeAssessments } from "./normalizers";

export interface DayChecklistItem {
  id: string;
  title: string;
  done: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function getDayChecklistItems(dayValue: unknown, assessmentValue: unknown): DayChecklistItem[] {
  if (!isRecord(dayValue)) {
    console.error("Dashboard checklist received an invalid learning-day response.");
    return [];
  }
  const assessments = normalizeAssessments(assessmentValue);
  const sections = normalizeArray<unknown>(dayValue.sections).filter(isRecord);
  const examples = normalizeArray<unknown>(dayValue.examples).filter(isRecord);
  const exercises = normalizeArray<unknown>(dayValue.exercises).filter(isRecord);
  const assignment = isRecord(dayValue.assignment) ? dayValue.assignment : null;

  const sectionItems = sections.flatMap((section) => (
    typeof section.id === "string" && typeof section.title === "string"
      ? [{ id: `section-${section.id}`, title: `Read: ${section.title}`, done: section.read === true }]
      : []
  ));
  const exampleItems = examples.flatMap((example) => (
    typeof example.id === "string" && typeof example.title === "string"
      ? [{ id: `example-${example.id}`, title: `Run or review: ${example.title}`, done: example.completed === true }]
      : []
  ));
  const exerciseItems = exercises.flatMap((exercise) => (
    typeof exercise.id === "string" && typeof exercise.title === "string"
      ? [{ id: `coding-${exercise.id}`, title: `Pass: ${exercise.title}`, done: exercise.passed === true }]
      : []
  ));

  if (!assignment || typeof assignment.id !== "string" || typeof assignment.title !== "string") {
    console.error("Dashboard checklist response was missing its assignment.");
  }

  return [
    ...assessments.filter((assessment) => assessment.type === "warmup").map((assessment) => ({
      id: `assessment-${assessment.id}`,
      title: `Complete recap: ${assessment.title}`,
      done: assessment.passed,
    })),
    ...sectionItems,
    ...exampleItems,
    ...exerciseItems,
    ...assessments.filter((assessment) => assessment.type !== "warmup").map((assessment) => ({
      id: `assessment-${assessment.id}`,
      title: `${assessment.type === "quiz" ? "Pass quiz" : "Pass day test"}: ${assessment.title}`,
      done: assessment.passed,
    })),
    ...(assignment && typeof assignment.id === "string" && typeof assignment.title === "string"
      ? [{ id: `assignment-${assignment.id}`, title: `Submit: ${assignment.title}`, done: assignment.submitted === true }]
      : []),
  ];
}

