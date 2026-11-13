import assert from "node:assert/strict";
import test from "node:test";
import { getCorsOrigins } from "./cors.js";

test("development CORS allows localhost and loopback Vite origins", () => {
  assert.deepEqual(
    getCorsOrigins("https://example.test", undefined, true),
    ["https://example.test", "http://localhost:5173", "http://127.0.0.1:5173"],
  );
});

test("comma-separated CORS origins are trimmed and deduplicated", () => {
  assert.deepEqual(
    getCorsOrigins("http://localhost:5173, http://127.0.0.1:5173", undefined, false),
    ["http://localhost:5173", "http://127.0.0.1:5173"],
  );
});

test("production requires an explicit origin and rejects paths", () => {
  assert.throws(() => getCorsOrigins(undefined, undefined, false), /CORS_ORIGIN/);
  assert.throws(() => getCorsOrigins("http://localhost:5173/path", undefined, false), /origins/);
});
