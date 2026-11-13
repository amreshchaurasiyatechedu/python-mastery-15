import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import test from "node:test";
import { fileURLToPath } from "node:url";

test("the exam bank has at least three times the drawn questions per section and valid coding references", () => {
  const seedScript = fileURLToPath(new URL("../scripts/seed-exam-bank.mjs", import.meta.url));
  const output = execFileSync(process.execPath, [seedScript, "--validate-only"], { encoding: "utf8" });
  assert.match(output, /"mcq":92/);
  assert.match(output, /"variables":32/);
  assert.match(output, /"collections":32/);
  assert.match(output, /"logic":16/);
  assert.match(output, /"coding":6/);
  assert.match(output, /36 hidden coding test cases/);
});
