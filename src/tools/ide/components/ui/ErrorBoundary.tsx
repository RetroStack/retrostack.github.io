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
        <div className="flex flex-col items-center justify-center h-full p-4 text-gray-400 text-xs">
          <div className="text-red-400 mb-2">Panel crashed</div>
          <div className="text-gray-500 mb-3 text-center break-all">
            {this.state.error?.message ?? "Unknown error"}
          </div>
          <button
            onClick={() => this.setState({ hasError: false, error: null })}
            className="px-3 py-1 bg-[#2a2a4a] border border-[#3a3a5a] rounded text-gray-300 hover:bg-[#3a3a5a]"
          >
            Retry
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
