const stopWords = new Set([
  "a", "an", "and", "as", "at", "by", "for", "from", "in", "into", "of", "on",
  "or", "the", "to", "using", "when", "with", "your",
]);

const topicAliases = {
  setup: ["install", "installation", "editor", "terminal"],
  installation: ["install", "installation", "setup"],
  editor: ["editor", "visual studio code", "vscode", "vs code"],
  run: ["run", "execute", "execution"],
  script: ["script", "program", "file"],
  print: ["print", "display", "output"],
  output: ["output", "display", "print"],
  statements: ["statement", "statements", "instruction"],
  keywords: ["keyword", "keywords", "reserved word"],
  indentation: ["indentation", "indent", "indented", "spaces"],
  comments: ["comment", "comments"],
  identifiers: ["identifier", "identifiers", "name", "names"],
  naming: ["name", "names", "identifier", "snake_case"],
  readability: ["readable", "readability", "clarity", "understand", "comment"],
  checks: ["check", "checks", "test", "verify"],
  values: ["value", "values", "data"],
  types: ["type", "types", "str", "int", "float", "bool"],
  constants: ["constant", "constants", "convention"],
  inspect: ["inspect", "type", "type()"],
  read: ["read", "input", "receive"],
  write: ["write", "writing", "written"],
  convert: ["convert", "conversion", "int", "float"],
  boundary: ["boundary", "input", "validate", "validation"],
  format: ["format", "formatted", "f-string"],
  assumptions: ["assumption", "invalid", "validate", "check"],
  arithmetic: ["arithmetic", "calculate", "addition", "multiplication"],
  assignment: ["assignment", "assign", "augmented", "+=", "="],
  comparison: ["comparison", "compare", "==", "<", ">"],
  operators: ["operator", "operators", "precedence"],
  order: ["order", "precedence", "parentheses"],
  logic: ["logic", "logical", "boolean", "condition"],
  bitwise: ["bitwise", "binary", "bits"],
  membership: ["membership", "member", "in"],
  identity: ["identity", "same object", "is"],
  condition: ["condition", "if", "branch"],
  nested: ["nested", "inside", "inner"],
  shorthand: ["short-hand", "conditional expression", "ternary"],
  ternary: ["ternary", "conditional expression"],
  matchcase: ["match-case", "match", "case"],
  loop: ["loop", "iteration", "repeat"],
  loops: ["loop", "loops", "iteration", "repeat"],
  range: ["range", "range()"],
  progress: ["progress", "update", "state"],
  stopping: ["stop", "stopping", "condition", "termination"],
  control: ["break", "continue", "pass", "control"],
  list: ["list", "lists", "sequence"],
  lists: ["list", "lists", "sequence"],
  methods: ["method", "methods", "append", "remove", "sort"],
  sort: ["sort", "sorted", "sorting"],
  sorting: ["sort", "sorted", "sorting"],
  comprehension: ["comprehension", "comprehensions"],
  nestedlist: ["nested list", "matrix", "row", "column"],
  matrix: ["matrix", "row", "column"],
  tuple: ["tuple", "tuples", "unpack"],
  tuples: ["tuple", "tuples", "unpack"],
  set: ["set", "sets", "unique", "duplicates"],
  sets: ["set", "sets", "unique", "duplicates"],
  dictionary: ["dictionary", "dictionaries", "mapping", "key", "value"],
  dictionaries: ["dictionary", "dictionaries", "mapping", "key", "value"],
  frequency: ["count", "frequency", "dictionary", "mapping"],
  function: ["function", "functions", "def", "call"],
  functions: ["function", "functions", "def", "call"],
  parameter: ["parameter", "parameters", "argument"],
  parameters: ["parameter", "parameters", "argument"],
  return: ["return", "returns", "result"],
  scope: ["scope", "local", "global"],
  lambda: ["lambda", "anonymous function"],
  recursion: ["recursion", "recursive", "base case"],
  builtin: ["built-in", "builtin", "zip", "enumerate", "map", "filter"],
  pattern: ["pattern", "patterns", "row", "column"],
  clarity: ["clarity", "clear", "readable"],
  frequencies: ["frequency", "frequencies", "count"],
  factorial: ["factorial", "n!"],
  fibonacci: ["fibonacci", "sequence"],
  prime: ["prime", "divisor"],
  armstrong: ["armstrong", "digit"],
  palindrome: ["palindrome", "reverse"],
  gcd: ["gcd", "greatest common divisor"],
  lcm: ["lcm", "least common multiple"],
  search: ["search", "linear", "binary"],
  complexity: ["complexity", "time complexity", "growth"],
  algorithm: ["algorithm", "sort", "search"],
  bubble: ["bubble sort", "swap"],
  selection: ["selection sort", "minimum"],
  insertion: ["insertion sort", "insert"],
  merge: ["merge sort", "merge"],
  quick: ["quick sort", "partition"],
  module: ["module", "import"],
  modules: ["module", "modules", "import"],
  pip: ["pip", "install package"],
  virtual: ["virtual environment", "venv"],
  exception: ["exception", "except", "error", "try"],
  exceptions: ["exception", "except", "error", "try"],
  file: ["file", "open", "read", "write"],
  files: ["file", "open", "read", "write"],
  csv: ["csv", "comma-separated"],
  json: ["json", "structured data"],
  class: ["class", "classes", "object"],
  classes: ["class", "classes", "object"],
  object: ["object", "instance", "class"],
  inheritance: ["inheritance", "inherit", "subclass"],
  polymorphism: ["polymorphism", "override"],
};

function normalizeText(value) {
  return String(value ?? "").toLowerCase().replace(/[_-]+/g, " ").replace(/[^\p{L}\p{N}]+/gu, " ").replace(/\s+/g, " ").trim();
}

function containsTerm(text, term) {
  const words = term.split(" ");
  if (words.length > 1) return text.includes(` ${term} `);
  const forms = [term, `${term}s`, `${term}es`, `${term}ed`, `${term}ing`];
  if (term.endsWith("y")) forms.push(`${term.slice(0, -1)}ies`);
  return forms.some((form) => text.includes(` ${form} `));
}

export function getTopicGroups(title) {
  let normalized = normalizeText(title)
    .replace(/\bset up\b/g, "setup")
    .replace(/\bvs code\b/g, "editor")
    .replace(/\bshort hand\b/g, "shorthand")
    .replace(/\bmatch case\b/g, "matchcase")
    .replace(/\bnested lists?\b/g, "nestedlist")
    .replace(/\bbuilt in\b/g, "builtin");

  if (/^what python does$/.test(normalized)) {
    return [["interpreter", "programming language", "executes statements"]];
  }
  normalized = normalized.replace(/\bpython\b/g, " ");
  const words = normalized.split(" ").filter((word) => word && !stopWords.has(word));
  const groups = [];
  const seen = new Set();
  for (const word of words) {
    const key = word.replace(/[().]/g, "");
    if (seen.has(key)) continue;
    seen.add(key);
    const group = topicAliases[key] ?? [word];
    groups.push(group.map(normalizeText));
  }
  return groups;
}

export function topicMatchScore(title, text) {
  const normalizedText = ` ${normalizeText(text)} `;
  const groups = getTopicGroups(title);
  if (!groups.length) return { matched: 0, required: 1, total: 0, ratio: 0 };
  const matched = groups.filter((group) => group.some((term) => containsTerm(normalizedText, term))).length;
  const required = 1;
  return { matched, required, total: groups.length, ratio: matched / groups.length };
}

export function sectionBodyMatchesTitle(title, body) {
  const score = topicMatchScore(title, body);
  return score.matched >= score.required;
}

export function findSectionMismatches(days, resolveBody) {
  return days.flatMap((day) => {
    if ([11, 20, 29].includes(day.dayNumber)) return [];
    return day.sections.flatMap((title, index) => {
      const body = resolveBody(day, title, index);
      return sectionBodyMatchesTitle(title, body)
        ? []
        : [{ dayNumber: day.dayNumber, title, body, score: topicMatchScore(title, body) }];
    });
  });
}

export function chooseSectionConcept(title, candidates) {
  return candidates
    .map((concept, index) => ({
      concept,
      index,
      score: topicMatchScore(
        title,
        `${concept.title ?? ""} ${concept.summary ?? ""} ${concept.explanation ?? ""} ${concept.syntax ?? ""}`,
      ),
    }))
    .sort((left, right) => (
      right.score.matched - left.score.matched || left.index - right.index
    ))[0]?.concept;
}
