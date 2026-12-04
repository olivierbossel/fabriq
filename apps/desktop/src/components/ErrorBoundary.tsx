import { Component, type ReactNode } from "react";

/** Shows `fallback` instead of a child that failed to load or render (for example a 3D view without WebGL). */
export class ErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.warn("view failed", error);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
