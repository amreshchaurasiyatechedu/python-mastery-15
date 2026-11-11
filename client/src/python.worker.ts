interface RunMessage {
  type: "run";
  code: string;
  testCases: Array<{ stdin: string; expectedOutput: string }>;
}

interface PyodideRuntime {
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

let runtimePromise: Promise<PyodideRuntime> | undefined;

async function getRuntime() {
  if (!runtimePromise) {
    const pyodideUrl = new URL("https://cdn.jsdelivr.net/pyodide/v0.27.7/full/pyodide.mjs").href;
    runtimePromise = import(
      /* @vite-ignore */
      pyodideUrl
    ).then(async (module: { loadPyodide: () => Promise<PyodideRuntime> }) => module.loadPyodide());
  }
  return runtimePromise;
}

self.addEventListener("message", async (event: MessageEvent<{ type: "init" } | RunMessage>) => {
  try {
    const pyodide = await getRuntime();
    if (event.data.type === "init") {
      self.postMessage({ type: "ready" });
      return;
    }

    self.postMessage({ type: "started" });
    const results: WorkerTestResult[] = [];
    for (const testCase of event.data.testCases) {
      const inputQueue = testCase.stdin.split(/\r?\n/);
      let inputIndex = 0;
      let capturedOutput = "";
      let capturedError = "";
      pyodide.globals.set("_pm_input", () => inputQueue[inputIndex++] ?? "");
      pyodide.globals.set("_pm_output", (value: string) => { capturedOutput += value; });
      pyodide.globals.set("_pm_error", (value: string) => { capturedError = value; });
      pyodide.globals.set("_pm_code", event.data.code);

      try {
        await pyodide.runPythonAsync(`
import builtins, traceback
_pm_old_input = builtins.input
_pm_old_print = builtins.print
def _pm_read(prompt=""):
    if prompt:
        _pm_output(prompt)
    return _pm_input()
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
except BaseException:
    _pm_error(traceback.format_exc())
finally:
    builtins.input = _pm_old_input
    builtins.print = _pm_old_print
`);
      } catch (error) {
        capturedError = error instanceof Error ? error.message : "Python execution failed.";
      }

      const actual = capturedOutput.replace(/\r\n/g, "\n").trimEnd();
      const expected = testCase.expectedOutput.replace(/\r\n/g, "\n").trimEnd();
      results.push({
        actual,
        expected,
        passed: !capturedError && actual === expected,
        ...(capturedError ? { error: capturedError } : {}),
      });
    }
    self.postMessage({ type: "result", results });
  } catch (error) {
    self.postMessage({
      type: "error",
      error: error instanceof Error ? error.message : "Python runtime failed.",
    });
  }
});
