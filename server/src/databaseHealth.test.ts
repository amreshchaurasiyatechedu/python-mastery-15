import assert from "node:assert/strict";
import test from "node:test";
import { inspectDatabaseSchema } from "./databaseHealth.js";

test("database schema health reports unavailable tables and required RPCs", async () => {
  const missingTable = new Set(["student_notes", "learning_sessions", "complete_course_topic_progress"]);
  const missingFunction = new Set(["record_learning_heartbeat_v2", "get_student_learning_sessions"]);
  const checkedTables: string[] = [];
  const checkedFunctions: string[] = [];
  const result = await inspectDatabaseSchema(
    async (table) => {
      checkedTables.push(table);
      return missingTable.has(table) ? { code: "PGRST205", message: `Table ${table} is not in the schema cache.` } : null;
    },
    async (name) => {
      checkedFunctions.push(name);
      return missingFunction.has(name) ? { code: "PGRST202", message: `Function ${name} is not in the schema cache.` } : null;
    },
  );

  assert.ok(checkedTables.includes("student_calendar_notes"));
  assert.ok(checkedTables.includes("student_notes"));
  assert.ok(checkedTables.includes("learning_sessions"));
  assert.ok(checkedTables.includes("complete_course_modules"));
  assert.ok(checkedTables.includes("complete_course_topic_progress"));
  assert.ok(checkedFunctions.includes("record_learning_heartbeat_v2"));
  assert.ok(checkedFunctions.includes("get_student_learning_sessions"));
  assert.deepEqual(result.map(({ kind, name }) => `${kind}:${name}`).sort(), [
    "function:get_student_learning_sessions",
    "function:record_learning_heartbeat_v2",
    "table:complete_course_topic_progress",
    "table:learning_sessions",
    "table:student_notes",
  ]);
});

test("database schema health does not treat validation errors as missing functions", async () => {
  const result = await inspectDatabaseSchema(
    async () => null,
    async (name) => ["get_student_learning_session_summary", "get_student_learning_sessions", "record_learning_heartbeat_v2"].includes(name)
      ? { code: "22023", message: "Probe parameters are intentionally invalid." }
      : null,
  );
  assert.deepEqual(result, []);
});
