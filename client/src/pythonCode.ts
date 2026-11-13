import type { Monaco } from "@monaco-editor/react";

export type AppTheme = "dark" | "light";

export function getPythonMonacoTheme(theme: AppTheme) {
  return theme === "light" ? "python-mastery-light" : "python-mastery-dark";
}

export function registerPythonMonacoThemes(monaco: Monaco) {
  monaco.editor.defineTheme("python-mastery-dark", {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "comment", foreground: "8794A8", fontStyle: "italic" },
      { token: "keyword", foreground: "C4B5FD" },
      { token: "string", foreground: "A7F3D0" },
      { token: "number", foreground: "FBBF24" },
      { token: "function", foreground: "7DD3FC" },
      { token: "identifier", foreground: "E2E8F0" },
    ],
    colors: {
      "editor.background": "#111827",
      "editor.foreground": "#E2E8F0",
      "editorLineNumber.foreground": "#718096",
      "editorLineNumber.activeForeground": "#CBD5E1",
      "editorCursor.foreground": "#7DD3FC",
      "editor.selectionBackground": "#4C3B8280",
      "editor.lineHighlightBackground": "#1B2636",
    },
  });
  monaco.editor.defineTheme("python-mastery-light", {
    base: "vs",
    inherit: true,
    rules: [
      { token: "comment", foreground: "64748B", fontStyle: "italic" },
      { token: "keyword", foreground: "6D28D9" },
      { token: "string", foreground: "166534" },
      { token: "number", foreground: "9A3412" },
      { token: "function", foreground: "075985" },
      { token: "identifier", foreground: "1E293B" },
    ],
    colors: {
      "editor.background": "#F8FAFC",
      "editor.foreground": "#1E293B",
      "editorLineNumber.foreground": "#64748B",
      "editorLineNumber.activeForeground": "#334155",
      "editorCursor.foreground": "#075985",
      "editor.selectionBackground": "#C4B5FD80",
      "editor.lineHighlightBackground": "#EEF2F7",
    },
  });
}
