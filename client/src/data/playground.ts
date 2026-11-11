export interface PlaygroundTestCase {
  stdin: string;
  expectedOutput: string;
}

export interface PlaygroundChallenge {
  id: string;
  title: string;
  instructions: string;
  starterCode: string;
  sampleCode: string;
  testCases: PlaygroundTestCase[];
}

export const playgroundChallenges: PlaygroundChallenge[] = [
  {
    id: "greeting",
    title: "Personal greeting",
    instructions: "Read a name from standard input and print Hello, NAME! exactly. Try names with spaces and punctuation.",
    starterCode: "name = input()\n# Print the greeting\n",
    sampleCode: "name = input()\nprint(f\"Hello, {name}!\")\n",
    testCases: [
      { stdin: "Ari", expectedOutput: "Hello, Ari!" },
      { stdin: "Sam Lee", expectedOutput: "Hello, Sam Lee!" },
      { stdin: "Python learner", expectedOutput: "Hello, Python learner!" },
    ],
  },
  {
    id: "two-number-sum",
    title: "Two-number sum",
    instructions: "Read two integers on separate lines and print their sum. The values can be negative or zero.",
    starterCode: "first = int(input())\nsecond = int(input())\n# Print their sum\n",
    sampleCode: "first = int(input())\nsecond = int(input())\nprint(first + second)\n",
    testCases: [
      { stdin: "2\n3", expectedOutput: "5" },
      { stdin: "-4\n9", expectedOutput: "5" },
      { stdin: "0\n0", expectedOutput: "0" },
    ],
  },
  {
    id: "factorial",
    title: "Factorial",
    instructions: "Read a non-negative integer n and print n factorial. Remember that 0! is 1.",
    starterCode: "n = int(input())\nresult = 1\n# Multiply the values from 1 through n\nprint(result)\n",
    sampleCode: "n = int(input())\nresult = 1\nfor value in range(1, n + 1):\n    result *= value\nprint(result)\n",
    testCases: [
      { stdin: "0", expectedOutput: "1" },
      { stdin: "1", expectedOutput: "1" },
      { stdin: "5", expectedOutput: "120" },
    ],
  },
];
