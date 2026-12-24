/**
 * Error Boundary Component
 *
 * Catches JavaScript errors in child components and displays a fallback UI.
 * Prevents the entire app from crashing when a component throws an error.
 *
 * Features:
 * - Catches errors during rendering, lifecycle methods, and constructors
 * - Displays the shared `ErrorFallback`: a retry, a reload, the way home and a bug report
 * - Logs errors for debugging
 * - Supports custom fallback UI via render prop
 *
 * @module components/ui/ErrorBoundary
 */
"use client";

import { Component, ReactNode, ErrorInfo } from "react";
import { ErrorFallback } from "@/core/components/ErrorFallback";
import { errorWords } from "@/core/lib/support/errorWords";

export interface ErrorBoundaryProps {
  /** Child components to render */
  children: ReactNode;
  /** Custom fallback UI (optional) */
  fallback?: ReactNode | ((error: Error, reset: () => void) => ReactNode);
  /** Called when an error is caught */
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
  /**
   * What this is around, as it reads in a sentence: "the character library",
   * "Chiptune Studio". The title and the message are built from it.
   */
  subject?: string;
  /** What to know or try next, after the message. With a subject, "Please try again." unless given */
  hint?: string;
  /** A title of its own, where the built one would not say it */
  title?: string;
  /** A message of its own, where the built one would not say it */
  message?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

/**
 * Error Boundary for catching and handling React component errors.
 *
 * @example
 * ```tsx
 * // Basic usage
 * <ErrorBoundary>
 *   <MyComponent />
 * </ErrorBoundary>
 *
 * // With custom fallback
 * <ErrorBoundary fallback={<div>Something went wrong</div>}>
 *   <MyComponent />
 * </ErrorBoundary>
 *
 * // With render prop fallback
 * <ErrorBoundary fallback={(error, reset) => (
 *   <div>
 *     <p>{error.message}</p>
 *     <button onClick={reset}>Try again</button>
 *   </div>
 * )}>
 *   <MyComponent />
 * </ErrorBoundary>
 * ```
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  static displayName = "ErrorBoundary";

  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    // Log the error for debugging
    console.error("ErrorBoundary caught an error:", error, errorInfo);

    // Call optional error handler
    this.props.onError?.(error, errorInfo);
  }

  handleReset = (): void => {
    this.setState({ hasError: false, error: null });
  };

  render(): ReactNode {
    const { hasError, error } = this.state;
    const { children, fallback, subject, hint, title, message } = this.props;

    if (hasError && error) {
      // Custom fallback UI
      if (fallback) {
        if (typeof fallback === "function") {
          return fallback(error, this.handleReset);
        }
        return fallback;
      }

      // Default fallback UI
      const built = subject ? errorWords(subject, hint) : undefined;
      return <ErrorFallback error={error} onRetry={this.handleReset} title={title ?? built?.title} message={message ?? built?.message} hint={built?.hint ?? hint} />;
    }

    return children;
  }
}
