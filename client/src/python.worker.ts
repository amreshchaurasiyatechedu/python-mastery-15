interface RunMessage {
  type: "run";
  code?: unknown;
  testCases?: unknown;
}

interface PythonRuntime {
  runPythonAsync(source: string): Promise<unknown>;
  globals: {
    set(name: string, value: unknown): void;
  };
}

interface WorkerTestResult {
  actual: string;
  expected: string;
  passed: boolean;
  error?: string;
}

interface RawTestCase {
  stdin?: unknown;
  input?: unknown;
  expectedOutput?: unknown;
}

export function splitStdin(stdin: unknown): string[] {
  if (typeof stdin !== "string" || stdin.length === 0) return [];
  const lines = stdin.replace(/\r\n/g, "\n").split("\n");
  if (lines[lines.length - 1] === "") lines.pop();
  return lines;
}

export function normalizeOutput(output: unknown): string {
  if (typeof output !== "string") return "";
  const normalized = output.replace(/\r\n/g, "\n");
  return normalized.endsWith("\n") ? normalized.slice(0, -1) : normalized;
}

export async function runPythonTests(
  pyodide: PythonRuntime,
  source: unknown,
  rawTestCases: unknown,
): Promise<WorkerTestResult[]> {
  const testCases: RawTestCase[] = Array.isArray(rawTestCases) && rawTestCases.length
    ? rawTestCases
    : [{}];
  const code = typeof source === "string" ? source : "";
  const results: WorkerTestResult[] = [];

  for (const rawTestCase of testCases) {
    const testCase = typeof rawTestCase === "object" && rawTestCase !== null
      ? rawTestCase as RawTestCase
      : {};
    const stdin = typeof testCase.stdin === "string"
      ? testCase.stdin
      : typeof testCase.input === "string"
        ? testCase.input
        : "";
    const expected = normalizeOutput(testCase.expectedOutput);
    const inputQueue = splitStdin(stdin);
    let inputIndex = 0;
    let capturedOutput = "";
    let capturedError = "";
    pyodide.globals.set("_pm_input", () => inputIndex < inputQueue.length ? inputQueue[inputIndex++] : null);
    pyodide.globals.set("_pm_output", (value: string) => { capturedOutput += value; });
    pyodide.globals.set("_pm_error", (value: string) => { capturedError = value; });
    pyodide.globals.set("_pm_code", code);
    pyodide.globals.set("_pm_stdin", stdin);

    try {
      await pyodide.runPythonAsync(`
import builtins, traceback
_pm_old_input = builtins.input
_pm_old_print = builtins.print
class _PMInputRequiredError(Exception):
    pass
def _pm_read(prompt=""):
    if prompt:
        _pm_output(prompt)
    line = _pm_input()
    if line is None:
        raise _PMInputRequiredError("This example needs input: type it in the input box.")
    return line
class _PMWriter:
    def write(self, text):
        _pm_output(text)
        return len(text)
    def flush(self):
        pass
builtins.input = _pm_read
def _pm_print(*args, **kwargs):
    kwargs["file"] = _PMWriter()
    _pm_old_print(*args, **kwargs)
builtins.print = _pm_print
try:
    exec(compile(_pm_code, "<playground>", "exec"), {"__name__": "__main__"})
except _PMInputRequiredError as error:
    _pm_error(str(error))
except BaseException:
    _pm_error(traceback.format_exc())
finally:
    builtins.input = _pm_old_input
    builtins.print = _pm_old_print
`);
    } catch (error) {
      capturedError = error instanceof Error ? error.message : "Python execution failed.";
    }

    const actual = normalizeOutput(capturedOutput);
    results.push({
      actual,
      expected,
      passed: !capturedError && actual === expected,
      ...(capturedError ? { error: capturedError } : {}),
    });
  }
  return results;
}

interface PyodideModule {
  loadPyodide: () => Promise<PythonRuntime>;
}

let runtimePromise: Promise<PythonRuntime> | undefined;

async function getRuntime() {
  if (!runtimePromise) {
    const pyodideUrl = new URL("https://cdn.jsdelivr.net/pyodide/v0.27.7/full/pyodide.mjs").href;
    runtimePromise = import(
      /* @vite-ignore */
      pyodideUrl
    ).then((module: PyodideModule) => module.loadPyodide());
  }
  return runtimePromise;
}

if (typeof self !== "undefined" && typeof document === "undefined") {
  self.addEventListener("message", async (event: MessageEvent<{ type: "init" } | RunMessage>) => {
    try {
      const pyodide = await getRuntime();
      if (event.data?.type === "init") {
        self.postMessage({ type: "ready" });
        return;
      }

      self.postMessage({ type: "started" });
      const results = await runPythonTests(pyodide, event.data?.type === "run" ? event.data.code : "", event.data?.type === "run" ? event.data.testCases : []);
      self.postMessage({ type: "result", results });
    } catch (error) {
      self.postMessage({
        type: "error",
        error: error instanceof Error ? error.message : "Python runtime failed.",
      });
    }
  });
}
