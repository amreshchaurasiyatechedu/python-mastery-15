import { Component, lazy, Suspense, type ErrorInfo, type ReactNode } from "react";
import type { EditorProps } from "@monaco-editor/react";

const MonacoEditor = lazy(() => import("@monaco-editor/react"));

interface EditorBoundaryProps {
  children: ReactNode;
  reload?: () => void;
}

interface EditorBoundaryState {
  failed: boolean;
}

export class EditorLoadBoundary extends Component<EditorBoundaryProps, EditorBoundaryState> {
  state: EditorBoundaryState = { failed: false };

  static getDerivedStateFromError(): EditorBoundaryState {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Monaco editor chunk failed to load.", error, info.componentStack);
  }

  private reload = () => {
    (this.props.reload ?? (() => window.location.reload()))();
  };

  render() {
    if (this.state.failed) {
      return (
        <div className="editor-load-error" role="alert">
          <span>Editor failed to load.</span>
          <button type="button" className="secondary-button compact" onClick={this.reload}>Retry</button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function ResilientEditor(props: EditorProps) {
  return (
    <EditorLoadBoundary>
      <Suspense fallback={<div className="editor-loading" role="status">Loading editor…</div>}>
        <MonacoEditor {...props} />
      </Suspense>
    </EditorLoadBoundary>
  );
}
