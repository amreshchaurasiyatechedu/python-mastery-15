import { Component, type ErrorInfo, type ReactNode } from "react";

interface ErrorBoundaryProps {
  children: ReactNode;
  componentName: string;
  scope?: "page" | "card";
  onRetry?: () => void;
}

interface ErrorBoundaryState {
  error: Error | null;
}

export default class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`Render failed in ${this.props.componentName}.`, error, info.componentStack);
  }

  private retry = () => {
    this.props.onRetry?.();
    this.setState({ error: null });
  };

  render() {
    if (!this.state.error) return this.props.children;
    if (this.props.scope === "card") {
      return (
        <section className="glass-card error-boundary-card" role="alert">
          <p>Couldn't load this card.</p>
          <button type="button" className="secondary-button compact" onClick={this.retry}>Retry</button>
        </section>
      );
    }
    return (
      <section className="glass-card error-boundary-page" role="alert">
        <h1>Something went wrong</h1>
        <p>This page couldn’t be displayed. Retry to try again.</p>
        <button type="button" className="secondary-button" onClick={this.retry}>Retry</button>
      </section>
    );
  }
}
