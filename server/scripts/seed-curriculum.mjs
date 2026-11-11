import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repositoryRoot = resolve(fileURLToPath(new URL("../../", import.meta.url)));
dotenv.config({ path: resolve(repositoryRoot, "server", ".env") });
dotenv.config({ path: resolve(repositoryRoot, ".env") });

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in server/.env or the root .env file.");
}

const curriculum = JSON.parse(
  await readFile(resolve(repositoryRoot, "supabase/seeds/curriculum.json"), "utf8"),
);
const expectedDayNumbers = Array.from({ length: 14 }, (_, index) => index + 1);
if (
  curriculum.version !== 1 ||
  curriculum.days.length !== 14 ||
  curriculum.days.some((day, index) => day.dayNumber !== expectedDayNumbers[index])
) {
  throw new Error("The curriculum must contain exactly Days 1 through 14 in order.");
}

for (const day of curriculum.days) {
  if (
    day.objectives.length < 3 ||
    day.theory.length < 3 ||
    !/Practice questions:\n1\./.test(day.theory.at(-1).body) ||
    day.quiz.length !== 10 ||
    day.dayTest.length < 5 ||
    day.codingChallenges.length < 2
  ) {
    throw new Error(`Day ${day.dayNumber} is missing required curriculum content.`);
  }
  for (const question of [...day.quiz, ...day.dayTest]) {
    if (
      question.length !== 5 ||
      question[1].length !== 4 ||
      !Number.isInteger(question[2]) ||
      question[2] < 0 ||
      question[2] > 3 ||
      !["easy", "medium", "hard"].includes(question[3]) ||
      !question[4]
    ) {
      throw new Error(`A question in Day ${day.dayNumber} is incomplete or invalid.`);
    }
  }
  for (const challenge of day.codingChallenges) {
    if (!challenge.title || !challenge.prompt || challenge.testCases.length < 3) {
      throw new Error(`A coding challenge in Day ${day.dayNumber} needs at least three test cases.`);
    }
  }
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function write(query, context) {
  const { error } = await query;
  if (error) throw new Error(`${context}: ${error.message}`);
}

async function upsertRows(table, rows, onConflict, context) {
  if (rows.length === 0) return;
  await write(
    supabase.from(table).upsert(rows, { onConflict }),
    context,
  );
}

const dayRows = curriculum.days.map((day) => ({
  day_number: day.dayNumber,
  title: day.title,
  summary: `${day.summary}\n\nLearning objectives:\n${day.objectives.map((item) => `- ${item}`).join("\n")}`,
  published: false,
}));
await upsertRows("days", dayRows, "day_number", "Could not stage curriculum days");

for (const day of curriculum.days) {
  const lesson = {
    day_number: day.dayNumber,
    title: day.title,
    summary: day.summary,
    position: 1,
    published: true,
  };
  const { data: lessons, error: lessonError } = await supabase
    .from("lessons")
    .upsert(lesson, { onConflict: "day_number,position" })
    .select("id")
    .single();
  if (lessonError || !lessons) {
    throw new Error(`Could not seed Day ${day.dayNumber} lesson: ${lessonError?.message ?? "No lesson returned."}`);
  }

  const sectionRows = day.theory.map((section, index) => ({
    lesson_id: lessons.id,
    day_number: day.dayNumber,
    title: section.title,
    body: section.body,
    position: index + 1,
    published: true,
  }));
  await upsertRows(
    "lesson_sections",
    sectionRows,
    "lesson_id,position",
    `Could not seed Day ${day.dayNumber} theory`,
  );

  for (const [quizType, title, questions] of [
    ["quiz", `${day.title}: 10-question quiz`, day.quiz],
    ["day_test", `${day.title}: completion test`, day.dayTest],
  ]) {
    const { data: quiz, error: quizError } = await supabase
      .from("quizzes")
      .upsert(
        {
          day_number: day.dayNumber,
          quiz_type: quizType,
          title,
          pass_percent: 70,
          position: 1,
          published: true,
        },
        { onConflict: "day_number,quiz_type,position" },
      )
      .select("id")
      .single();
    if (quizError || !quiz) {
      throw new Error(`Could not seed Day ${day.dayNumber} ${quizType}: ${quizError?.message ?? "No quiz returned."}`);
    }

    const questionRows = questions.map(([prompt, options, correctIndex, difficulty, explanation], index) => ({
      quiz_id: quiz.id,
      position: index + 1,
      prompt,
      options,
      correct_answer: options[correctIndex],
      points: 1,
      difficulty,
      explanation,
      published: true,
    }));
    await upsertRows(
      "questions",
      questionRows,
      "quiz_id,position",
      `Could not seed Day ${day.dayNumber} ${quizType} questions`,
    );
  }

  const problemRows = day.codingChallenges.map((challenge, index) => ({
    day_number: day.dayNumber,
    title: challenge.title,
    prompt: challenge.prompt,
    starter_code: challenge.starterCode,
    position: index + 1,
    published: true,
  }));
  const { data: problems, error: problemsError } = await supabase
    .from("coding_problems")
    .upsert(problemRows, { onConflict: "day_number,position" })
    .select("id,position");
  if (problemsError || !problems) {
    throw new Error(`Could not seed Day ${day.dayNumber} coding challenges: ${problemsError?.message ?? "No challenges returned."}`);
  }

  const testRows = problems.flatMap((problem) => (
    day.codingChallenges[problem.position - 1].testCases.map((testCase, index) => ({
      coding_problem_id: problem.id,
      stdin: testCase.stdin,
      expected_stdout: testCase.expectedStdout,
      position: index + 1,
    }))
  ));
  await upsertRows(
    "test_cases",
    testRows,
    "coding_problem_id,position",
    `Could not seed Day ${day.dayNumber} coding test cases`,
  );
}

for (const dayNumber of expectedDayNumbers) {
  await write(
    supabase.from("days").update({ published: true }).eq("day_number", dayNumber),
    `Could not publish Day ${dayNumber}`,
  );
}

console.info("Seeded and published Days 1–14 with lessons, quizzes, completion tests, challenges, and test cases.");
