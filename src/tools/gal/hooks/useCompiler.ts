/**
 * useCompiler Hook
 * ================
 *
 * This React hook runs the GAL compiler on the editor contents. It provides:
 *
 * 1. AUTOMATIC COMPILATION
 *    Compiles source code automatically when it changes
 *
 * 2. DEBOUNCING
 *    Waits for typing to stop before compiling (default 300ms)
 *    Prevents excessive compilations while user is typing
 *
 * The compiler runs synchronously on the main thread, inside the debounce
 * timer. A full compile takes a fraction of a millisecond, so the Web Worker
 * this hook used to spawn cost more in message passing and bundling than it
 * could ever save.
 *
 * USAGE
 * -----
 * const { result, isCompiling, error } = useCompiler(sourceCode);
 *
 * if (isCompiling) {
 *   return <Spinner />;
 * }
 * if (result?.success) {
 *   return <JedecViewer jedec={result.jedecText} />;
 * }
 */

'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { compile as compileSource } from '@/tools/gal/lib/compiler/compile';
import type { CompilationResult, CompileResult } from '@/tools/gal/lib/compiler/types';

/**
 * Configuration options for the useCompiler hook.
 */
interface UseCompilerOptions {
  /** Debounce delay in milliseconds (default: 300) */
  debounceMs?: number;
  /** Whether to auto-compile on source change (default: true) */
  autoCompile?: boolean;
}

/**
 * Return type of the useCompiler hook.
 */
interface UseCompilerReturn {
  /** The compilation result, or null if not yet compiled */
  result: CompilationResult | null;
  /** Whether a compile of the current source is pending */
  isCompiling: boolean;
  /** An exception thrown by the compiler itself (not a compiler error) */
  error: Error | null;
  /** Compile the current source now, cancelling any pending debounced compile */
  compile: () => void;
  /**
   * The last compile that succeeded: the result itself while the source
   * compiles, and the one before it while it does not, to stay on screen
   * under the errors. Null until a compile has succeeded.
   */
  lastGood: CompileResult | null;
  /**
   * Let go of it. The source is another document now, and that document's
   * errors do not belong over this one's build.
   */
  forgetLastGood: () => void;
}

/**
 * What the last compile produced, keyed by the source it compiled so the
 * hook can tell whether the current source has been compiled yet.
 */
interface Compiled {
  source: string;
  result: CompilationResult;
  error: Error | null;
  /** The newest successful result up to this compile, where none has been let go of since. */
  lastGood: CompileResult | null;
}

/**
 * Run the compiler on `source`. An exception thrown by the compiler becomes
 * a code-50 failure result so the UI always has something to show, and is
 * surfaced as `error` as well.
 */
function runCompiler(source: string): Omit<Compiled, 'lastGood'> {
  try {
    return { source, result: compileSource(source), error: null };
  } catch (err) {
    const error = err instanceof Error ? err : new Error('Unknown compiler error');
    return {
      source,
      result: {
        success: false,
        errors: [{ code: 50, message: error.message, line: 1, column: 1 }],
      },
      error,
    };
  }
}

/**
 * Hook for compiling GAL source as it is edited.
 */
export function useCompiler(
  source: string,
  options: UseCompilerOptions = {}
): UseCompilerReturn {
  const { debounceMs = 300, autoCompile = true } = options;

  const [compiled, setCompiled] = useState<Compiled | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelPending = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  /** Compile `text`, and keep the build before it where this one fails. */
  const settle = useCallback((text: string) => {
    const next = runCompiler(text);
    setCompiled((previous) => ({ ...next, lastGood: next.result.success ? next.result : (previous?.lastGood ?? null) }));
  }, []);

  /**
   * Manual compile: skip the debounce and compile the current source now.
   */
  const compile = useCallback(() => {
    cancelPending();
    settle(source);
  }, [cancelPending, settle, source]);

  const forgetLastGood = useCallback(() => setCompiled((previous) => previous && { ...previous, lastGood: null }), []);

  /**
   * Auto-compile with debouncing when source changes.
   */
  useEffect(() => {
    if (!autoCompile) return;

    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      settle(source);
    }, debounceMs);

    return cancelPending;
  }, [source, debounceMs, autoCompile, cancelPending, settle]);

  return {
    result: compiled?.result ?? null,
    // A compile is pending whenever the current source is not the one last compiled
    isCompiling: autoCompile && compiled?.source !== source,
    error: compiled?.error ?? null,
    compile,
    lastGood: compiled?.lastGood ?? null,
    forgetLastGood,
  };
}
