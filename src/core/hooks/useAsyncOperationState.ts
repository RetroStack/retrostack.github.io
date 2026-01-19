"use client";

/**
 * Async Operation State Hook
 *
 * Provides reusable state management for async operations:
 * - Loading state tracking
 * - Error state tracking
 * - Success/error callbacks
 * - Execute helper for wrapping async functions
 */

import { useState, useCallback } from "react";
import type {
  AsyncOperationState,
  AsyncOperationHandlers,
  ExecuteOptions,
} from "@/core/lib/async/types";
import { normalizeError } from "@/core/lib/async/normalizeError";

export interface UseAsyncOperationStateOptions extends AsyncOperationHandlers {
  /** Default error message when error cannot be normalized */
  defaultErrorMessage?: string;
}

export interface UseAsyncOperationStateReturn extends AsyncOperationState {
  /** Clear the current error */
  clearError: () => void;
  /**
   * Execute an async operation with automatic loading/error handling
   * @returns The result of the operation, or null if it failed
   */
  execute: <T>(
    operation: () => Promise<T>,
    options?: ExecuteOptions
  ) => Promise<T | null>;
  /** Manually handle an error (normalizes and calls onError) */
  handleError: (err: unknown) => void;
  /** Manually handle success (calls onSuccess) */
  handleSuccess: (message: string) => void;
}

/**
 * Hook for managing async operation state (loading, error)
 *
 * @example
 * ```tsx
 * const { loading, error, execute } = useAsyncOperationState({
 *   onSuccess: (msg) => toast.success(msg),
 *   onError: (msg) => toast.error(msg),
 * });
 *
 * const handleSave = () => execute(
 *   () => saveData(data),
 *   { successMessage: "Saved successfully" }
 * );
 * ```
 */
export function useAsyncOperationState(
  options: UseAsyncOperationStateOptions = {}
): UseAsyncOperationStateReturn {
  const {
    onSuccess,
    onError,
    defaultErrorMessage = "Operation failed",
  } = options;

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const handleError = useCallback(
    (err: unknown) => {
      const message = normalizeError(err, defaultErrorMessage);
      setError(message);
      onError?.(message);
    },
    [defaultErrorMessage, onError]
  );

  const handleSuccess = useCallback(
    (message: string) => {
      setError(null);
      onSuccess?.(message);
    },
    [onSuccess]
  );

  const execute = useCallback(
    async <T,>(
      operation: () => Promise<T>,
      executeOptions?: ExecuteOptions
    ): Promise<T | null> => {
      setLoading(true);
      setError(null);

      try {
        const result = await operation();

        if (executeOptions?.successMessage) {
          handleSuccess(executeOptions.successMessage);
        }

        return result;
      } catch (err) {
        const errorMsg = executeOptions?.errorMessage
          ? `${executeOptions.errorMessage}: ${normalizeError(err, defaultErrorMessage)}`
          : normalizeError(err, defaultErrorMessage);
        setError(errorMsg);
        onError?.(errorMsg);
        return null;
      } finally {
        setLoading(false);
      }
    },
    [defaultErrorMessage, handleSuccess, onError]
  );

  return {
    loading,
    error,
    clearError,
    execute,
    handleError,
    handleSuccess,
  };
}
