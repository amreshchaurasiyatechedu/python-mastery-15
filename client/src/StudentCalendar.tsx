import { useEffect, useMemo, useState, type FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { LEARNING_DAYS, type RoadmapDay, type StudentNote, type StudentNoteInput, type StudentNoteTag } from "@python-mastery/contracts";
import {
  Bell,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Pin,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { api } from "./lib/api";
import { normalizeArrayField, normalizeRoadmapDays } from "./lib/normalizers";

interface ConceptOption {
  slug: string;
  title: string;
}

interface CalendarCell {
  date: string;
  day: number;
  inMonth: boolean;
}

interface NoteDraft {
  noteDate: string;
  title: string;
  body: string;
  tag: StudentNoteTag;
  pinned: boolean;
  reminderDate: string;
  link: string;
}

const noteTags: StudentNoteTag[] = ["Important", "Revision", "Doubt", "Exam", "Other"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeStudentNote(value: unknown): StudentNote | null {
  if (!isRecord(value)
    || typeof value.id !== "string"
    || typeof value.noteDate !== "string"
    || typeof value.title !== "string"
    || typeof value.body !== "string"
    || !noteTags.includes(value.tag as StudentNoteTag)
    || typeof value.pinned !== "boolean"
    || (value.reminderDate !== null && typeof value.reminderDate !== "string")
    || (value.linkedDay !== null && typeof value.linkedDay !== "number")
    || (value.linkedConceptSlug !== null && typeof value.linkedConceptSlug !== "string")
    || typeof value.createdAt !== "string"
    || typeof value.updatedAt !== "string") {
    return null;
  }
  return {
    id: value.id,
    noteDate: value.noteDate,
    title: value.title,
    body: value.body,
    tag: value.tag as StudentNoteTag,
    pinned: value.pinned,
    reminderDate: value.reminderDate,
    linkedDay: value.linkedDay,
    linkedConceptSlug: value.linkedConceptSlug,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
  };
}

function parseNotes(value: unknown): StudentNote[] {
  if (!isRecord(value) || !Array.isArray(value.notes)) {
    throw new Error("The notes response was incomplete. Please retry.");
  }
  const rows = normalizeArrayField<unknown>(value, "notes");
  const notes = rows.flatMap((row) => {
    const note = normalizeStudentNote(row);
    return note ? [note] : [];
  });
  if (notes.length !== rows.length) throw new Error("The notes response contained invalid entries.");
  return notes;
}

function dateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function localDateKey(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function addDays(date: Date, count: number): Date {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + count);
  return result;
}

function monthStart(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

function monthBounds(date: Date) {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  return {
    from: dateKey(new Date(Date.UTC(year, month, 1))),
    to: dateKey(new Date(Date.UTC(year, month + 1, 0))),
  };
}

function monthCells(date: Date): CalendarCell[] {
  const firstDay = monthStart(date);
  const offset = firstDay.getUTCDay();
  return Array.from({ length: 42 }, (_, index) => {
    const day = addDays(firstDay, index - offset);
    return {
      date: dateKey(day),
      day: day.getUTCDate(),
      inMonth: day.getUTCMonth() === date.getUTCMonth(),
    };
  });
}

function weekCells(date: Date): CalendarCell[] {
  const selected = new Date(`${dateKey(date)}T00:00:00.000Z`);
  const start = addDays(selected, -selected.getUTCDay());
  return Array.from({ length: 7 }, (_, index) => {
    const day = addDays(start, index);
    return { date: dateKey(day), day: day.getUTCDate(), inMonth: day.getUTCMonth() === date.getUTCMonth() };
  });
}

function monthLabel(date: Date): string {
  return new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric", timeZone: "UTC" }).format(date);
}

function dateLabel(value: string, options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }): string {
  return new Intl.DateTimeFormat(undefined, { ...options, timeZone: "UTC" }).format(new Date(`${value}T00:00:00.000Z`));
}

function emptyDraft(noteDate: string): NoteDraft {
  return { noteDate, title: "", body: "", tag: "Other", pinned: false, reminderDate: "", link: "" };
}

function draftFromNote(note: StudentNote): NoteDraft {
  return {
    noteDate: note.noteDate,
    title: note.title,
    body: note.body,
    tag: note.tag,
    pinned: note.pinned,
    reminderDate: note.reminderDate ?? "",
    link: note.linkedDay ? `day:${note.linkedDay}` : note.linkedConceptSlug ? `concept:${note.linkedConceptSlug}` : "",
  };
}

function studyDateMap(value: unknown): Map<string, number> {
  if (!isRecord(value)) return new Map();
  return new Map(normalizeArrayField<unknown>(value, "studyMinutesByDate").flatMap((row) => (
    isRecord(row) && typeof row.date === "string" && typeof row.minutes === "number"
      ? [[row.date, row.minutes] as const]
      : []
  )));
}

function noteInput(draft: NoteDraft): StudentNoteInput {
  const [linkType, linkValue] = draft.link.split(":");
  return {
    noteDate: draft.noteDate,
    title: draft.title,
    body: draft.body,
    tag: draft.tag,
    pinned: draft.pinned,
    reminderDate: draft.reminderDate || null,
    linkedDay: linkType === "day" ? Number(linkValue) : null,
    linkedConceptSlug: linkType === "concept" ? linkValue ?? null : null,
  };
}

export function StudentNotesWidget({
  session,
  onOpenCalendar,
}: {
  session: Session;
  onOpenCalendar: (date?: string) => void;
}) {
  const [notes, setNotes] = useState<StudentNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    void api<unknown>(session, "/student-notes/upcoming")
      .then((response) => {
        if (active) setNotes(parseNotes(response));
      })
      .catch((cause: unknown) => {
        console.error("Could not load upcoming private notes", cause);
        if (active) setError(cause instanceof Error ? cause.message : "Your notes could not be loaded.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [retry, session]);

  return (
    <section className="glass-card dashboard-notes-widget" aria-labelledby="dashboard-notes-title" aria-busy={loading}>
      <div className="dashboard-notes-heading">
        <div><span className="card-kicker">PERSONAL NOTES</span><h2 id="dashboard-notes-title">Pinned &amp; upcoming</h2></div>
        <button type="button" className="text-button" onClick={() => onOpenCalendar()}>Open calendar <span aria-hidden="true">→</span></button>
      </div>
      {loading ? (
        <p className="dashboard-notes-state" role="status">Loading your notes…</p>
      ) : error ? (
        <div className="dashboard-notes-state" role="alert">
          <span>{error}</span>
          <button type="button" className="text-button" onClick={() => setRetry((value) => value + 1)}>Retry</button>
        </div>
      ) : notes.length ? (
        <ul className="dashboard-notes-list">
          {notes.slice(0, 5).map((note) => (
            <li key={note.id}>
              <button type="button" onClick={() => onOpenCalendar(note.noteDate)}>
                <span className="dashboard-note-mark" aria-hidden="true">{note.pinned ? <Pin size={14} /> : <CalendarDays size={14} />}</span>
                <span className="dashboard-note-copy"><strong>{note.title}</strong><small>{note.reminderDate ? `Reminder ${dateLabel(note.reminderDate)}` : dateLabel(note.noteDate)} · {note.tag}</small></span>
                {note.reminderDate && <Bell size={14} aria-label="Has a reminder" />}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="dashboard-notes-state">
          <span>No pinned notes or reminders yet.</span>
          <button type="button" className="text-button" onClick={() => onOpenCalendar()}>Add a note</button>
        </div>
      )}
    </section>
  );
}

export default function StudentCalendar({
  session,
  initialDate,
  onBack,
  onOpenDay,
  onOpenConcept,
}: {
  session: Session;
  initialDate?: string | null;
  onBack: () => void;
  onOpenDay: (day: number) => void;
  onOpenConcept: (slug: string) => void;
}) {
  const today = localDateKey(new Date());
  const [month, setMonth] = useState(() => monthStart(new Date(`${initialDate ?? today}T00:00:00.000Z`)));
  const [selectedDate, setSelectedDate] = useState(initialDate ?? today);
  const [notes, setNotes] = useState<StudentNote[]>([]);
  const [highlights, setHighlights] = useState<StudentNote[]>([]);
  const [searchResults, setSearchResults] = useState<StudentNote[]>([]);
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [draft, setDraft] = useState(() => emptyDraft(initialDate ?? today));
  const [days, setDays] = useState<RoadmapDay[]>([]);
  const [concepts, setConcepts] = useState<ConceptOption[]>([]);
  const [studyMinutes, setStudyMinutes] = useState<Map<string, number>>(new Map());
  const [loading, setLoading] = useState(true);
  const [studyLoading, setStudyLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [studyError, setStudyError] = useState("");
  const [message, setMessage] = useState("");
  const [retry, setRetry] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [weekView, setWeekView] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const bounds = useMemo(() => monthBounds(month), [month]);
  const allMonthCells = useMemo(() => monthCells(month), [month]);
  const visibleCells = weekView ? weekCells(new Date(`${selectedDate}T00:00:00.000Z`)) : allMonthCells;
  const notesByDate = useMemo(() => {
    const map = new Map<string, StudentNote[]>();
    for (const note of notes) {
      for (const date of new Set([note.noteDate, note.reminderDate].filter((value): value is string => Boolean(value)))) {
        map.set(date, [...(map.get(date) ?? []), note]);
      }
    }
    return map;
  }, [notes]);
  const notesForSelectedDate = notesByDate.get(selectedDate) ?? [];
  const activeNote = [...notes, ...highlights, ...searchResults].find((note) => note.id === activeNoteId) ?? null;
  const pinnedImportant = useMemo(() => {
    const unique = new Map<string, StudentNote>();
    for (const note of [...highlights, ...notes]) {
      if (note.pinned || note.tag === "Important") unique.set(note.id, note);
    }
    return [...unique.values()].slice(0, 8);
  }, [highlights, notes]);

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const media = window.matchMedia("(max-width: 640px)");
    const update = () => setWeekView(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!initialDate) return;
    setSelectedDate(initialDate);
    setMonth(monthStart(new Date(`${initialDate}T00:00:00.000Z`)));
  }, [initialDate]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    const query = `/student-notes?month=${encodeURIComponent(`${bounds.from.slice(0, 7)}`)}`;
    void Promise.all([
      api<unknown>(session, query).then(parseNotes),
      api<unknown>(session, "/student-notes/highlights").then(parseNotes),
    ])
      .then(([monthNotes, importantNotes]) => {
        if (!active) return;
        const merged = new Map<string, StudentNote>();
        for (const note of [...monthNotes, ...importantNotes]) merged.set(note.id, note);
        setNotes([...merged.values()]);
        setHighlights(importantNotes);
      })
      .catch((cause: unknown) => {
        console.error("Could not load private calendar notes", cause);
        if (active) setError(cause instanceof Error ? cause.message : "Your notes could not be loaded.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [bounds.from, retry, session]);

  useEffect(() => {
    let active = true;
    setStudyLoading(true);
    setStudyError("");
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    void api<unknown>(session, `/analytics/progress?from=${bounds.from}&to=${bounds.to}&timeZone=${encodeURIComponent(timeZone)}`)
      .then((response) => { if (active) setStudyMinutes(studyDateMap(response)); })
      .catch((cause: unknown) => {
        console.error("Could not load study markers for the calendar", cause);
        if (active) setStudyError(cause instanceof Error ? cause.message : "Study markers could not be loaded.");
      })
      .finally(() => { if (active) setStudyLoading(false); });
    return () => { active = false; };
  }, [bounds.from, bounds.to, retry, session]);

  useEffect(() => {
    let active = true;
    void Promise.all([
      api<unknown>(session, "/roadmap"),
      api<unknown>(session, "/concepts"),
    ]).then(([roadmapValue, conceptValue]) => {
      if (!active) return;
      setDays(normalizeRoadmapDays(roadmapValue));
      const conceptRows = normalizeArrayField<unknown>(conceptValue, "concepts");
      setConcepts(conceptRows.flatMap((row) => (
        isRecord(row) && typeof row.slug === "string" && typeof row.title === "string"
          ? [{ slug: row.slug, title: row.title }]
          : []
      )));
    }).catch((cause: unknown) => {
      console.error("Could not load note link options", cause);
    });
    return () => { active = false; };
  }, [session]);

  useEffect(() => {
    const note = activeNoteId ? [...notes, ...highlights, ...searchResults].find((item) => item.id === activeNoteId) : null;
    setDraft(note ? draftFromNote(note) : emptyDraft(selectedDate));
    setConfirmDelete(false);
  }, [activeNoteId, highlights, notes, searchResults, selectedDate]);

  const performSearch = async () => {
    setSearchLoading(true);
    setSearchError("");
    try {
      const response = await api<unknown>(session, `/student-notes/search?q=${encodeURIComponent(searchQuery)}`);
      setSearchResults(parseNotes(response));
    } catch (cause) {
      console.error("Could not search private notes", cause);
      setSearchError(cause instanceof Error ? cause.message : "Search failed. Please retry.");
    } finally {
      setSearchLoading(false);
    }
  };

  const loadSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void performSearch();
  };

  const selectNote = (note: StudentNote) => {
    setMonth(monthStart(new Date(`${note.noteDate}T00:00:00.000Z`)));
    setSelectedDate(note.noteDate);
    setActiveNoteId(note.id);
    setNotes((current) => [...current.filter((item) => item.id !== note.id), note]);
  };

  const selectDate = (date: string) => {
    setSelectedDate(date);
    setActiveNoteId((notesByDate.get(date) ?? [])[0]?.id ?? null);
    setMessage("");
  };

  const changeMonth = (amount: number) => {
    setMonth((current) => new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth() + amount, 1)));
    setSelectedDate((current) => {
      const candidate = new Date(`${current}T00:00:00.000Z`);
      return dateKey(new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + amount, Math.min(candidate.getUTCDate(), 28))));
    });
    setActiveNoteId(null);
  };

  const saveNote = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const method = activeNoteId ? "PUT" : "POST";
      const path = activeNoteId ? `/student-notes/${encodeURIComponent(activeNoteId)}` : "/student-notes";
      const response = await api<unknown>(session, path, {
        method,
        body: JSON.stringify(noteInput(draft)),
      });
      if (!isRecord(response)) throw new Error("The note was saved, but its response could not be read.");
      const savedNote = normalizeStudentNote(response.note);
      if (!savedNote) throw new Error("The note was saved, but its response was incomplete.");
      setNotes((current) => [...current.filter((note) => note.id !== savedNote.id), savedNote]);
      setHighlights((current) => savedNote.pinned || savedNote.tag === "Important"
        ? [...current.filter((note) => note.id !== savedNote.id), savedNote]
        : current.filter((note) => note.id !== savedNote.id));
      setActiveNoteId(savedNote.id);
      setSelectedDate(savedNote.noteDate);
      setMonth(monthStart(new Date(`${savedNote.noteDate}T00:00:00.000Z`)));
      setMessage("Note saved privately.");
    } catch (cause) {
      console.error("Could not save private note", cause);
      setError(cause instanceof Error ? cause.message : "Your note could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  const deleteNote = async () => {
    if (!activeNoteId) return;
    setSaving(true);
    setError("");
    try {
      await api<unknown>(session, `/student-notes/${encodeURIComponent(activeNoteId)}`, { method: "DELETE" });
      setNotes((current) => current.filter((note) => note.id !== activeNoteId));
      setHighlights((current) => current.filter((note) => note.id !== activeNoteId));
      setSearchResults((current) => current.filter((note) => note.id !== activeNoteId));
      setActiveNoteId(null);
      setConfirmDelete(false);
      setMessage("Note deleted.");
    } catch (cause) {
      console.error("Could not delete private note", cause);
      setError(cause instanceof Error ? cause.message : "Your note could not be deleted.");
    } finally {
      setSaving(false);
    }
  };

  const startNewNote = () => {
    setActiveNoteId(null);
    setDraft(emptyDraft(selectedDate));
    setConfirmDelete(false);
    setMessage("");
  };

  return (
    <section className="student-calendar-page page-enter" aria-labelledby="student-calendar-title">
      <header className="student-calendar-header">
        <div>
          <span className="eyebrow">YOUR PERSONAL STUDY SPACE</span>
          <h1 id="student-calendar-title">Calendar &amp; notes</h1>
          <p>Plan your study, save a question, or pin something you want to revisit. Notes stay private to your account.</p>
        </div>
        <button type="button" className="secondary-button" onClick={onBack}>Back to dashboard</button>
      </header>

      <section className="student-notes-search glass-card" aria-label="Search your notes">
        <form onSubmit={(event) => void loadSearch(event)}>
          <label htmlFor="student-notes-search">Search notes</label>
          <div className="student-notes-search-control">
            <Search size={17} aria-hidden="true" />
            <input id="student-notes-search" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} minLength={2} maxLength={100} placeholder="Search titles and note text" />
            <button type="submit" className="secondary-button compact" disabled={searchLoading || searchQuery.trim().length < 2}>{searchLoading ? "Searching…" : "Search"}</button>
          </div>
        </form>
        {searchError && <p className="calendar-error" role="alert">{searchError}<button type="button" className="text-action" onClick={() => void performSearch()}>Retry</button></p>}
        {searchResults.length > 0 && (
          <div className="student-note-search-results" aria-label="Search results" aria-live="polite" role="region">
            <div className="student-note-list-heading"><strong>Search results</strong><button type="button" className="icon-button" aria-label="Clear search results" onClick={() => setSearchResults([])}><X size={15} /></button></div>
            {searchResults.map((note) => <button key={note.id} type="button" className="student-note-result" onClick={() => selectNote(note)}><span><strong>{note.title}</strong><small>{dateLabel(note.noteDate)} · {note.tag}</small></span><ChevronRight size={16} aria-hidden="true" /></button>)}
          </div>
        )}
      </section>

      <div className="student-calendar-layout">
        <section className="glass-card student-calendar-card" aria-label="Study calendar">
          <div className="student-calendar-controls">
            <div className="calendar-month-controls">
              <button type="button" className="calendar-nav-button" aria-label="Previous month" onClick={() => changeMonth(-1)}><ChevronLeft size={17} /></button>
              <h2>{monthLabel(month)}</h2>
              <button type="button" className="calendar-nav-button" aria-label="Next month" onClick={() => changeMonth(1)}><ChevronRight size={17} /></button>
            </div>
            <div className="calendar-view-switch" role="group" aria-label="Calendar view">
              <button type="button" aria-pressed={!weekView} onClick={() => setWeekView(false)}>Month</button>
              <button type="button" aria-pressed={weekView} onClick={() => setWeekView(true)}>Week</button>
            </div>
          </div>
          <div className="student-calendar-weekdays" aria-hidden="true">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => <span key={day}>{day}</span>)}
          </div>
          <div className={`student-calendar-grid ${weekView ? "student-calendar-week-view" : ""}`} aria-label={weekView ? "Week view" : "Month view"}>
            {visibleCells.map((cell) => {
              const dateNotes = notesByDate.get(cell.date) ?? [];
              const studied = (studyMinutes.get(cell.date) ?? 0) > 0;
              const hasReminder = dateNotes.some((note) => note.reminderDate === cell.date);
              return (
                <button
                  type="button"
                  key={cell.date}
                  className={[
                    "student-calendar-day",
                    cell.inMonth ? "" : "student-calendar-day-outside",
                    selectedDate === cell.date ? "student-calendar-day-selected" : "",
                    today === cell.date ? "student-calendar-day-today" : "",
                  ].filter(Boolean).join(" ")}
                  aria-label={`${dateLabel(cell.date, { weekday: "long", month: "long", day: "numeric" })}${studied ? ", studied" : ""}${dateNotes.length ? `, ${dateNotes.length} note${dateNotes.length === 1 ? "" : "s"}` : ""}${hasReminder ? ", reminder" : ""}`}
                  aria-current={today === cell.date ? "date" : undefined}
                  aria-pressed={selectedDate === cell.date}
                  onClick={() => selectDate(cell.date)}
                >
                  <span>{cell.day}</span>
                  <span className="student-calendar-day-marks" aria-hidden="true">
                    {studied && <i className="study-day-dot" />}
                    {dateNotes.some((note) => note.noteDate === cell.date) && <i className="note-day-dot" />}
                    {hasReminder && <Bell size={11} />}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="student-calendar-legend" aria-label="Calendar markers">
            <span><i className="study-day-dot" /> Studied</span>
            <span><i className="note-day-dot" /> Note</span>
            <span><Bell size={12} /> Reminder</span>
          </div>
          {studyLoading && <p className="calendar-loading" role="status">Loading study activity…</p>}
          {studyError && <p className="calendar-error" role="alert">{studyError}<button type="button" className="text-action" onClick={() => setRetry((value) => value + 1)}>Retry</button></p>}
        </section>

        <aside className="glass-card student-calendar-side-panel" aria-labelledby="selected-calendar-date">
          <div className="student-calendar-selected-heading">
            <div><span className="card-kicker">SELECTED DATE</span><h2 id="selected-calendar-date">{dateLabel(selectedDate, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</h2></div>
            <button type="button" className="primary-button compact" onClick={startNewNote}><Plus size={15} aria-hidden="true" />New note</button>
          </div>
          {error && <div className="calendar-error" role="alert"><span>{error}</span><button type="button" className="text-action" onClick={() => setRetry((value) => value + 1)}>Retry</button></div>}
          {message && <p className="calendar-note-status" role="status">{message}</p>}
          {loading ? <p className="calendar-loading" role="status">Loading your notes…</p> : notesForSelectedDate.length > 0 ? (
            <div className="student-calendar-date-notes" aria-label="Notes for selected date">
              {notesForSelectedDate.map((note) => (
                <button type="button" key={note.id} className={`student-calendar-note-choice ${activeNoteId === note.id ? "is-selected" : ""}`} onClick={() => setActiveNoteId(note.id)}>
                  <span><strong>{note.title}</strong><small>{note.reminderDate === selectedDate && note.noteDate !== selectedDate ? "Reminder" : note.tag}{note.pinned ? " · Pinned" : ""}</small></span>
                  {note.pinned && <Pin size={13} aria-label="Pinned" />}
                </button>
              ))}
            </div>
          ) : !activeNoteId ? (
            <p className="student-calendar-empty">No note for this date yet. Add one to remember a useful idea or question.</p>
          ) : null}
          <form className="student-note-editor" onSubmit={(event) => void saveNote(event)}>
            <label htmlFor="student-note-title">Title</label>
            <input id="student-note-title" required maxLength={120} value={draft.title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} placeholder="A short title" />
            <label htmlFor="student-note-body">Note</label>
            <textarea id="student-note-body" required maxLength={6000} rows={5} value={draft.body} onChange={(event) => setDraft((current) => ({ ...current, body: event.target.value }))} placeholder="Write a private note…" />
            <div className="student-note-form-grid">
              <label htmlFor="student-note-tag">Tag</label>
              <select id="student-note-tag" value={draft.tag} onChange={(event) => setDraft((current) => ({ ...current, tag: event.target.value as StudentNoteTag }))}>
                {noteTags.map((tag) => <option key={tag} value={tag}>{tag}</option>)}
              </select>
              <label htmlFor="student-note-reminder">Reminder date <span>Optional</span></label>
              <input id="student-note-reminder" type="date" value={draft.reminderDate} onChange={(event) => setDraft((current) => ({ ...current, reminderDate: event.target.value }))} />
              <label htmlFor="student-note-link">Link to a lesson or concept <span>Optional</span></label>
              <select id="student-note-link" value={draft.link} onChange={(event) => setDraft((current) => ({ ...current, link: event.target.value }))}>
                <option value="">No link</option>
                <optgroup label="Lessons">
                  {Array.from({ length: LEARNING_DAYS }, (_, index) => {
                    const dayNumber = index + 1;
                    const day = days.find((item) => item.dayNumber === dayNumber);
                    return <option key={`day-${dayNumber}`} value={`day:${dayNumber}`}>Day {dayNumber}: {day?.title ?? "Learning day"}</option>;
                  })}
                </optgroup>
                {concepts.length > 0 && <optgroup label="Concepts">{concepts.map((concept) => <option key={concept.slug} value={`concept:${concept.slug}`}>{concept.title}</option>)}</optgroup>}
              </select>
            </div>
            {draft.link && (
              <p className="student-note-link-preview">
                <ExternalLink size={13} aria-hidden="true" />
                {draft.link.startsWith("day:") ? `Lesson link: Day ${draft.link.slice(4)}` : `Concept link: ${concepts.find((concept) => concept.slug === draft.link.slice(8))?.title ?? draft.link.slice(8)}`}
              </p>
            )}
            <label className="student-note-pin-toggle"><input type="checkbox" checked={draft.pinned} onChange={(event) => setDraft((current) => ({ ...current, pinned: event.target.checked }))} /><Pin size={14} aria-hidden="true" />Pin this note</label>
            <div className="student-note-form-actions">
              <button type="submit" className="primary-button compact" disabled={saving}>{saving ? "Saving…" : activeNoteId ? "Save changes" : "Save note"}</button>
              {activeNoteId && !confirmDelete && <button type="button" className="quiet-button" onClick={() => setConfirmDelete(true)} disabled={saving}><Trash2 size={14} aria-hidden="true" />Delete</button>}
              {confirmDelete && <span className="student-note-delete-confirm"><span>Delete this note?</span><button type="button" className="text-button" onClick={() => setConfirmDelete(false)}>Cancel</button><button type="button" className="danger-button compact" onClick={() => void deleteNote()} disabled={saving}>Delete</button></span>}
            </div>
            {activeNote?.linkedDay && <button className="student-note-open-link" type="button" onClick={() => onOpenDay(activeNote.linkedDay!)}>Open linked Day {activeNote.linkedDay} <ChevronRight size={14} /></button>}
            {activeNote?.linkedConceptSlug && <button className="student-note-open-link" type="button" onClick={() => onOpenConcept(activeNote.linkedConceptSlug!)}>Open linked concept <ChevronRight size={14} /></button>}
          </form>
        </aside>
      </div>

      <section className="glass-card student-note-highlights" aria-labelledby="student-note-highlights-title">
        <div className="student-calendar-selected-heading">
          <div><span className="card-kicker">QUICK ACCESS</span><h2 id="student-note-highlights-title">Pinned &amp; important</h2></div>
          <button type="button" className="text-button" onClick={() => setRetry((value) => value + 1)} aria-label="Refresh important notes"><RotateCcw size={14} /> Refresh</button>
        </div>
        {loading ? <p className="calendar-loading" role="status">Loading pinned notes…</p> : pinnedImportant.length ? (
          <ul className="student-note-highlight-list">
            {pinnedImportant.map((note) => (
              <li key={note.id}>
                <button type="button" onClick={() => selectNote(note)}>
                  <Pin size={14} aria-hidden="true" />
                  <span><strong>{note.title}</strong><small>{note.tag} · {dateLabel(note.noteDate)}</small></span>
                  <ChevronRight size={15} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : <p className="student-calendar-empty">Pin a note or mark it Important to keep it close.</p>}
      </section>

      <div className="student-calendar-footer-note"><CalendarDays size={14} aria-hidden="true" /> Notes are private and never change course completion, unlocks, XP, streaks, or exam eligibility.</div>
    </section>
  );
}
