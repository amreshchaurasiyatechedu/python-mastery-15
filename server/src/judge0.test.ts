import test from "node:test";
import assert from "node:assert/strict";
import { normalizePracticeOutput } from "./practiceOutput.js";

test("practice output normalization removes only trailing newlines", () => {
  assert.equal(normalizePracticeOutput("answer  \r\n\r\n"), "answer  ");
  assert.equal(normalizePracticeOutput("line one\r\nline two\n"), "line one\nline two");
  assert.equal(normalizePracticeOutput("\n\n"), "");
});

test("practice submissions are regraded server-side without trimming output spaces", async () => {
  const keys = ["SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY", "JUDGE0_URL"];
  const previous = new Map(keys.map((key) => [key, process.env[key]]));
  for (const [key, value] of Object.entries({
    SUPABASE_URL: "https://unit-test.supabase.co",
    SUPABASE_ANON_KEY: "unit-test-anon",
    SUPABASE_SERVICE_ROLE_KEY: "unit-test-service-role",
    JUDGE0_URL: "https://judge0.unit.test",
  })) process.env[key] = value;

  const originalFetch = globalThis.fetch;
  const calls: Array<{ url: string; body: { source_code: string; stdin: string } }> = [];
  globalThis.fetch = async (input, init) => {
    calls.push({
      url: String(input),
      body: JSON.parse(String(init?.body)) as { source_code: string; stdin: string },
    });
    return new Response(JSON.stringify({
      status: { id: 3 },
      stdout: Buffer.from("value  \n").toString("base64"),
    }), { status: 200 });
  };
  try {
    const { runPracticeTests } = await import("./judge0.js");
    const results = await runPracticeTests("print(input())", [
      { stdin: "a", expected_stdout: "value  " },
      { stdin: "b", expected_stdout: "value" },
    ]);
    assert.deepEqual(results, [{ passed: true }, { passed: false }]);
    assert.equal(calls.length, 2);
    assert.ok(calls.every((call) => call.url.includes("/submissions?base64_encoded=true&wait=true")));
    assert.ok(calls.every((call) => Buffer.from(call.body.source_code, "base64").toString() === "print(input())"));
  } finally {
    globalThis.fetch = originalFetch;
    for (const key of keys) {
      const value = previous.get(key);
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
