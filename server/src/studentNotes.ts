import { z } from "zod";
import { LEARNING_DAYS, type StudentNote } from "@python-mastery/contracts";

export const studentNoteTags = ["Important", "Revision", "Doubt", "Exam", "Other"] as const;
export type StudentNoteTag = typeof studentNoteTags[number];

export function sanitizeNoteText(value: string, singleLine = false): string {
  const plainText = value
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, " ")
    .replace(/<\/?[a-z][^>]*>/gi, " ")
    // User text is stored as plain text; remove non-whitespace ASCII controls.
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
  const normalized = plainText
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\s+([.,!?;:])/g, "$1")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return singleLine ? normalized.replace(/\s+/g, " ") : normalized;
}

const sanitizedTitle = z.string()
  .transform((value) => sanitizeNoteText(value, true))
  .pipe(z.string().min(1).max(120));

const sanitizedBody = z.string()
  .transform((value) => sanitizeNoteText(value))
  .pipe(z.string().min(1).max(6000));

const noteDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  if (Number(value.slice(0, 4)) < 1) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, "Use a valid YYYY-MM-DD date.");

export const studentNoteRowSchema = z.object({
  id: z.string().uuid(),
  note_date: noteDateSchema,
  title: z.string().min(1).max(120),
  body: z.string().min(1).max(6000),
  tag: z.enum(studentNoteTags),
  pinned: z.boolean(),
  reminder_date: noteDateSchema.nullable(),
  linked_day: z.number().int().nullable(),
  linked_concept_slug: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

export function toStudentNote(row: z.infer<typeof studentNoteRowSchema>): StudentNote {
  return {
    id: row.id,
    noteDate: row.note_date,
    title: row.title,
    body: row.body,
    tag: row.tag,
    pinned: row.pinned,
    reminderDate: row.reminder_date,
    linkedDay: row.linked_day,
    linkedConceptSlug: row.linked_concept_slug,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const studentNoteMonthQuery = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).refine((value) => Number(value.slice(0, 4)) > 0),
}).strict();

export const studentNoteSearchQuery = z.object({
  q: z.string().transform((value) => sanitizeNoteText(value, true)).pipe(z.string().min(2).max(100)),
}).strict();

export const studentNoteInputSchema = z.object({
  noteDate: noteDateSchema,
  title: sanitizedTitle,
  body: sanitizedBody,
  tag: z.enum(studentNoteTags),
  pinned: z.boolean(),
  reminderDate: noteDateSchema.nullable().optional(),
  linkedDay: z.number().int().min(1).max(LEARNING_DAYS).nullable().optional(),
  linkedConceptSlug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(120).nullable().optional(),
}).strict().superRefine((value, context) => {
  if (value.linkedDay !== null && value.linkedDay !== undefined
    && value.linkedConceptSlug !== null && value.linkedConceptSlug !== undefined) {
    context.addIssue({
      code: "custom",
      message: "Link a note to one lesson or one concept, not both.",
      path: ["linkedDay"],
    });
  }
});

export function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

export function getMonthBounds(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  if (!Number.isInteger(year) || year < 1 || year > 9999) {
    throw new Error("Choose a month in the supported 0001-9999 range.");
  }
  const start = `${String(year).padStart(4, "0")}-${String(monthNumber).padStart(2, "0")}-01`;
  const endDate = new Date(0);
  endDate.setUTCHours(0, 0, 0, 0);
  endDate.setUTCFullYear(year, monthNumber, 0);
  const end = endDate.toISOString().slice(0, 10);
  return { start, end };
}
