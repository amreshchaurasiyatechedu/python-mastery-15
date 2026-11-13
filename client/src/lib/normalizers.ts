import type {
  CourseAssessment,
  CourseAssessmentQuestion,
  CourseAssessmentType,
  CourseDayDetail,
  ExamAttempt,
  ExamQuestion,
  ExamResultDetails,
  RoadmapDay,
} from "@python-mastery/contracts";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function normalizeArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? value as T[] : [];
}

export function normalizeArrayField<T>(value: unknown, field: string): T[] {
  if (!isRecord(value) || !Array.isArray(value[field])) {
    console.error(`API response did not contain an array for "${field}".`);
    return [];
  }
  return value[field] as T[];
}

export function normalizeRoadmapDays(value: unknown): RoadmapDay[] {
  const rows = normalizeArrayField<unknown>(value, "days");
  const days = rows.filter((item): item is RoadmapDay => (
    isRecord(item)
    && typeof item.dayNumber === "number"
    && typeof item.title === "string"
    && typeof item.summary === "string"
    && typeof item.unlocked === "boolean"
    && typeof item.completionPercent === "number"
    && typeof item.week === "number"
    && typeof item.isCheckpoint === "boolean"
    && typeof item.estimatedMinutes === "number"
  ));
  if (days.length !== rows.length) {
    console.error("Roadmap API response contained invalid day rows; invalid rows were omitted.");
  }
  return days;
}

function normalizeExamQuestion(value: unknown): ExamQuestion | null {
  if (!isRecord(value)
    || typeof value.id !== "string"
    || typeof value.category !== "string"
    || typeof value.prompt !== "string"
    || (value.options !== null && (!Array.isArray(value.options) || !value.options.every((option) => typeof option === "string")))
    || typeof value.points !== "number") {
    return null;
  }
  return {
    id: value.id,
    category: value.category,
    prompt: value.prompt,
    options: value.options as string[] | null,
    points: value.points,
  };
}

function normalizeExamResultDetails(value: unknown): ExamResultDetails | null {
  if (!isRecord(value)
    || typeof value.percentage !== "number"
    || !Array.isArray(value.sections)
    || !Array.isArray(value.review)
    || !Array.isArray(value.weakAreas)) {
    return null;
  }
  const sections = value.sections.filter((section): section is ExamResultDetails["sections"][number] => (
    isRecord(section)
    && typeof section.category === "string"
    && typeof section.title === "string"
    && typeof section.earnedPoints === "number"
    && typeof section.totalPoints === "number"
    && typeof section.percentage === "number"
  ));
  const review = value.review.filter((item): item is ExamResultDetails["review"][number] => (
    isRecord(item)
    && typeof item.questionId === "string"
    && typeof item.category === "string"
    && typeof item.prompt === "string"
    && typeof item.points === "number"
    && typeof item.earnedPoints === "number"
    && typeof item.correct === "boolean"
    && (item.submittedAnswer === null || typeof item.submittedAnswer === "string")
    && (item.correctAnswer === null || typeof item.correctAnswer === "string")
    && (item.coding === null || (
      isRecord(item.coding)
      && typeof item.coding.passed === "boolean"
      && typeof item.coding.passedTests === "number"
      && typeof item.coding.totalTests === "number"
    ))
  ));
  const weakAreas = value.weakAreas.filter((area): area is ExamResultDetails["weakAreas"][number] => (
    isRecord(area)
    && typeof area.category === "string"
    && typeof area.title === "string"
    && typeof area.percentage === "number"
  ));
  if (sections.length !== value.sections.length
    || review.length !== value.review.length
    || weakAreas.length !== value.weakAreas.length) return null;
  return { percentage: value.percentage, sections, review, weakAreas };
}

export function normalizeExamAttempt(value: unknown): ExamAttempt | null {
  if (!isRecord(value)
    || typeof value.id !== "string"
    || (value.state !== "in_progress" && value.state !== "grading" && value.state !== "submitted")
    || typeof value.endsAt !== "string"
    || !Array.isArray(value.questions)
    || !isRecord(value.savedAnswers)
    || !Object.values(value.savedAnswers).every((answer) => typeof answer === "string")
    || (value.score !== null && typeof value.score !== "number")
    || (value.passed !== null && typeof value.passed !== "boolean")
    || (value.certificateId !== null && typeof value.certificateId !== "string")) {
    return null;
  }
  const questions = value.questions.map(normalizeExamQuestion);
  if (questions.some((question) => question === null)) return null;
  const resultDetails = value.resultDetails === null ? null : normalizeExamResultDetails(value.resultDetails);
  if (value.resultDetails !== null && !resultDetails) return null;
  return {
    id: value.id,
    state: value.state,
    endsAt: value.endsAt,
    questions: questions as ExamQuestion[],
    savedAnswers: value.savedAnswers as Record<string, string>,
    score: value.score,
    passed: value.passed,
    certificateId: value.certificateId,
    resultDetails,
  };
}

export interface ExamEligibility {
  eligible: boolean;
  completedDays: number;
  totalDays: number;
  remainingProgressPercent: number;
  remainingDays: Array<{ dayNumber: number; title: string; completionPercent: number }>;
}

export function normalizeExamEligibility(value: unknown): ExamEligibility | null {
  if (!isRecord(value)
    || typeof value.eligible !== "boolean"
    || typeof value.completedDays !== "number"
    || typeof value.totalDays !== "number"
    || typeof value.remainingProgressPercent !== "number"
    || !Array.isArray(value.remainingDays)) {
    return null;
  }
  const remainingDays = value.remainingDays.filter((day): day is ExamEligibility["remainingDays"][number] => (
    isRecord(day) && typeof day.dayNumber === "number"
      && typeof day.title === "string" && typeof day.completionPercent === "number"
  ));
  if (remainingDays.length !== value.remainingDays.length) return null;
  return {
    eligible: value.eligible,
    completedDays: value.completedDays,
    totalDays: value.totalDays,
    remainingProgressPercent: value.remainingProgressPercent,
    remainingDays,
  };
}

function isAssessmentType(value: unknown): value is CourseAssessmentType {
  return value === "warmup" || value === "quiz" || value === "day_test";
}

function normalizeAssessmentQuestion(value: unknown): CourseAssessmentQuestion | null {
  if (!isRecord(value)
    || typeof value.id !== "string"
    || typeof value.position !== "number"
    || typeof value.prompt !== "string"
    || !Array.isArray(value.options)
    || value.options.length !== 4
    || !value.options.every((option) => typeof option === "string")
    || typeof value.points !== "number"
    || (value.difficulty !== "easy" && value.difficulty !== "medium" && value.difficulty !== "hard")) {
    return null;
  }
  return {
    id: value.id,
    position: value.position,
    prompt: value.prompt,
    options: value.options,
    points: value.points,
    difficulty: value.difficulty,
  };
}

function normalizeAssessment(value: unknown): CourseAssessment | null {
  if (!isRecord(value)
    || typeof value.id !== "string"
    || !isAssessmentType(value.type)
    || typeof value.title !== "string"
    || typeof value.passPercent !== "number"
    || typeof value.estimatedMinutes !== "number"
    || (value.timerMinutes !== null && typeof value.timerMinutes !== "number")
    || typeof value.passed !== "boolean"
    || !Array.isArray(value.questions)) {
    return null;
  }
  const questions = value.questions.map(normalizeAssessmentQuestion);
  if (questions.some((question) => question === null)) return null;
  return {
    id: value.id,
    type: value.type,
    title: value.title,
    passPercent: value.passPercent,
    estimatedMinutes: value.estimatedMinutes,
    timerMinutes: value.timerMinutes,
    passed: value.passed,
    questions: questions as CourseAssessmentQuestion[],
  };
}

export function normalizeAssessments(value: unknown): CourseAssessment[] {
  const rows = Array.isArray(value)
    ? value
    : isRecord(value) ? value.assessments : undefined;
  if (!Array.isArray(rows)) {
    console.error("Assessment API response did not contain an assessments array.");
    return [];
  }
  const assessments = rows.map(normalizeAssessment);
  if (assessments.some((assessment) => assessment === null)) {
    console.error("Assessment API response contained an invalid assessment; invalid rows were omitted.");
  }
  return assessments.filter((assessment): assessment is CourseAssessment => assessment !== null);
}

function normalizeRecords<T extends Record<string, unknown>>(
  value: unknown,
  normalize: (record: Record<string, unknown>) => T,
): T[] {
  if (!Array.isArray(value)) {
    console.error("Learning-day API response contained a non-array activity list.");
    return [];
  }
  const records = value.filter(isRecord);
  if (records.length !== value.length) {
    console.error("Learning-day API response contained invalid activity rows; invalid rows were omitted.");
  }
  return records.map(normalize);
}

export function normalizeCourseDayDetail(value: unknown): CourseDayDetail | null {
  if (!isRecord(value)
    || !isRecord(value.plan)
    || !isRecord(value.assignment)
    || typeof value.dayNumber !== "number"
    || typeof value.title !== "string"
    || typeof value.summary !== "string"
    || typeof value.unlocked !== "boolean"
    || typeof value.completionPercent !== "number"
    || typeof value.week !== "number"
    || typeof value.goal !== "string"
    || typeof value.build !== "string"
    || typeof value.isCheckpoint !== "boolean") {
    console.error("Learning-day API response was missing required day, plan, or assignment data.");
    return null;
  }
  const plan = value.plan;
  const assignmentValue = value.assignment;
  const planKeys = [
    "warmupMinutes", "theoryMinutes", "examplesMinutes", "codingMinutes",
    "quizMinutes", "dayTestMinutes", "assignmentMinutes", "estimatedMinutes",
  ] as const;
  if (!planKeys.every((key) => typeof plan[key] === "number")
    || typeof assignmentValue.id !== "string"
    || typeof assignmentValue.title !== "string"
    || typeof assignmentValue.prompt !== "string"
    || typeof assignmentValue.cheatSheet !== "string"
    || typeof assignmentValue.estimatedMinutes !== "number"
    || typeof assignmentValue.submitted !== "boolean"
    || (assignmentValue.response !== null && typeof assignmentValue.response !== "string")) {
    console.error("Learning-day API response contained invalid plan or assignment data.");
    return null;
  }
  const sections = normalizeRecords(value.sections, (section) => ({
    ...section,
    syntaxNotes: normalizeArrayField<unknown>(section, "syntaxNotes").filter(isRecord),
    commonMistakes: normalizeArrayField<unknown>(section, "commonMistakes").filter(isRecord),
  }));
  const examples = normalizeRecords(value.examples, (example) => ({ ...example }));
  const exercises = normalizeRecords(value.exercises, (exercise) => ({
    ...exercise,
    visibleTests: normalizeArrayField<unknown>(exercise, "visibleTests").filter(isRecord),
  }));
  const assignment = {
    ...assignmentValue,
    checklist: normalizeArrayField<unknown>(assignmentValue, "checklist").filter((item): item is string => typeof item === "string"),
  };
  return {
    ...(value as unknown as CourseDayDetail),
    plan: plan as unknown as CourseDayDetail["plan"],
    sections: sections as CourseDayDetail["sections"],
    examples: examples as unknown as CourseDayDetail["examples"],
    exercises: exercises as unknown as CourseDayDetail["exercises"],
    assignment: assignment as CourseDayDetail["assignment"],
  };
}
