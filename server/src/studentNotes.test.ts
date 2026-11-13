import assert from "node:assert/strict";
import test from "node:test";
import {
  escapeLikePattern,
  getMonthBounds,
  sanitizeNoteText,
  studentNoteInputSchema,
  studentNoteMonthQuery,
  studentNoteSearchQuery,
} from "./studentNotes.js";

const validNote = {
  noteDate: "2026-11-13",
  title: "  Review loops ",
  body: "Remember the loop condition.\n\nTry it in a small example.",
  tag: "Revision",
  pinned: false,
};

test("note inputs normalize plain text and remove HTML tags and script content", () => {
  const parsed = studentNoteInputSchema.parse({
    ...validNote,
    title: " <b>Exam review</b> ",
    body: "Keep this <em>note</em>. <script>alert('x')</script>",
  });
  assert.equal(parsed.title, "Exam review");
  assert.equal(parsed.body, "Keep this note.");
  assert.equal(sanitizeNoteText("first\r\nsecond"), "first\nsecond");
});

test("note validation enforces lengths, tags, dates, and a single optional learning link", () => {
  assert.equal(studentNoteInputSchema.safeParse({ ...validNote, tag: "Unknown" }).success, false);
  assert.equal(studentNoteInputSchema.safeParse({ ...validNote, noteDate: "2026-02-30" }).success, false);
  assert.equal(studentNoteInputSchema.safeParse({ ...validNote, noteDate: "0000-01-01" }).success, false);
  assert.equal(studentNoteInputSchema.safeParse({ ...validNote, title: "x".repeat(121) }).success, false);
  assert.equal(studentNoteInputSchema.safeParse({ ...validNote, body: "x".repeat(6001) }).success, false);
  assert.equal(studentNoteInputSchema.safeParse({ ...validNote, body: " <script>remove me</script> " }).success, false);
  assert.equal(studentNoteInputSchema.safeParse({
    ...validNote, linkedDay: 4, linkedConceptSlug: "python-basics",
  }).success, false);
  assert.equal(studentNoteInputSchema.safeParse({
    ...validNote, linkedDay: 30,
  }).success, false);
  assert.equal(studentNoteSearchQuery.safeParse({ q: "x" }).success, false);
  assert.equal(studentNoteMonthQuery.safeParse({ month: "2026-13" }).success, false);
  assert.equal(studentNoteMonthQuery.safeParse({ month: "0000-01" }).success, false);
});

test("month bounds and search pattern escaping are deterministic", () => {
  assert.deepEqual(getMonthBounds("2026-02"), { start: "2026-02-01", end: "2026-02-28" });
  assert.deepEqual(getMonthBounds("2024-02"), { start: "2024-02-01", end: "2024-02-29" });
  assert.deepEqual(getMonthBounds("0099-02"), { start: "0099-02-01", end: "0099-02-28" });
  assert.equal(escapeLikePattern("100%_done\\"), "100\\%\\_done\\\\");
  assert.equal(studentNoteMonthQuery.safeParse({ month: "2024-02" }).success, true);
});
