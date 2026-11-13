import { config } from "./config.js";
import { HttpError } from "./http.js";
import { normalizePracticeOutput } from "./practiceOutput.js";

export interface HiddenTest {
  stdin: string;
  expected_stdout: string;
}

export interface HiddenTestResult {
  passed: boolean;
}

function decodeOutput(value: string | null) {
  return value ? Buffer.from(value, "base64").toString("utf8").trimEnd() : "";
}

function decodePracticeOutput(value: string | null) {
  return value ? Buffer.from(value, "base64").toString("utf8") : "";
}

export async function runHiddenTests(code: string, tests: HiddenTest[]): Promise<HiddenTestResult[]> {
  if (tests.length === 0) throw new HttpError(500, "This exercise has no configured test cases.");

  const results: HiddenTestResult[] = [];
  for (const test of tests) {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (config.JUDGE0_API_KEY) {
      headers["X-RapidAPI-Key"] = config.JUDGE0_API_KEY;
      if (config.JUDGE0_RAPIDAPI_HOST) {
        headers["X-RapidAPI-Host"] = config.JUDGE0_RAPIDAPI_HOST;
      }
    }

    let response: Response;
    try {
      response = await fetch(
        `${config.JUDGE0_URL.replace(/\/$/, "")}/submissions?base64_encoded=true&wait=true`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            source_code: Buffer.from(code).toString("base64"),
            language_id: config.JUDGE0_PYTHON_LANGUAGE_ID,
            stdin: Buffer.from(test.stdin).toString("base64"),
          }),
          signal: AbortSignal.timeout(20_000),
        },
      );
    } catch (error) {
      console.error("Judge0 request failed", error);
      throw new HttpError(502, "The sandbox grader is currently unavailable.");
    }

    if (!response.ok) {
      console.error("Judge0 returned an unsuccessful response", response.status);
      throw new HttpError(502, "The sandbox grader could not process this submission.");
    }

    const result = (await response.json()) as {
      status?: { id?: number };
      stdout?: string | null;
    };
    results.push({
      passed: result.status?.id === 3 && decodeOutput(result.stdout ?? null) === test.expected_stdout.trimEnd(),
    });
  }

  return results;
}

export async function runPracticeTests(code: string, tests: HiddenTest[]): Promise<HiddenTestResult[]> {
  if (tests.length === 0) throw new HttpError(400, "This practice problem has no visible test cases.");

  const results: HiddenTestResult[] = [];
  for (const test of tests) {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (config.JUDGE0_API_KEY) {
      headers["X-RapidAPI-Key"] = config.JUDGE0_API_KEY;
      if (config.JUDGE0_RAPIDAPI_HOST) headers["X-RapidAPI-Host"] = config.JUDGE0_RAPIDAPI_HOST;
    }

    let response: Response;
    try {
      response = await fetch(
        `${config.JUDGE0_URL.replace(/\/$/, "")}/submissions?base64_encoded=true&wait=true`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            source_code: Buffer.from(code).toString("base64"),
            language_id: config.JUDGE0_PYTHON_LANGUAGE_ID,
            stdin: Buffer.from(test.stdin).toString("base64"),
          }),
          signal: AbortSignal.timeout(20_000),
        },
      );
    } catch (error) {
      console.error("Practice sandbox request failed", error);
      throw new HttpError(502, "The practice sandbox is currently unavailable.");
    }

    if (!response.ok) {
      console.error("Practice sandbox returned an unsuccessful response", response.status);
      throw new HttpError(502, "The practice sandbox could not process this submission.");
    }

    const result = await response.json() as { status?: { id?: number }; stdout?: string | null };
    results.push({
      passed: result.status?.id === 3
        && normalizePracticeOutput(decodePracticeOutput(result.stdout ?? null))
          === normalizePracticeOutput(test.expected_stdout),
    });
  }
  return results;
}

export async function passesHiddenTests(code: string, tests: HiddenTest[]) {
  if (tests.length === 0) throw new HttpError(500, "This exercise has no configured test cases.");
  for (const test of tests) {
    const [result] = await runHiddenTests(code, [test]);
    if (!result.passed) return false;
  }
  return true;
}
