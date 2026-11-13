import { lazy, Suspense, useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { runPythonSnippet } from "./lib/pythonRunner";
import PythonCodeBlock from "./PythonCodeBlock";
import { getPythonMonacoTheme, registerPythonMonacoThemes, type AppTheme } from "./pythonCode";

const Editor = lazy(() => import("@monaco-editor/react"));

export interface TryItExample {
  title: string;
  code: string;
  input: string;
  expectedOutput: string;
  runnable: boolean;
  runLocalNote?: string | null;
}

export default function TryItWorkspace({
  example,
  theme,
  onBack,
  createShareUrl,
}: {
  example: TryItExample;
  theme: AppTheme;
  onBack: () => void;
  createShareUrl: (code: string, input: string) => string;
}) {
  const [code, setCode] = useState(example.code);
  const [input, setInput] = useState(example.input);
  const [output, setOutput] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [running, setRunning] = useState(false);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    setCode(example.code);
    setInput(example.input);
    setOutput("");
    setError("");
    setMessage("");
  }, [example.code, example.input, example.title]);

  const run = async () => {
    if (!example.runnable) return;
    setRunning(true);
    setOutput("");
    setError("");
    setMessage("");
    try {
      const result = await runPythonSnippet(code, input);
      setOutput(result.output);
      setError(result.error ?? "");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The Python worker could not run this example.");
    } finally {
      setRunning(false);
    }
  };

  const copy = async (value: string, successMessage: string) => {
    setMessage("");
    if (!navigator.clipboard) {
      setMessage("Clipboard access is unavailable in this browser.");
      return;
    }
    try {
      await navigator.clipboard.writeText(value);
      setMessage(successMessage);
    } catch {
      setMessage("Could not access the clipboard.");
    }
  };

  const share = () => {
    try {
      void copy(createShareUrl(code, input), "Share link copied.");
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "Could not create a share link.");
    }
  };

  return (
    <motion.section
      className="try-it-workspace page-enter"
      initial={reduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.22 }}
      aria-labelledby="try-it-title"
    >
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <button type="button" className="text-action" onClick={onBack}>Learning</button>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Try it</span>
      </nav>
      <div className="try-it-heading">
        <div>
          <span className="eyebrow">PYTHON · RUNS IN YOUR BROWSER</span>
          <h1 id="try-it-title">Try it yourself</h1>
          <p>{example.title} · Your code stays in this browser and runs in a Web Worker.</p>
        </div>
        <button className="back-button" type="button" onClick={onBack}>← Back to learning</button>
      </div>

      {!example.runnable ? (
        <section className="run-locally-note" aria-labelledby="local-run-title">
          <strong id="local-run-title">Run locally</strong>
          <p>{example.runLocalNote || "This example needs a local Python environment and cannot run in the browser."}</p>
        </section>
      ) : (
        <div className="try-it-grid">
          <section className="glass-card try-it-editor" aria-label="Python editor">
            <div className="try-it-panel-heading">
              <h2>Editor</h2>
              <span>Python · 5-second limit</span>
            </div>
            <Suspense fallback={<div className="concept-editor-loading" role="status">Loading editor…</div>}>
              <Editor
                height="min(62vh, 560px)"
                language="python"
                theme={getPythonMonacoTheme(theme)}
                beforeMount={registerPythonMonacoThemes}
                value={code}
                onChange={(value) => { setCode(value ?? ""); setMessage(""); }}
                options={{
                  minimap: { enabled: false },
                  fontSize: 14,
                  scrollBeyondLastLine: false,
                  automaticLayout: true,
                  ariaLabel: "Editable Python code",
                }}
              />
            </Suspense>
            <label className="try-it-input-label" htmlFor="try-it-stdin">Input <span>(optional; one line per input call)</span></label>
            <textarea
              id="try-it-stdin"
              className="concept-example-input"
              rows={3}
              value={input}
              onChange={(event) => { setInput(event.target.value); setMessage(""); }}
              placeholder="Leave empty if the code does not call input()."
            />
            <div className="try-it-actions">
              <button className="primary-button compact" type="button" disabled={running} onClick={() => void run()}>
                {running ? "Running…" : "Run"}
              </button>
              <button className="secondary-button compact" type="button" disabled={running} onClick={() => {
                setCode(example.code);
                setInput(example.input);
                setOutput("");
                setError("");
                setMessage("");
              }}>Reset</button>
              <button className="secondary-button compact" type="button" onClick={() => void copy(code, "Code copied.")}>Copy</button>
              <button className="secondary-button compact" type="button" onClick={share}>Share link</button>
            </div>
          </section>

          <section className="glass-card try-it-output" aria-label="Python output">
            <div className="try-it-panel-heading">
              <h2>Output</h2>
              <span>{running ? "Running" : error ? "Python error" : "Live output"}</span>
            </div>
            {example.expectedOutput !== "" && (
              <div className="try-it-documented-output">
                <strong>Documented output</strong>
                <PythonCodeBlock code={example.expectedOutput} label="Documented output" kind="output" />
              </div>
            )}
            {running ? (
              <div className="try-it-empty" role="status">Running your code…</div>
            ) : error ? (
              <pre className="try-it-result try-it-error" role="alert"><code>{error}</code></pre>
            ) : output !== "" ? (
              <div aria-live="polite"><PythonCodeBlock code={output} label="Output" kind="output" /></div>
            ) : (
              <div className="try-it-empty" role="status">Run your code to see its output here.</div>
            )}
            <p className="try-it-safety-note">The worker is stopped after 5 seconds. Python is not run on the server.</p>
          </section>
        </div>
      )}
      {message && <p className="concept-copy-message" role="status">{message}</p>}
    </motion.section>
  );
}
