import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

type CurriculumQuestion = [
  prompt: string,
  options: string[],
  correctIndex: number,
  difficulty: "easy" | "medium" | "hard",
  explanation: string,
];

interface CurriculumDay {
  dayNumber: number;
  title: string;
  objectives: string[];
  theory: Array<{ title: string; body: string }>;
  quiz: CurriculumQuestion[];
  dayTest: CurriculumQuestion[];
  codingChallenges: Array<{
    title: string;
    prompt: string;
    starterCode: string;
    testCases: Array<{ stdin: string; expectedStdout: string }>;
  }>;
}

const curriculum = JSON.parse(
  readFileSync(new URL("../../supabase/seeds/curriculum.json", import.meta.url), "utf8"),
) as { version: number; days: CurriculumDay[] };

test("curriculum contains complete, ordered Days 1 through 14", () => {
  assert.equal(curriculum.version, 1);
  assert.deepEqual(
    curriculum.days.map((day) => day.dayNumber),
    Array.from({ length: 14 }, (_, index) => index + 1),
  );

  for (const day of curriculum.days) {
    assert.ok(day.title.length > 0);
    assert.ok(day.objectives.length >= 3, `Day ${day.dayNumber} needs objectives`);
    assert.ok(day.theory.length >= 3, `Day ${day.dayNumber} needs detailed theory`);
    assert.match(day.theory.at(-1)?.body ?? "", /Practice questions:\n1\./);
    assert.match(day.theory.at(-1)?.body ?? "", /\n5\./);
    assert.match(day.theory[1].body, /Example:/);
    assert.ok(day.theory.some((section) => /Real-world use/.test(section.title)) || /Real-world use/.test(day.theory.at(-1)?.body ?? ""));
  }
});

test("each day has a 10-question graded quiz and a difficulty-balanced completion test", () => {
  for (const day of curriculum.days) {
    assert.equal(day.quiz.length, 10, `Day ${day.dayNumber} quiz must have 10 questions`);
    assert.ok(day.dayTest.length >= 5, `Day ${day.dayNumber} needs a completion test`);
    for (const [assessmentName, questions] of [["quiz", day.quiz], ["day test", day.dayTest]] as const) {
      for (const [index, question] of questions.entries()) {
        assert.ok(question[0], `Day ${day.dayNumber} ${assessmentName} question ${index + 1} needs a prompt`);
        assert.equal(question[1].length, 4);
        assert.ok(question[2] >= 0 && question[2] < question[1].length);
        assert.ok(["easy", "medium", "hard"].includes(question[3]));
        assert.ok(question[4].length > 0);
      }
    }
    assert.deepEqual(
      new Set(day.quiz.map((question) => question[3])),
      new Set(["easy", "medium", "hard"]),
      `Day ${day.dayNumber} quiz must include all difficulty levels`,
    );
  }
});

test("each day has at least two sandbox challenges with three test cases each", () => {
  for (const day of curriculum.days) {
    assert.ok(day.codingChallenges.length >= 2, `Day ${day.dayNumber} needs coding challenges`);
    for (const challenge of day.codingChallenges) {
      assert.ok(challenge.title);
      assert.ok(challenge.prompt);
      assert.ok(challenge.starterCode);
      assert.ok(challenge.testCases.length >= 3);
      for (const testCase of challenge.testCases) {
        assert.equal(typeof testCase.stdin, "string");
        assert.equal(typeof testCase.expectedStdout, "string");
      }
    }
  }
});
