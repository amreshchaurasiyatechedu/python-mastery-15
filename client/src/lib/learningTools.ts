export type ExplanationLanguage = "en" | "hi";

const errorExplanations: Record<string, { en: string; hi: string }> = {
  SyntaxError: {
    en: "Python could not parse this line. Check colons, brackets, quotes, and operator placement.",
    hi: "Python is line ko samajh nahi paaya. Colon, brackets, quotes aur operators check karein.",
  },
  NameError: {
    en: "This name has not been defined yet. Check its spelling and make sure it is created before use.",
    hi: "Yeh naam abhi define nahi hua. Spelling check karein aur use se pehle variable banayein.",
  },
  IndentationError: {
    en: "This line is not indented consistently. Use the same indentation level inside each block.",
    hi: "Is line ka indentation consistent nahi hai. Har block mein same indentation use karein.",
  },
  TypeError: {
    en: "These values do not support the operation together. Check their types and convert if needed.",
    hi: "In values par yeh operation saath mein nahi ho sakta. Types check karke zarurat par convert karein.",
  },
  ValueError: {
    en: "The value has the right general type but an unusable format or range. Check the text or number you are converting.",
    hi: "Value ka type theek hai, lekin uska format ya range valid nahi. Convert hone wale text ya number ko check karein.",
  },
  ZeroDivisionError: {
    en: "A number was divided by zero. Check the divisor before dividing.",
    hi: "Kisi number ko zero se divide kiya gaya. Divide karne se pehle divisor check karein.",
  },
  IndexError: {
    en: "The requested list position does not exist. Remember that indexes start at zero.",
    hi: "List ka yeh index maujood nahi hai. Yaad rakhein, indexing zero se shuru hoti hai.",
  },
};

export function explainPythonError(traceback: string, language: ExplanationLanguage = "en") {
  const errorType = Object.keys(errorExplanations)
    .find((name) => new RegExp(`\\b${name}\\b`).test(traceback));
  if (!errorType) {
    return language === "en"
      ? "Review the last traceback line and check the values used immediately before the error."
      : "Traceback ki aakhri line dekhein aur error se pehle use hui values check karein.";
  }
  return errorExplanations[errorType][language];
}

export interface VisualizerStep {
  line: number;
  source: string;
  variables: Record<string, string>;
}

function literalValue(source: string, variables: Record<string, string>) {
  const value = source.trim();
  if (/^-?\d+(?:\.\d+)?$/.test(value) || ["True", "False", "None"].includes(value)) return value;
  if (/^(['"]).*\1$/.test(value)) return value;
  if (/^\[[\s\S]*\]$/.test(value)) return value;
  if (/^[A-Za-z_]\w*$/.test(value) && value in variables) return variables[value]!;
  const arithmetic = value.match(/^([A-Za-z_]\w*|-?\d+(?:\.\d+)?)\s*([+*-])\s*([A-Za-z_]\w*|-?\d+(?:\.\d+)?)$/);
  if (arithmetic) {
    const left = Number(variables[arithmetic[1]!] ?? arithmetic[1]);
    const right = Number(variables[arithmetic[3]!] ?? arithmetic[3]);
    if (Number.isFinite(left) && Number.isFinite(right)) {
      if (arithmetic[2] === "+") return String(left + right);
      if (arithmetic[2] === "-") return String(left - right);
      return String(left * right);
    }
  }
  return undefined;
}

export function visualizePythonSnippet(code: string): VisualizerStep[] {
  if (code.length > 2000) throw new Error("Keep visualized snippets under 2,000 characters.");
  const lines = code.split(/\r?\n/);
  if (lines.length > 40) throw new Error("Keep visualized snippets to 40 lines or fewer.");
  const variables: Record<string, string> = {};
  const steps: VisualizerStep[] = [];
  const addStep = (line: number, source: string) => {
    steps.push({ line, source: source.trim(), variables: { ...variables } });
  };
  for (let index = 0; index < lines.length; index += 1) {
    const source = lines[index]!;
    const loop = source.match(/^\s*for\s+([A-Za-z_]\w*)\s+in\s+(?:range\((\d{1,2})\)|(\[[^\]]*\]))\s*:/);
    if (loop) {
      const values = loop[2]
        ? Array.from({ length: Math.min(Number(loop[2]), 10) }, (_, item) => String(item))
        : (loop[3] ?? "").slice(1, -1).split(",").map((item) => item.trim()).filter(Boolean);
      const body = lines[index + 1];
      for (const value of values) {
        variables[loop[1]!] = value;
        if (body) {
          const assignment = body.match(/^\s+([A-Za-z_]\w*)\s*=\s*(.+)$/);
          if (assignment) {
            const resolved = literalValue(assignment[2]!, variables);
            if (resolved !== undefined) variables[assignment[1]!] = resolved;
          }
          const append = body.match(/^\s+([A-Za-z_]\w*)\.append\((.+)\)\s*$/);
          if (append && variables[append[1]!]) {
            const current = variables[append[1]!]!;
            const resolved = literalValue(append[2]!, variables) ?? append[2]!.trim();
            variables[append[1]!] = current.slice(0, -1) + (current === "[]" ? "" : ", ") + resolved + "]";
          }
        }
        addStep(index + 1, source);
      }
      if (body) index += 1;
      continue;
    }
    const assignment = source.match(/^\s*([A-Za-z_]\w*)\s*=\s*(.+)$/);
    if (assignment) {
      const value = literalValue(assignment[2]!, variables);
      if (value !== undefined) variables[assignment[1]!] = value;
    }
    addStep(index + 1, source);
  }
  return steps;
}
