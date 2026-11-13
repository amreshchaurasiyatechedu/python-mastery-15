import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { normalizeOutput, runPythonTests, splitStdin } from "./python.worker";

const projectRoot = fileURLToPath(new URL("../../", import.meta.url));

function createLocalPythonRuntime(cwd: string) {
  const globals = new Map<string, unknown>();
  return {
    globals: {
      set(name: string, value: unknown) {
        globals.set(name, value);
      },
    },
    async runPythonAsync() {
      const code = String(globals.get("_pm_code") ?? "");
      const stdin = String(globals.get("_pm_stdin") ?? "");
      const result = spawnSync(process.env.PYTHON || "python", ["-I", "-c", code], {
        input: stdin,
        encoding: "utf8",
        timeout: 5_000,
        windowsHide: true,
        cwd,
      });
      if (result.error) throw result.error;
      if (result.status === 0) {
        const output = globals.get("_pm_output");
        if (typeof output === "function") output(result.stdout);
        return;
      }

      const reportError = globals.get("_pm_error");
      if (typeof reportError === "function") {
        const message = result.stderr.includes("EOFError: EOF when reading a line")
          ? "This example needs input: type it in the input box."
          : result.stderr || "Python execution failed.";
        reportError(message);
      }
    },
  };
}

function readConcepts() {
  const seedDirectory = resolve(projectRoot, "supabase", "seeds");
  return readdirSync(seedDirectory)
    .filter((name) => /^concepts_.+\.json$/.test(name))
    .flatMap((name) => {
      const batch = JSON.parse(readFileSync(join(seedDirectory, name), "utf8")) as {
        concepts?: Array<{
          slug: string;
          exampleCode: string;
          exampleStdin?: string;
          expectedOutput: string;
        }>;
      };
      return batch.concepts ?? [];
    });
}

describe("concept Python worker", () => {
  it("preserves blank input lines and trims only one print newline", () => {
    expect(splitStdin(undefined)).toEqual([]);
    expect(splitStdin("")).toEqual([]);
    expect(splitStdin("Ada\n")).toEqual(["Ada"]);
    expect(splitStdin("Ada\n\n")).toEqual(["Ada", ""]);
    expect(splitStdin("\n")).toEqual([""]);
    expect(normalizeOutput("value  \n\n")).toBe("value  \n");
  });

  it("runs snippets with and without stdin and reports missing input clearly", async () => {
    const runtime = createLocalPythonRuntime(projectRoot);
    const noInput = await runPythonTests(runtime, 'print("Python is ready")', [
      { expectedOutput: "Python is ready" },
    ]);
    expect(noInput[0]).toMatchObject({ actual: "Python is ready", expected: "Python is ready", passed: true });

    const withInput = await runPythonTests(runtime, 'name = input()\nprint(f"Hello, {name}!")', [
      { stdin: "Ada\n", expectedOutput: "Hello, Ada!" },
    ]);
    expect(withInput[0]).toMatchObject({ actual: "Hello, Ada!", passed: true });

    const missingInput = await runPythonTests(runtime, "input()", [{ expectedOutput: "" }]);
    expect(missingInput[0].error).toBe("This example needs input: type it in the input box.");

    const exception = await runPythonTests(runtime, 'raise ValueError("bad value")', [{ expectedOutput: "" }]);
    expect(exception[0].error).toContain("Traceback");
    expect(exception[0].error).toContain("ValueError: bad value");
  });

  it("runs every seeded concept example through the worker runner", async () => {
    const concepts = readConcepts();
    expect(concepts.length).toBeGreaterThan(0);

    for (const concept of concepts) {
      const cwd = concept.slug === "text-file-handling"
        ? mkdtempSync(join(tmpdir(), "python-mastery-example-"))
        : projectRoot;
      try {
        const results = await runPythonTests(createLocalPythonRuntime(cwd), concept.exampleCode, [{
          stdin: concept.exampleStdin ?? "",
          expectedOutput: concept.expectedOutput ?? "",
        }]);
        expect(results[0].error, `${concept.slug} raised an exception`).toBeUndefined();
        expect(results[0].actual, `${concept.slug} output`).toBe(results[0].expected);
        expect(results[0].passed, `${concept.slug} should pass`).toBe(true);
      } finally {
        if (concept.slug === "text-file-handling") rmSync(cwd, { recursive: true, force: true });
      }
    }
  }, 30_000);
});
