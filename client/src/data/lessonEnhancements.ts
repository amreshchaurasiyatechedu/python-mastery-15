export interface LessonMistake {
  wrong: string;
  correct: string;
  explanation: string;
}

export interface LessonPrediction {
  code: string;
  expectedOutput: string;
}

export interface LessonEnhancement {
  shortAnswers: string[];
  commonMistakes: LessonMistake[];
  cheatSheet: string;
  prediction: LessonPrediction;
  analogy?: string;
  visual?: "variable" | "loop";
  whyItMatters: string;
}

export const lessonEnhancements: Record<number, LessonEnhancement> = {
  1: {
    shortAnswers: [
      'For example: print("I am Mina, and I am learning Python to automate small tasks.")',
      'For example: product_name = "Notebook", quantity = 2, unit_price = 3.5; print each value.',
      "7 is an int; \"7\" is a str because quotation marks make it text.",
      'For example: # Store the learner\'s current score',
      "birth_year is descriptive, uses snake_case, and does not begin with a digit.",
    ],
    commonMistakes: [
      { wrong: "2nd_score = 10", correct: "second_score = 10", explanation: "A Python identifier cannot begin with a digit." },
      { wrong: 'age = "7"\nprint(age + 1)', correct: "age = 7\nprint(age + 1)", explanation: "Quoted digits are text; use an integer for arithmetic." },
    ],
    cheatSheet: 'print("Hello")       # display text\nname = "Mina"         # str\ncount = 3             # int\nprice = 2.5           # float\nready = True          # bool\nprint(type(price))',
    prediction: { code: 'name = "Mina"\nlessons = 3\nprint(f"{name}: {lessons}")', expectedOutput: "Mina: 3" },
    visual: "variable",
    analogy: "A variable is like a labelled box: the name helps you find the value inside.",
    whyItMatters: "Readable names and basic types help you understand what your program stores and prints.",
  },
  2: {
    shortAnswers: [
      "temperature = float(input()) reads text and converts it to a decimal number.",
      "/ performs true division (7 / 2 is 3.5); // floors the quotient (7 // 2 is 3).",
      "price * 0.85 leaves 85% of the original price after a 15% discount.",
      "input() returns str, so int() converts the age text before numeric addition.",
      'f"${amount:.2f}" displays the amount with exactly two decimal places.',
    ],
    commonMistakes: [
      { wrong: 'age = input()\nprint(age + 1)', correct: "age = int(input())\nprint(age + 1)", explanation: "Convert numeric input before doing arithmetic." },
      { wrong: "discounted = price * 15 / 100", correct: "discounted = price * 0.85", explanation: "The first expression calculates the discount amount, not the remaining price." },
    ],
    cheatSheet: 'raw = input()\ncount = int(raw)\nprice = float(input())\nwhole = 7 // 2\nremainder = 7 % 2\nformatted = f"{price:.2f}"',
    prediction: { code: "print(7 / 2)\nprint(7 // 2)\nprint(7 % 2)", expectedOutput: "3.5\n3\n1" },
    whyItMatters: "Input conversion and clear expressions turn user-provided text into reliable calculations.",
  },
  3: {
    shortAnswers: [
      'if number % 2 == 0: print("even")\nelse: print("odd")',
      "elif checks another condition only when earlier if/elif branches did not match.",
      "if age >= 18 and has_ticket: lets the user enter.",
      "Check >= 90 first because a score of 95 also satisfies >= 80.",
      'Falsey examples: 0 and ""; truthy examples: 1 and "hello".',
    ],
    commonMistakes: [
      { wrong: "if score = 90:", correct: "if score == 90:", explanation: "Use == to compare; = assigns a value." },
      { wrong: "if score >= 80:\n    grade = 'B'\nelif score >= 90:\n    grade = 'A'", correct: "if score >= 90:\n    grade = 'A'\nelif score >= 80:\n    grade = 'B'", explanation: "Put the more specific, higher threshold first." },
    ],
    cheatSheet: 'if condition:\n    ...\nelif other_condition:\n    ...\nelse:\n    ...\n\n# Combine conditions: and, or, not\n# Compare values with ==, !=, <, <=, >, >=',
    prediction: { code: 'score = 82\nif score >= 90:\n    print("A")\nelif score >= 80:\n    print("B")\nelse:\n    print("Keep practicing")', expectedOutput: "B" },
    whyItMatters: "Conditions let your program respond differently to real inputs and business rules.",
  },
  4: {
    shortAnswers: [
      "range(2, 7, 2) produces 2, 4, and 6; the stop value 7 is excluded.",
      "Use total = 0, then add each number in range(1, 11) to total.",
      "Update the value used by the condition so the loop eventually becomes false.",
      "break exits the nearest loop; continue skips to its next iteration.",
      "Use while when the number of repetitions depends on a condition or user input.",
    ],
    commonMistakes: [
      { wrong: "for number in range(1, 10):", correct: "for number in range(1, 11):", explanation: "range excludes its stop value, so use 11 to include 10." },
      { wrong: "while count < 5:\n    print(count)", correct: "while count < 5:\n    print(count)\n    count += 1", explanation: "Change the loop condition state to avoid an infinite loop." },
    ],
    cheatSheet: 'for item in items:\n    ...\n\nfor number in range(start, stop, step):\n    ...\n\nwhile condition:\n    ...\n\nbreak     # exit loop\ncontinue  # skip to next iteration',
    prediction: { code: "print(list(range(2, 7, 2)))", expectedOutput: "[2, 4, 6]" },
    visual: "loop",
    analogy: "A loop is like a checklist you revisit, handling one item on each pass.",
    whyItMatters: "Loops let you repeat a reliable step across many values without copying code.",
  },
  5: {
    shortAnswers: [
      "text[-1] selects the final character.",
      '"abcdef"[1:4] is "bcd"; the stop index 4 is excluded.',
      "Strings are immutable; strip() and lower() return new strings instead of changing name.",
      'parts = line.split(",") splits the line at each comma.',
      "text[::-1] creates a reversed string using a step of -1.",
    ],
    commonMistakes: [
      { wrong: 'word[0] = "P"', correct: 'word = "P" + word[1:]', explanation: "Strings cannot be changed one character at a time." },
      { wrong: "clean = text.strip; ", correct: "clean = text.strip()", explanation: "Call the method with parentheses to get its returned string." },
    ],
    cheatSheet: 'text[0]       # first character\ntext[-1]      # last character\ntext[1:4]     # slice; stop is excluded\ntext[::-1]    # reverse\ntext.strip()  # trim edge whitespace\ntext.split(",")',
    prediction: { code: 'word = "python"\nprint(word[-1], word[1:4])', expectedOutput: "n yth" },
    whyItMatters: "String operations help you clean, compare, and present text without losing the original value.",
  },
  6: {
    shortAnswers: [
      "append(x) adds x as one item; extend(iterable) adds each item from the iterable.",
      "pop() removes and returns the last item by default.",
      "Assignment copies a reference, so both names can point to the same mutable list.",
      "sort() changes a list in place and returns None; sorted() returns a new sorted list.",
      "positive = [value for value in values if value > 0]",
    ],
    commonMistakes: [
      { wrong: "values = values.append(3)", correct: "values.append(3)", explanation: "append mutates the list and returns None." },
      { wrong: "copy = original", correct: "copy = original.copy()", explanation: "Assignment creates an alias, not a separate list." },
    ],
    cheatSheet: 'values = [3, 1, 2]\nvalues.append(4)       # one item\nvalues.extend([5, 6])  # many items\nlast = values.pop()\nordered = sorted(values)\nvalues.sort()           # in place',
    prediction: { code: "values = [1, 2]\nvalues.append([3, 4])\nprint(len(values))\nprint(values[-1])", expectedOutput: "3\n[3, 4]" },
    whyItMatters: "Choosing the right list operation prevents accidental mutation and keeps sequences easy to process.",
  },
  7: {
    shortAnswers: [
      "A set stores unique values, so duplicate items are kept only once.",
      "A tuple is ordered and immutable, which suits a fixed coordinate.",
      'It returns 0 because that value was supplied as the default for a missing key.',
      "counts[word] = counts.get(word, 0) + 1",
      "Union combines values from either set; intersection keeps only shared values.",
    ],
    commonMistakes: [
      { wrong: "point = (5)", correct: "point = (5,)", explanation: "A comma is what makes a one-item tuple." },
      { wrong: "count = counts[word] + 1", correct: "count = counts.get(word, 0) + 1", explanation: "get supplies a starting value when the key is not present." },
    ],
    cheatSheet: 'point = (4, 7)\nunique = {1, 2, 2}\nrecord = {"name": "Mina"}\nrecord.get("age", 0)\nleft | right  # union\nleft & right  # intersection',
    prediction: { code: 'counts = {}\nfor word in "red blue red".split():\n    counts[word] = counts.get(word, 0) + 1\nprint(counts["red"], counts["blue"])', expectedOutput: "2 1" },
    whyItMatters: "The right collection makes grouping, lookup, and duplicate handling simpler and more reliable.",
    analogy: "A dictionary is like a labeled filing cabinet: use a key to find the matching record.",
  },
  8: {
    shortAnswers: [
      "def square(number): return number * number",
      "return sends a value back to the caller; print displays it but does not return it.",
      "It returns None.",
      "A mutable default list is shared across calls, so values can leak between calls.",
      "Possible names: calculate_subtotal() and apply_discount().",
    ],
    commonMistakes: [
      { wrong: "def square(number):\n    print(number * number)", correct: "def square(number):\n    return number * number", explanation: "Return a value when the caller needs to use the result." },
      { wrong: "def add_item(item, items=[]):", correct: "def add_item(item, items=None):\n    if items is None:\n        items = []", explanation: "Create a fresh list for each call instead of sharing a mutable default." },
    ],
    cheatSheet: 'def add(a, b=0):\n    """Return a sum."""\n    return a + b\n\nresult = add(3, 4)\n# parameters receive arguments\n# local names live inside the function',
    prediction: { code: "def square(number):\n    return number * number\n\nprint(square(5))", expectedOutput: "25" },
    whyItMatters: "Functions let you name, reuse, and test one piece of logic at a time.",
    analogy: "A function is like a recipe: give it ingredients, follow steps, and receive a result.",
  },
  9: {
    shortAnswers: [
      "NameError is a runtime error: Python can parse the code, but the name is not defined when it runs.",
      'int("five") raises ValueError because the text is not a valid integer.',
      "It hides the failure and makes the program appear to succeed without handling the problem.",
      "finally runs whether the try block succeeds or raises, so it is useful for cleanup.",
      "from math import sqrt; sqrt(16) returns 4.0.",
    ],
    commonMistakes: [
      { wrong: "except: pass", correct: "except ValueError as error:\n    print(error)", explanation: "Catch the expected exception and handle or report it." },
      { wrong: "try:\n    number = int(text)\nexcept Exception:", correct: "try:\n    number = int(text)\nexcept ValueError:", explanation: "Catch the narrow exception you know how to recover from." },
    ],
    cheatSheet: 'try:\n    value = int(text)\nexcept ValueError as error:\n    print(error)\nelse:\n    print(value)\nfinally:\n    print("finished")\n\nfrom math import sqrt',
    prediction: { code: 'try:\n    int("five")\nexcept ValueError:\n    print("Try again")', expectedOutput: "Try again" },
    whyItMatters: "Clear error handling helps users recover and makes failures easier to diagnose.",
  },
  10: {
    shortAnswers: [
      "with closes the file automatically, including when an error occurs.",
      'Mode "w" truncates an existing file before writing.',
      "The csv module handles quoting, delimiters, and row parsing correctly.",
      "JSON serializes the dictionary as JSON text, a portable data format.",
      "For example, check required keys and ensure values have valid types or ranges.",
    ],
    commonMistakes: [
      { wrong: 'file = open("data.txt", "w")', correct: 'with open("data.txt", "w") as file:\n    file.write("data")', explanation: "A context manager makes file cleanup reliable." },
      { wrong: "json.loads(file)", correct: "json.load(file)", explanation: "load reads JSON from a file object; loads parses a string." },
    ],
    cheatSheet: 'with open(path, "r", encoding="utf-8") as file:\n    text = file.read()\n\nwith open(path, "w", encoding="utf-8") as file:\n    file.write(text)\n\nimport csv\nimport json',
    prediction: { code: 'import json\ndata = {"ok": True, "count": 2}\nprint(json.dumps(data, sort_keys=True))', expectedOutput: '{"count": 2, "ok": true}' },
    whyItMatters: "Safe file handling and standard data formats let programs store and exchange information.",
    analogy: "A context manager is like borrowing a library book that is automatically checked back in.",
  },
  11: {
    shortAnswers: [
      "[n ** 3 for n in range(1, 6)] creates the cubes 1, 8, 27, 64, and 125.",
      "It yields (index, value) pairs, starting the index at 1 here.",
      "Three pairs; zip stops when the shortest input ends.",
      "any(score < 0 for score in scores)",
      "Use a named loop, intermediate values, and an if statement for each clear step.",
    ],
    commonMistakes: [
      { wrong: "[(x, i) for x in values for i in range(len(values))]", correct: "list(enumerate(values))", explanation: "enumerate provides each index and value without nested iteration." },
      { wrong: "list(zip(names, scores))  # assumes lengths match", correct: "list(zip(names, scores))  # zip stops at the shorter input", explanation: "Check lengths when silently dropping unmatched values would be a bug." },
    ],
    cheatSheet: '[x * x for x in values if x > 0]\n{x for x in values}\n{k: len(k) for k in words}\nlist(enumerate(values, start=1))\nlist(zip(names, scores))\nany(test for item in values)',
    prediction: { code: "values = [1, 2, 3, 4]\nprint([n * n for n in values if n % 2 == 0])", expectedOutput: "[4, 16]" },
    whyItMatters: "Iteration helpers make common transformations concise while keeping data flow explicit.",
  },
  12: {
    shortAnswers: [
      "A class describes a kind of object; an instance is one concrete object made from that class.",
      "self refers to the current instance, so the method can read and update its attributes.",
      "def get_value(self): return self.value",
      "A deposit should not reduce the balance; commonly it should accept only a nonnegative amount.",
      "Composition lets objects collaborate without building a deep or rigid inheritance hierarchy.",
    ],
    commonMistakes: [
      { wrong: "def increment():\n    self.value += 1", correct: "def increment(self):\n    self.value += 1", explanation: "An instance method needs self as its first parameter." },
      { wrong: "counter = Counter\nprint(counter.value)", correct: "counter = Counter()\nprint(counter.value)", explanation: "Call the class to create an instance before using its instance attributes." },
    ],
    cheatSheet: 'class Counter:\n    def __init__(self, value=0):\n        self.value = value\n\n    def increment(self):\n        self.value += 1\n\ncounter = Counter()\ncounter.increment()',
    prediction: { code: "class Counter:\n    def __init__(self):\n        self.value = 0\n    def increment(self):\n        self.value += 1\n\ncounter = Counter()\ncounter.increment()\nprint(counter.value)", expectedOutput: "1" },
    whyItMatters: "Classes keep related data and behavior together when a program models real entities.",
    analogy: "A class is a blueprint; each instance is one built object with its own state.",
  },
  13: {
    shortAnswers: [
      "The values must be sorted according to the same order used by the search.",
      "In the worst case, linear search may inspect all n values.",
      "If input doubles, quadratic work grows to about four times as much.",
      "sorted(values) returns a sorted copy.",
      "They expose edge cases: missing targets, duplicate handling, and empty or boundary ranges.",
    ],
    commonMistakes: [
      { wrong: "binary_search([8, 2, 5], target)", correct: "binary_search(sorted([8, 2, 5]), target)", explanation: "Binary search can discard half the range only when the data is sorted." },
      { wrong: "values.sort(); return values", correct: "return sorted(values)", explanation: "Use sorted when you need a new sorted list and want to preserve the original." },
    ],
    cheatSheet: 'for value in values:  # linear search\n    if value == target:\n        ...\n\nordered = sorted(values)\n# Binary search requires ordered data\n# O(n): linear  |  O(log n): binary\n# O(n^2): nested simple passes',
    prediction: { code: "values = [7, 2, 5]\nprint(sorted(values))\nprint(5 in values)", expectedOutput: "[2, 5, 7]\nTrue" },
    whyItMatters: "Algorithm choice matters as data grows, and tests catch boundary errors before they spread.",
  },
  14: {
    shortAnswers: [
      "Inputs could be expense amounts, dates, and categories; outputs could be totals by category and a grand total.",
      "Normal: a positive amount; boundary: zero; invalid: nonnumeric text or a negative amount.",
      "Pure calculations are easier to test without simulating terminal input or output.",
      "Refactoring changes internal structure while preserving externally observable behavior.",
      "Move repeated validation or formatting into one named function and call it in each place.",
    ],
    commonMistakes: [
      { wrong: "test only the typical positive amount", correct: "also test zero, boundary values, and invalid input", explanation: "A happy-path test cannot reveal important boundary and error behavior." },
      { wrong: "mix input(), calculation, and print() in one long block", correct: "parse input, call a small calculation function, then format output", explanation: "Separating steps makes each part easier to understand and test." },
    ],
    cheatSheet: 'def calculate_total(values):\n    return sum(values)\n\n# Test normal, boundary, and invalid cases\n# Keep input/output separate from calculations\n# Refactor in small steps and rerun tests',
    prediction: { code: "expenses = [3, 1, 2]\nprint(sum(expenses) / len(expenses))", expectedOutput: "2.0" },
    whyItMatters: "Planning, testing, and small refactors help you combine skills into dependable programs.",
  },
};
