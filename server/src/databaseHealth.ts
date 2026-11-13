export interface DatabaseDependencyIssue {
  kind: "table" | "function";
  name: string;
  detail: string;
}

export type TableProbe = (table: string, columns: string) => Promise<{ code?: string; message: string } | null>;
export type FunctionProbe = (name: string, args: Record<string, unknown>) => Promise<{ code?: string; message: string } | null>;

const requiredTables: Record<string, string> = {
  days: "day_number,title,summary,week_number,is_checkpoint,estimated_minutes,published",
  lessons: "id,day_number,curriculum_version,published",
  lesson_sections: "id,lesson_id,day_number,published",
  user_section_progress: "user_id,section_id",
  course_day_examples: "id,day_number,curriculum_version",
  user_course_example_progress: "user_id,course_day_example_id",
  course_day_challenges: "id,day_number,curriculum_version",
  course_challenge_submissions: "user_id,course_day_challenge_id,submitted_at,passed",
  lesson_assignments: "id,day_number,curriculum_version,published",
  user_assignment_submissions: "user_id,assignment_id,submitted_at",
  quizzes: "id,day_number,quiz_type,title,curriculum_version,published",
  quiz_attempts: "user_id,quiz_id,score_percent,passed,submitted_at",
  daily_goals: "user_id,goal_date,active_seconds,coding_problems_solved,activity_count,completed_at",
  streaks: "user_id,current_streak,longest_streak",
  day_progress: "user_id,day_number,completed_at",
  learning_sessions: "session_id,user_id,day_number,started_at,ended_at,last_heartbeat_at,active_seconds",
  student_calendar_notes: "user_id,note_date,note,updated_at",
  student_notes: "id,user_id,note_date,title,body,tag,pinned,reminder_date,linked_day,linked_concept_slug,created_at,updated_at",
  concepts: "slug,published",
  complete_course_modules: "id,slug,title,summary,position,published",
  complete_course_topics: "id,module_id,concept_id,slug,title,summary,content,position,published",
  complete_course_topic_questions: "id,topic_id,prompt,options,correct_index,explanation,position",
  complete_course_module_questions: "id,module_id,prompt,options,correct_index,explanation,position",
  complete_course_topic_progress: "user_id,topic_id,best_score,attempts,passed,completed_at",
  complete_course_module_attempts: "user_id,module_id,score,passed,submitted_at",
};

const requiredFunctions: Array<{ name: string; args: Record<string, unknown> }> = [
  { name: "day_completion_percent", args: { requested_user: null, requested_day: 1 } },
  { name: "get_total_xp", args: { requested_user: null } },
  {
    name: "get_student_learning_session_summary",
    args: { requested_user: null, requested_time_zone: "UTC" },
  },
  {
    name: "get_student_learning_sessions",
    args: {
      requested_user: null,
      range_start: "2026-01-01T00:00:00.000Z",
      range_end: "2026-01-01T00:00:00.000Z",
    },
  },
  {
    name: "record_learning_heartbeat_v2",
    args: { requested_session: null, requested_user: null, requested_day: null },
  },
];

const missingFunctionCodes = new Set(["PGRST202", "PGRST203", "42883"]);

export async function inspectDatabaseSchema(
  checkTable: TableProbe,
  checkFunction: FunctionProbe,
): Promise<DatabaseDependencyIssue[]> {
  const issues: DatabaseDependencyIssue[] = [];
  const tableResults = await Promise.all(Object.entries(requiredTables).map(async ([table, columns]) => ({
    table,
    error: await checkTable(table, columns),
  })));
  for (const { table, error } of tableResults) {
    if (error) issues.push({ kind: "table", name: table, detail: `${error.code ?? "DB_ERROR"}: ${error.message}` });
  }

  const functionResults = await Promise.all(requiredFunctions.map(async ({ name, args }) => ({
    name,
    error: await checkFunction(name, args),
  })));
  for (const { name, error } of functionResults) {
    if (error && missingFunctionCodes.has(error.code ?? "")) {
      issues.push({ kind: "function", name, detail: `${error.code}: ${error.message}` });
    } else if (error && error.code !== "22023") {
      issues.push({ kind: "function", name, detail: `${error.code ?? "DB_ERROR"}: ${error.message}` });
    }
  }
  return issues;
}
