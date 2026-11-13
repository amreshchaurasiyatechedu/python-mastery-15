import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";
import { CURRICULUM_VERSION, LEARNING_DAYS } from "@python-mastery/contracts";
import { fileURLToPath } from "node:url";

interface CurriculumPlanDay {
  dayNumber: number;
  week: number;
  title: string;
  concepts: string[];
  examples: string[];
  challengeConcepts: string[];
  sections: string[];
  assignment: { title: string; prompt: string; checklist: string[]; cheatSheet: string };
}

const curriculum = JSON.parse(
  readFileSync(new URL("../../supabase/seeds/curriculum_plan_30_days.json", import.meta.url), "utf8"),
) as { version: number; days: CurriculumPlanDay[] };

test("the published plan has 29 ordered days, three theory-free checkpoints, and required activities", () => {
  assert.equal(curriculum.version, CURRICULUM_VERSION);
  assert.deepEqual(
    curriculum.days.map((day) => day.dayNumber),
    Array.from({ length: LEARNING_DAYS }, (_, index) => index + 1),
  );
  assert.deepEqual(
    curriculum.days.filter((day) => day.sections.length === 0).map((day) => day.dayNumber),
    [11, 20, 29],
  );

  for (const day of curriculum.days) {
    const checkpoint = [11, 20, 29].includes(day.dayNumber);
    assert.ok(day.title, `Day ${day.dayNumber} needs a title`);
    assert.ok(day.examples.length, `Day ${day.dayNumber} needs an example`);
    assert.ok(day.challengeConcepts.length, `Day ${day.dayNumber} needs challenge concepts`);
    assert.equal(checkpoint
      ? day.sections.length === 0
      : day.sections.length >= 4 && day.sections.length <= 5, true,
      `Day ${day.dayNumber} has the wrong theory-section count`);
    assert.ok(day.assignment.title && day.assignment.prompt && day.assignment.cheatSheet);
    assert.ok(day.assignment.checklist.length);
  }
});

test("the v2 seed validates five-question warm-ups and the complete 29-day plan", () => {
  const seedScript = fileURLToPath(new URL("../scripts/seed-curriculum.mjs", import.meta.url));
  const output = execFileSync(process.execPath, [seedScript, "--validate-only"], { encoding: "utf8" });
  assert.match(output, /Validated curriculum v2 all days: 29 days, 660 assessment questions, 87 linked practice challenges\./);
});

test("the curriculum validator supports six independently seedable day batches", () => {
  const seedScript = fileURLToPath(new URL("../scripts/seed-curriculum.mjs", import.meta.url));
  const ranges = [[1, 5], [6, 10], [11, 15], [16, 20], [21, 25], [26, 29]];
  ranges.forEach(([firstDay, lastDay], index) => {
    const output = execFileSync(process.execPath, [seedScript, `--batch=${index + 1}`, "--validate-only"], { encoding: "utf8" });
    assert.match(output, new RegExp(`Validated curriculum v2 batch ${index + 1}, Days ${firstDay}-${lastDay}:`));
  });
});

