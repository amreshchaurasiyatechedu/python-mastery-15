import { EXAM_DAY, LEARNING_DAYS } from "@python-mastery/contracts";

export const examComposition = [
  { category: "mcq", count: 20, pointsEach: 1 },
  { category: "variables", count: 10, pointsEach: 2 },
  { category: "collections", count: 10, pointsEach: 2 },
  { category: "logic", count: 5, pointsEach: 4 },
  { category: "coding", count: 2, pointsEach: 10 },
] as const;

export function isDayUnlockedFromProgress(
  dayNumber: number,
  completionByDay: ReadonlyMap<number, number>,
) {
  if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > EXAM_DAY) return false;
  if (dayNumber === 1) return true;
  if (dayNumber === EXAM_DAY) {
    return Array.from({ length: LEARNING_DAYS }, (_, index) => index + 1)
      .every((day) => completionByDay.get(day) === 100);
  }
  return completionByDay.get(dayNumber - 1) === 100;
}

export function scorePasses(score: number) {
  return score >= 40;
}
