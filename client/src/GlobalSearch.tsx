import { useCallback, useEffect, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import type { TryItExample } from "./TryItWorkspace";
import { api } from "./lib/api";
import { normalizeArrayField } from "./lib/normalizers";

interface SearchResult {
  id: string;
  type: "lesson" | "concept" | "example" | "course-topic";
  title: string;
  description: string;
  dayNumber: number | null;
  locked: boolean;
  conceptSlug?: string;
  targetId?: string;
  code?: string;
  input?: string;
  expectedOutput?: string;
  runnable?: boolean;
  runLocalNote?: string | null;
  moduleSlug?: string;
  topicSlug?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeSearchResults(value: unknown): SearchResult[] {
  const rows = normalizeArrayField<unknown>(value, "results");
  const results = rows.filter((item): item is SearchResult => (
    isRecord(item)
    && typeof item.id === "string"
    && (item.type === "lesson" || item.type === "concept" || item.type === "example" || item.type === "course-topic")
    && typeof item.title === "string"
    && typeof item.description === "string"
    && (item.dayNumber === null || typeof item.dayNumber === "number")
    && typeof item.locked === "boolean"
    && (item.type !== "lesson" || typeof item.dayNumber === "number")
    && (item.type !== "concept" || typeof item.conceptSlug === "string")
    && (item.type !== "course-topic" || (typeof item.moduleSlug === "string" && typeof item.topicSlug === "string"))
  ));
  if (results.length !== rows.length) {
    console.error("Search API response contained invalid results; invalid rows were omitted.");
  }
  return results;
}

export default function GlobalSearch({
  session,
  onOpenDay,
  onOpenConcept,
  onOpenCourseTopic,
  onTryExample,
}: {
  session: Session;
  onOpenDay: (day: number, targetId?: string) => void;
  onOpenConcept: (slug: string) => void;
  onOpenCourseTopic: (moduleSlug: string, topicSlug: string) => void;
  onTryExample: (example: TryItExample, conceptSlug?: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
    setResults([]);
    setError("");
    window.requestAnimationFrame(() => triggerRef.current?.focus());
  }, []);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen(true);
      }
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [close]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open || query.trim().length < 2) {
      setResults([]);
      setError("");
      setLoading(false);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const response = await api<unknown>(
          session,
          `/search?q=${encodeURIComponent(query.trim())}`,
        );
        if (!cancelled) {
          setResults(normalizeSearchResults(response));
          setActiveIndex(0);
        }
      } catch (reason) {
        if (!cancelled) {
          setResults([]);
          setError(reason instanceof Error ? reason.message : "Could not search learning content.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, query, session]);

  const activate = (result: SearchResult) => {
    if (result.locked) return;
    close();
    if (result.type === "example") {
      onTryExample({
        title: result.title,
        code: result.code ?? "",
        input: result.input ?? "",
        expectedOutput: result.expectedOutput ?? "",
        runnable: result.runnable !== false,
        runLocalNote: result.runLocalNote,
      }, result.conceptSlug);
    } else if (result.type === "concept" && result.conceptSlug) {
      onOpenConcept(result.conceptSlug);
    } else if (result.type === "course-topic" && result.moduleSlug && result.topicSlug) {
      onOpenCourseTopic(result.moduleSlug, result.topicSlug);
    } else if (result.dayNumber !== null) {
      onOpenDay(result.dayNumber, result.targetId);
    }
  };

  const handleResultKeys = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" && results.length) {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % results.length);
    } else if (event.key === "ArrowUp" && results.length) {
      event.preventDefault();
      setActiveIndex((index) => (index - 1 + results.length) % results.length);
    } else if (event.key === "Enter" && results[activeIndex]) {
      event.preventDefault();
      activate(results[activeIndex]);
    }
  };

  return (
    <>
      <button ref={triggerRef} type="button" className="global-search-trigger" onClick={() => setOpen(true)} aria-keyshortcuts="Control+K Meta+K">
        <span aria-hidden="true">⌕</span> Search <kbd>Ctrl K</kbd>
      </button>
      {open && (
        <div className="global-search-overlay" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) close();
        }}>
          <section className="global-search-dialog" role="dialog" aria-modal="true" aria-labelledby="global-search-title">
            <h2 id="global-search-title" className="sr-only">Search learning content</h2>
            <label className="global-search-input-wrap">
              <span aria-hidden="true">⌕</span>
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={handleResultKeys}
                placeholder="Search concepts, lessons, examples, and course topics…"
                aria-label="Search concepts, lessons, examples, and course topics"
                aria-controls="global-search-results"
                aria-activedescendant={results[activeIndex] ? `search-result-${results[activeIndex].id}` : undefined}
                role="combobox"
                aria-expanded={open && query.trim().length >= 2}
                aria-autocomplete="list"
              />
              <kbd>ESC</kbd>
            </label>
            <div id="global-search-results" className="global-search-results" role="listbox" aria-label="Search results">
              {loading && <p className="global-search-status" role="status">Searching…</p>}
              {error && <div className="global-search-error" role="alert">{error}<button type="button" className="text-action" onClick={() => setQuery((value) => `${value} `)}>Retry</button></div>}
              {!loading && !error && query.trim().length < 2 && <p className="global-search-status">Type at least two characters to search.</p>}
              {!loading && !error && query.trim().length >= 2 && results.length === 0 && <p className="global-search-status">No matching learning content found.</p>}
              {results.map((result, index) => (
                <button
                  type="button"
                  id={`search-result-${result.id}`}
                  role="option"
                  aria-selected={activeIndex === index}
                  key={`${result.type}-${result.id}`}
                  className={`global-search-result${activeIndex === index ? " global-search-result-active" : ""}`}
                  disabled={result.locked}
                  onMouseMove={() => setActiveIndex(index)}
                  onClick={() => activate(result)}
                >
                  <span className="global-search-result-type">{result.type === "course-topic" ? "Complete Course" : result.type}{result.dayNumber ? ` · Day ${result.dayNumber}` : ""}{result.locked ? " · Locked" : ""}</span>
                  <strong>{result.title}</strong>
                  <small>{result.description}</small>
                  <span className="global-search-result-action">{result.type === "example" ? "Open in Try it →" : result.type === "concept" ? "Open concept →" : result.type === "course-topic" ? "Open Complete Course topic →" : "Open lesson →"}</span>
                </button>
              ))}
            </div>
            <footer className="global-search-footer"><span>↑ ↓ Navigate</span><span>Enter Open</span><span>Esc Close</span></footer>
          </section>
        </div>
      )}
    </>
  );
}
