// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { Session } from "@supabase/supabase-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { StudentNote, StudentNoteInput } from "@python-mastery/contracts";
import StudentCalendar from "./StudentCalendar";

const session = { access_token: "test-session-token" } as Session;

function jsonResponse(payload: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => payload,
  } as Response;
}

function installCalendarApi() {
  const savedNotes: StudentNote[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const path = url.pathname.replace("/api", "");
    const method = init?.method ?? "GET";
    if (path === "/student-notes" && method === "GET") return jsonResponse({ notes: savedNotes });
    if (path === "/student-notes/highlights" || path === "/student-notes/upcoming") return jsonResponse({ notes: savedNotes });
    if (path === "/analytics/progress") return jsonResponse({ studyMinutesByDate: [] });
    if (path === "/roadmap") return jsonResponse({ days: [] });
    if (path === "/concepts") return jsonResponse({ concepts: [{ slug: "loops", title: "Loops" }] });
    if (path === "/student-notes/search") {
      const query = url.searchParams.get("q")?.toLocaleLowerCase() ?? "";
      return jsonResponse({ notes: savedNotes.filter((note) => `${note.title} ${note.body}`.toLocaleLowerCase().includes(query)) });
    }
    if (path === "/student-notes" && method === "POST") {
      const inputValue = JSON.parse(String(init?.body)) as StudentNoteInput;
      const now = "2026-11-13T12:00:00.000Z";
      const note: StudentNote = {
        id: "00000000-0000-4000-8000-000000000001",
        ...inputValue,
        reminderDate: inputValue.reminderDate ?? null,
        linkedDay: inputValue.linkedDay ?? null,
        linkedConceptSlug: inputValue.linkedConceptSlug ?? null,
        createdAt: now,
        updatedAt: now,
      };
      savedNotes.push(note);
      return jsonResponse({ note }, 201);
    }
    if (path.startsWith("/student-notes/") && method === "PUT") {
      const id = decodeURIComponent(path.split("/").pop() ?? "");
      const index = savedNotes.findIndex((note) => note.id === id);
      if (index < 0) return jsonResponse({ error: "not found" }, 404);
      const inputValue = JSON.parse(String(init?.body)) as StudentNoteInput;
      const note = { ...savedNotes[index]!, ...inputValue, updatedAt: "2026-11-13T12:05:00.000Z" };
      savedNotes[index] = note;
      return jsonResponse({ note });
    }
    if (path.startsWith("/student-notes/") && method === "DELETE") {
      const id = decodeURIComponent(path.split("/").pop() ?? "");
      const index = savedNotes.findIndex((note) => note.id === id);
      if (index >= 0) savedNotes.splice(index, 1);
      return jsonResponse({ deleted: true });
    }
    return jsonResponse({ error: `Unexpected test request: ${method} ${path}` }, 500);
  });
  vi.stubGlobal("fetch", fetchMock);
  return { fetchMock, savedNotes };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("private student calendar", () => {
  it("creates, searches, edits, and deletes a note through the API", async () => {
    const { fetchMock, savedNotes } = installCalendarApi();
    render(
      <StudentCalendar
        session={session}
        initialDate="2026-11-13"
        onBack={() => undefined}
        onOpenDay={() => undefined}
        onOpenConcept={() => undefined}
      />,
    );

    await screen.findByText(/No note for this date yet/);
    fireEvent.click(screen.getByRole("button", { name: "New note" }));
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Review loops" } });
    fireEvent.change(screen.getByLabelText("Note"), { target: { value: "Revisit for-loop examples." } });
    fireEvent.change(screen.getByLabelText("Tag"), { target: { value: "Revision" } });
    fireEvent.change(screen.getByLabelText(/Reminder date/), { target: { value: "2026-11-15" } });
    fireEvent.change(screen.getByLabelText("Link to a lesson or concept Optional"), { target: { value: "concept:loops" } });
    fireEvent.click(screen.getByLabelText("Pin this note"));
    fireEvent.click(screen.getByRole("button", { name: "Save note" }));

    await screen.findByText("Note saved privately.");
    expect(savedNotes).toHaveLength(1);
    expect(savedNotes[0]?.linkedConceptSlug).toBe("loops");
    const createCall = fetchMock.mock.calls.find(([input, init]) => (
      new URL(String(input)).pathname.endsWith("/student-notes") && init?.method === "POST"
    ));
    expect(createCall).toBeDefined();
    expect(JSON.parse(String(createCall?.[1]?.body))).toMatchObject({
      title: "Review loops",
      pinned: true,
      reminderDate: "2026-11-15",
      linkedConceptSlug: "loops",
    });

    fireEvent.change(screen.getByLabelText("Search notes"), { target: { value: "loops" } });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    const searchResults = await screen.findByRole("region", { name: "Search results" });
    fireEvent.click(within(searchResults).getByRole("button", { name: /Review loops/ }));
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Review loops carefully" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(savedNotes[0]?.title).toBe("Review loops carefully"));

    await screen.findByText("Note saved privately.");
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(await screen.findByText(/Delete this note\?/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(savedNotes).toHaveLength(0));
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === "DELETE")).toBe(true);
  });

  it("shows a retryable error when private notes fail to load", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const path = new URL(String(input)).pathname.replace("/api", "");
      return path === "/student-notes"
        ? jsonResponse({ error: "temporarily unavailable" }, 503)
        : jsonResponse({ notes: [] });
    });
    vi.stubGlobal("fetch", fetchMock);
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(
      <StudentCalendar
        session={session}
        initialDate="2026-11-13"
        onBack={() => undefined}
        onOpenDay={() => undefined}
        onOpenConcept={() => undefined}
      />,
    );
    expect(await screen.findByRole("alert")).toBeTruthy();
    const firstCallCount = fetchMock.mock.calls.length;
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(fetchMock.mock.calls.length).toBeGreaterThan(firstCallCount));
    consoleError.mockRestore();
  });
});
