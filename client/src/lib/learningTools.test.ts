import { describe, expect, it } from "vitest";
import { explainPythonError, visualizePythonSnippet } from "./learningTools";

describe("Python learning helpers", () => {
  it("explains common tracebacks in English and Hinglish", () => {
    expect(explainPythonError("NameError: name 'score' is not defined")).toMatch(/defined/);
    expect(explainPythonError("ZeroDivisionError: division by zero", "hi")).toMatch(/zero/i);
    expect(explainPythonError("ValueError: invalid literal for int()")).toMatch(/format or range/);
    for (const errorName of ["SyntaxError", "NameError", "IndentationError", "TypeError", "ValueError", "ZeroDivisionError", "IndexError"]) {
      expect(explainPythonError(`${errorName}: sample error`), errorName).not.toMatch(/last traceback line/);
    }
    expect(explainPythonError("some unrelated traceback")).toMatch(/last traceback line/i);
  });

  it("steps through assignments, lists, and small ranges without executing Python", () => {
    const steps = visualizePythonSnippet("numbers = []\nfor i in range(3):\n    numbers.append(i)");
    expect(steps).toHaveLength(4);
    expect(steps.at(-1)?.variables.numbers).toBe("[0, 1, 2]");
  });

  it("rejects snippets that exceed visualization limits", () => {
    expect(() => visualizePythonSnippet("x = 1".repeat(401))).toThrow(/2,000 characters/);
  });
});
