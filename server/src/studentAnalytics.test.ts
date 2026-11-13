import assert from "node:assert/strict";
import test from "node:test";
import { buildStudyWindow } from "./studentAnalytics.js";

test("study sessions are grouped by the student's local date and start hour", () => {
  const result = buildStudyWindow([{
    session_id: "c2b128d4-48c6-4f66-82cb-8a374a742b11",
    day_number: 4,
    started_at: "2026-03-02T06:30:00.000Z",
    ended_at: "2026-03-02T07:00:00.000Z",
    last_heartbeat_at: "2026-03-02T07:00:00.000Z",
    active_seconds: 1800,
  }], "2026-03-01", "2026-03-01", "America/Los_Angeles");

  assert.deepEqual(result.studyMinutesByDate, [{ date: "2026-03-01", minutes: 30 }]);
  assert.equal(result.studySessions[0]?.activeMinutes, 30);
  assert.equal(result.studySessions[0]?.active, false);
  assert.equal(result.studyHeatmap.find((cell) => cell.weekday === "Sun" && cell.hour === 22)?.sessionsStarted, 1);
});

test("active sessions remain visible and dates outside the selected window are excluded", () => {
  const result = buildStudyWindow([{
    session_id: "5af10f5c-c1d3-4f8e-bf80-56ecbfc24f70",
    day_number: null,
    started_at: "2026-04-04T10:00:00.000Z",
    ended_at: null,
    last_heartbeat_at: "2026-04-04T10:01:00.000Z",
    active_seconds: 60,
  }], "2026-04-04", "2026-04-04", "UTC");
  assert.equal(result.studySessions[0]?.active, true);
  assert.equal(result.studyMinutesByDate[0]?.minutes, 1);
  assert.equal(result.studyHeatmap.reduce((total, cell) => total + cell.sessionsStarted, 0), 1);

  const outsideWindow = buildStudyWindow([{
    session_id: "b0f47bb7-0c1a-4f4e-9cae-40227b794563",
    day_number: 2,
    started_at: "2026-04-03T23:59:00.000Z",
    ended_at: "2026-04-04T00:01:00.000Z",
    last_heartbeat_at: "2026-04-04T00:01:00.000Z",
    active_seconds: 120,
  }], "2026-04-04", "2026-04-04", "UTC");
  assert.equal(outsideWindow.studySessions.length, 0);
});
