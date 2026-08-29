"use client";

import { Component, type ReactNode, type ErrorInfo } from "react";
import { useToastStore } from "@/tools/ide/store/toast-store";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Panel error:", error, info.componentStack);
    // A crashed panel is easy to miss when it is one tab among many — surface it.
    useToastStore.getState().addToast(`Panel crashed: ${error.message}`, "error");
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;
      return (
        <div className="flex flex-col items-center justify-center h-full p-4 text-text-muted text-xs">
          <div className="text-status-error mb-2">Panel crashed</div>
          <div className="text-text-muted mb-3 text-center break-all">
            {this.state.error?.message ?? "Unknown error"}
          </div>
          <button
            onClick={() => this.setState({ hasError: false, error: null })}
            className="px-3 py-1 bg-retro-grid/30 border border-retro-grid/50 rounded text-text-secondary hover:bg-retro-grid/50"
          >
            Retry
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
