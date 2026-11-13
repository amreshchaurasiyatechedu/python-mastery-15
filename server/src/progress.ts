import { EXAM_DAY, LEARNING_DAYS, type RoadmapDay } from "@python-mastery/contracts";
import { adminClient } from "./supabase.js";
import { HttpError } from "./http.js";

export async function getCompletionPercent(userId: string, dayNumber: number) {
  const { data, error } = await adminClient.rpc("day_completion_percent", {
    requested_user: userId,
    requested_day: dayNumber,
  });
  if (error || typeof data !== "number") {
    throw new HttpError(500, "Could not calculate course progress.");
  }
  return data;
}

export async function isDayUnlocked(userId: string, dayNumber: number) {
  const { data, error } = dayNumber === EXAM_DAY
    ? await adminClient.rpc("is_exam_unlocked", { requested_user: userId })
    : await adminClient.rpc("is_day_unlocked", {
      requested_user: userId,
      requested_day: dayNumber,
    });
  if (error) throw new HttpError(500, "Could not check the day unlock status.");
  return data === true;
}

export async function requireUnlockedDay(userId: string, dayNumber: number) {
  if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > EXAM_DAY) {
    throw new HttpError(404, "Day not found.");
  }
  if (!(await isDayUnlocked(userId, dayNumber))) {
    throw new HttpError(403, "Complete the previous day to unlock this day.");
  }
}

export async function requirePublishedDay(dayNumber: number) {
  const { data, error } = await adminClient
    .from("days")
    .select("day_number")
    .eq("day_number", dayNumber)
    .eq("published", true)
    .maybeSingle();
  if (error) throw new HttpError(500, "Could not verify this day's availability.");
  if (!data) throw new HttpError(404, "Day not found.");
}

export async function getPublishedDays(): Promise<Array<Pick<RoadmapDay, "dayNumber" | "title" | "summary" | "week" | "isCheckpoint" | "estimatedMinutes">>> {
  const { data, error } = await adminClient
    .from("days")
    .select("day_number,title,summary,week_number,is_checkpoint,estimated_minutes")
    .eq("published", true)
    .lte("day_number", LEARNING_DAYS)
    .order("day_number");
  if (error) throw new HttpError(500, "Could not load the course.");
  return (data ?? []).map((row) => ({
    dayNumber: row.day_number,
    title: row.title,
    summary: row.summary,
    week: row.week_number,
    isCheckpoint: row.is_checkpoint,
    estimatedMinutes: row.estimated_minutes,
  }));
}

export async function writeActivityCompletion(
  userId: string,
  sectionId: string,
) {
  const { error } = await adminClient.from("user_section_progress").upsert(
    {
      user_id: userId,
      section_id: sectionId,
    },
    { onConflict: "user_id,section_id" },
  );
  if (error) throw new HttpError(500, "Could not save your activity progress.");
}
