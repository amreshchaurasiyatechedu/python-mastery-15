import { useState } from "react";
import type { ReactNode } from "react";

type TokenType = "comment" | "keyword" | "string" | "number" | "function";

const tokenPattern = /#[^\n]*|("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\b\d+(?:\.\d+)?\b|\b(?:and|as|assert|async|await|break|class|continue|def|del|elif|else|except|finally|for|from|global|if|import|in|is|lambda|nonlocal|not|or|pass|raise|return|try|while|with|yield|False|None|True)\b|\b[A-Za-z_]\w*(?=\s*\()/g;

function getTokenType(value: string): TokenType {
  if (value.startsWith("#")) return "comment";
  if (value.startsWith('"') || value.startsWith("'")) return "string";
  if (/^\d/.test(value)) return "number";
  if (/^(and|as|assert|async|await|break|class|continue|def|del|elif|else|except|finally|for|from|global|if|import|in|is|lambda|nonlocal|not|or|pass|raise|return|try|while|with|yield|False|None|True)$/.test(value)) return "keyword";
  return "function";
}

function highlightPython(code: string) {
  const parts: ReactNode[] = [];
  let lastIndex = 0;
  for (const match of code.matchAll(tokenPattern)) {
    const value = match[0];
    const index = match.index ?? 0;
    if (index > lastIndex) parts.push(code.slice(lastIndex, index));
    parts.push(<span className={`python-token python-token-${getTokenType(value)}`} key={`${index}-${value}`}>{value}</span>);
    lastIndex = index + value.length;
  }
  if (lastIndex < code.length) parts.push(code.slice(lastIndex));
  return parts;
}

export default function PythonCodeBlock({
  code,
  label = "Python",
  kind = "syntax",
}: {
  code: string;
  label?: string;
  kind?: "syntax" | "example" | "cheat-sheet" | "output";
}) {
  const [copyStatus, setCopyStatus] = useState("");

  const copy = async () => {
    setCopyStatus("");
    if (!navigator.clipboard) {
      setCopyStatus("Clipboard access is unavailable in this browser.");
      return;
    }
    try {
      await navigator.clipboard.writeText(code);
      setCopyStatus("Copied.");
    } catch (error) {
      console.error("Could not copy code block", error);
      setCopyStatus("Could not copy this block.");
    }
  };

  return (
    <div className={`python-code-block python-code-${kind}`}>
      <div className="python-code-header">
        <span>{label}</span>
        <button type="button" className="python-code-copy" onClick={() => void copy()}>Copy</button>
      </div>
      <pre><code>{kind === "output" ? code : highlightPython(code)}</code></pre>
      {copyStatus && <span className="python-code-copy-status" role="status">{copyStatus}</span>}
    </div>
  );
}
