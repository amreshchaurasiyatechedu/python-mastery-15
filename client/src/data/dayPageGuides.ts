export interface DayPageGuide {
  goal: string;
  estimatedMinutes: number;
  build: string;
}

export const dayPageGuides: Record<number, DayPageGuide> = {
  1: { goal: "Write and understand your first small Python programs.", estimatedMinutes: 120, build: "A greeting that stores and displays useful information." },
  2: { goal: "Read input, convert values, and calculate with confidence.", estimatedMinutes: 120, build: "A simple calculator that formats its results." },
  3: { goal: "Choose what a program does when its data changes.", estimatedMinutes: 120, build: "A clear set of decisions for a real-world scenario." },
  4: { goal: "Repeat useful work with for and while loops.", estimatedMinutes: 120, build: "A small report generated from repeated steps." },
  5: { goal: "Clean, inspect, and format text with strings.", estimatedMinutes: 120, build: "A text summary with neatly formatted output." },
  6: { goal: "Store, update, and sort groups of related values.", estimatedMinutes: 120, build: "A list-based tracker that can be searched and updated." },
  7: { goal: "Choose tuples, sets, or dictionaries for the job.", estimatedMinutes: 120, build: "A compact record with fast, clear lookups." },
  8: { goal: "Turn repeated steps into reusable functions.", estimatedMinutes: 120, build: "A set of small helpers with clear inputs and results." },
  9: { goal: "Handle common errors and work with standard modules.", estimatedMinutes: 120, build: "A program that reports problems without losing control." },
  10: { goal: "Read and write files and structured data safely.", estimatedMinutes: 120, build: "A small data report using a familiar file format." },
  11: { goal: "Transform collections with comprehensions and helpers.", estimatedMinutes: 120, build: "A concise summary made from several data collections." },
  12: { goal: "Model related data and behavior with classes.", estimatedMinutes: 120, build: "A small object that keeps its data and actions together." },
  13: { goal: "Use search and sorting algorithms on real inputs.", estimatedMinutes: 120, build: "A tested search or sorting solution with clear edge cases." },
  14: { goal: "Combine your skills into a tested Python project.", estimatedMinutes: 120, build: "A small end-to-end program ready for a final review." },
  15: { goal: "Model real records with nested dictionaries and dataclasses.", estimatedMinutes: 120, build: "A validated contact book with clear record fields." },
  16: { goal: "Use composition and properties to protect object state.", estimatedMinutes: 120, build: "A small order model with safe, derived values." },
  17: { goal: "Choose inheritance or composition and use polymorphism.", estimatedMinutes: 120, build: "A set of interchangeable payment or notification handlers." },
  18: { goal: "Understand iterators and process data lazily with generators.", estimatedMinutes: 120, build: "A memory-friendly stream of filtered records." },
  19: { goal: "Use decorators to add reusable behavior to functions.", estimatedMinutes: 120, build: "A measured and validated function wrapper." },
  20: { goal: "Manage resources with context managers and pathlib.", estimatedMinutes: 120, build: "A safe file-processing workflow that always cleans up." },
  21: { goal: "Add type hints and make interfaces easier to understand.", estimatedMinutes: 120, build: "A typed data-processing module with explicit contracts." },
  22: { goal: "Write focused unit tests and verify boundary behavior.", estimatedMinutes: 120, build: "A tested utility package with clear failure cases." },
  23: { goal: "Debug deliberately and add useful, safe logging.", estimatedMinutes: 120, build: "A diagnostic report that explains failures without exposing secrets." },
  24: { goal: "Organize modules, packages, virtual environments, and command-line options.", estimatedMinutes: 120, build: "A reusable command-line tool with a clean project layout." },
  25: { goal: "Persist structured data with CSV, JSON, and SQLite.", estimatedMinutes: 120, build: "A small local inventory store with validated records." },
  26: { goal: "Call a JSON API and handle status, data, and network errors.", estimatedMinutes: 120, build: "A client that turns a response into a concise report." },
  27: { goal: "Extract and validate text with regular expressions.", estimatedMinutes: 120, build: "A parser that checks structured IDs and reports invalid lines." },
  28: { goal: "Combine algorithms, data modeling, and testing in a larger task.", estimatedMinutes: 120, build: "A searchable, ranked data set with measured edge cases." },
  29: { goal: "Plan, build, test, and review a complete Python application.", estimatedMinutes: 120, build: "A polished command-line capstone ready for your final exam." },
};
