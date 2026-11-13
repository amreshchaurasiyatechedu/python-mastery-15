export interface PythonTestCase {
  input: string;
  expectedOutput: string;
}

export interface PythonTestResult {
  actual: string;
  expected: string;
  passed: boolean;
  error?: string;
}

interface WorkerMessage {
  type: "started" | "result" | "error";
  results?: PythonTestResult[];
  error?: string;
}

export function runPythonTestsInWorker(
  code: string,
  testCases: PythonTestCase[],
): Promise<PythonTestResult[]> {
  return new Promise((resolve) => {
    const worker = new Worker(new URL("../python.worker.ts", import.meta.url), { type: "module" });
    let completed = false;
    let executionTimeout: number | undefined;
    let loadingTimeout: number | undefined;
    const failedResults = (error: string) => testCases.map((testCase) => ({
      actual: "",
      expected: testCase.expectedOutput,
      passed: false,
      error,
    }));
    const finish = (results: PythonTestResult[]) => {
      if (completed) return;
      completed = true;
      if (loadingTimeout !== undefined) window.clearTimeout(loadingTimeout);
      if (executionTimeout !== undefined) window.clearTimeout(executionTimeout);
      worker.terminate();
      resolve(results);
    };

    loadingTimeout = window.setTimeout(
      () => finish(failedResults("Loading Python took too long. Check your connection and try again.")),
      60_000,
    );
    worker.addEventListener("message", (event: MessageEvent<WorkerMessage>) => {
      if (event.data.type === "started") {
        if (loadingTimeout !== undefined) window.clearTimeout(loadingTimeout);
        loadingTimeout = undefined;
        executionTimeout = window.setTimeout(
          () => finish(failedResults("Execution stopped after 5 seconds.")),
          5_000,
        );
      } else if (event.data.type === "result") {
        finish(event.data.results ?? failedResults("The Python worker returned no test results."));
      } else if (event.data.type === "error") {
        finish(failedResults(event.data.error ?? "Python execution failed."));
      }
    });
    worker.addEventListener("error", () => finish(failedResults("The Python worker stopped unexpectedly.")));
    worker.postMessage({
      type: "run",
      code,
      testCases: testCases.map(({ input, expectedOutput }) => ({
        stdin: input,
        expectedOutput,
      })),
    });
  });
}

export async function runPythonSnippet(code: string, input: string) {
  const [result] = await runPythonTestsInWorker(code, [{ input, expectedOutput: "" }]);
  return {
    output: result?.actual ?? "",
    ...(result?.error ? { error: result.error } : {}),
  };
}
