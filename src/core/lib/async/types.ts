/**
 * Async Operation Types
 *
 * Types for managing async operation state (loading, error).
 */

/**
 * State for an async operation
 */
export interface AsyncOperationState {
  /** Whether an operation is in progress */
  loading: boolean;
  /** Last error message, if any */
  error: string | null;
}

/**
 * Handlers for async operation results
 */
export interface AsyncOperationHandlers {
  /** Called when an operation succeeds */
  onSuccess?: (message: string) => void;
  /** Called when an operation fails */
  onError?: (error: string) => void;
}

/**
 * Options for executing an async operation
 */
export interface ExecuteOptions {
  /** Success message to show (passed to onSuccess handler) */
  successMessage?: string;
  /** Custom error message prefix */
  errorMessage?: string;
}
