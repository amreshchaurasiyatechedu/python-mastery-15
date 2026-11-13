import { afterEach, describe, expect, it, vi } from "vitest";
import { runPythonSnippet, runPythonTestsInWorker } from "./pythonRunner";

class MockWorker {
  private messageListener: ((event: MessageEvent) => void) | null = null;
  postedMessage: { code: string; testCases: Array<{ stdin: string; expectedOutput: string }> } | null = null;
  terminated = false;

  addEventListener(type: string, listener: EventListenerOrEventListenerObject) {
    if (type === "message" && typeof listener === "function") {
      this.messageListener = listener as (event: MessageEvent) => void;
    }
  }

  postMessage(message: { code: string; testCases: Array<{ stdin: string; expectedOutput: string }> }) {
    this.postedMessage = message;
    this.messageListener?.({ data: { type: "started" } } as MessageEvent);
    this.messageListener?.({
      data: {
        type: "result",
        results: [{
          actual: message.testCases[0].stdin === "" ? "Python is ready" : `Hello, ${message.testCases[0].stdin.trim()}!`,
          expected: "",
          passed: true,
        }],
      },
    } as MessageEvent);
  }

  terminate() {
    this.terminated = true;
  }
}

describe("shared Python runner", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("runs snippets with empty or supplied stdin through the shared worker", async () => {
    const workers: MockWorker[] = [];
    vi.stubGlobal("window", {
      setTimeout: globalThis.setTimeout,
      clearTimeout: globalThis.clearTimeout,
    });
    vi.stubGlobal("Worker", class extends MockWorker {
      constructor() {
        super();
        workers.push(this);
      }
    });

    await expect(runPythonSnippet('print("Python is ready")', "")).resolves.toEqual({
      output: "Python is ready",
    });
    await expect(runPythonSnippet("name = input()", "Ada\n")).resolves.toEqual({
      output: "Hello, Ada!",
    });
    expect(workers[0].postedMessage?.testCases).toEqual([{ stdin: "", expectedOutput: "" }]);
    expect(workers[1].postedMessage?.testCases).toEqual([{ stdin: "Ada\n", expectedOutput: "" }]);
    expect(workers.every((worker) => worker.terminated)).toBe(true);
  });

  it("terminates a worker after the five-second execution limit", async () => {
    vi.useFakeTimers();
    const workers: Array<{ terminated: boolean }> = [];
    vi.stubGlobal("window", {
      setTimeout: globalThis.setTimeout,
      clearTimeout: globalThis.clearTimeout,
    });
    vi.stubGlobal("Worker", class {
      private messageListener: ((event: MessageEvent) => void) | null = null;
      terminated = false;

      constructor() {
        workers.push(this);
      }

      addEventListener(type: string, listener: EventListenerOrEventListenerObject) {
        if (type === "message" && typeof listener === "function") {
          this.messageListener = listener as (event: MessageEvent) => void;
        }
      }

      postMessage() {
        this.messageListener?.({ data: { type: "started" } } as MessageEvent);
      }

      terminate() {
        this.terminated = true;
      }
    });

    const result = runPythonTestsInWorker("while True: pass", [{ input: "", expectedOutput: "" }]);
    await vi.advanceTimersByTimeAsync(5_000);
    await expect(result).resolves.toMatchObject([{ error: "Execution stopped after 5 seconds." }]);
    expect(workers[0].terminated).toBe(true);
    vi.useRealTimers();
  });
});
