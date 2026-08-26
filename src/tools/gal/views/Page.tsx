'use client';

import '@/tools/gal/styles/gal.css';
/**
 * GAL Assembler - GAL compiler view
 * =====================================
 *
 * Main page component that combines:
 * - Monaco editor with GAL syntax highlighting
 * - Debounced auto-compilation (useCompiler)
 * - Output panel with JEDEC, fuse matrix, and chip visualization
 */

import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { CodeEditor } from '@/tools/gal/components/Editor/CodeEditor';
import { OutputPanel } from '@/tools/gal/components/Output/OutputPanel';
import { Examples } from '@/tools/gal/components/Sidebar/Examples';
import { useCompiler } from '@/tools/gal/hooks/useCompiler';
import { GAL_STORAGE_KEY_SOURCE } from '@/tools/gal/lib/storage/keys';
import { EXAMPLES } from '@/tools/gal/lib/examples';

// Default to first example
const DEFAULT_CODE = EXAMPLES[0].code;

/**
 * The source from the previous visit, or the first built-in example.
 *
 * Read lazily during the first render rather than in an effect. An effect would
 * mean setting state synchronously on mount, which cascades a second render and
 * is what the react-hooks rule warns about; it would also show the default for
 * one frame before swapping. Safe against hydration here because Monaco renders
 * a loading placeholder on the server, so the source never reaches prerendered
 * HTML and there is nothing for the client to disagree with.
 */
function readStoredSource(): string {
  if (typeof window === 'undefined') return DEFAULT_CODE;
  try {
    const saved = window.localStorage.getItem(GAL_STORAGE_KEY_SOURCE);
    return saved !== null && saved !== '' ? saved : DEFAULT_CODE;
  } catch {
    // A restricted context (private mode, blocked storage) just means the
    // default example, which is what happened every time before this.
    return DEFAULT_CODE;
  }
}

export function Page() {
  const [source, setSource] = useState(readStoredSource);
  const { result, isCompiling } = useCompiler(source, { debounceMs: 300 });
  const fileInputRef = useRef<HTMLInputElement>(null);

  /** Persist on every change. */
  useEffect(() => {
    try {
      window.localStorage.setItem(GAL_STORAGE_KEY_SOURCE, source);
    } catch {
      // Quota or a blocked store. Losing persistence is not worth interrupting
      // an edit for, and the source is still in the editor.
    }
  }, [source]);

  /** Open a `.pld` file. Export existed; there was no way back in. */
  const handleOpenFile = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileChange = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Reset first so choosing the same file twice in a row still fires.
    event.target.value = '';
    if (!file) return;
    try {
      setSource(await file.text());
    } catch {
      // Unreadable file: leave the editor as it was rather than blanking it.
    }
  }, []);

  /**
   * Extract pin names for autocomplete.
   */
  const pinNames = useMemo(() => {
    if (!result?.success) return [];
    return result.pinInfo
      .filter((pin) => !['GND', 'VCC', 'NC'].includes(pin.name))
      .map((pin) => pin.name);
  }, [result]);

  /**
   * Handle loading an example.
   */
  const handleSelectExample = useCallback((code: string) => {
    setSource(code);
  }, []);

  /**
   * Extract errors for editor markers.
   */
  const errors = useMemo(() => {
    if (!result) return [];
    if (result.success) return [];
    return result.errors;
  }, [result]);

  return (
    <main className="gal-root force-dark h-screen flex flex-col bg-gray-950 text-gray-100">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2 bg-gray-900 border-b border-gray-800">
        <div className="flex items-center gap-4">
          <h1 className="text-lg font-bold text-blue-400">GAL Assembler</h1>
          <span className="text-sm text-gray-500">RetroStack</span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pld,.PLD,text/plain"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={handleOpenFile}
            className="px-3 py-1.5 text-sm rounded border border-gray-700 text-gray-300 hover:bg-white/10 transition-colors"
          >
            Open .pld
          </button>

          <Examples onSelectExample={handleSelectExample} />

          <a
            href="https://github.com/RetroStack/retrostack.github.io"
            target="_blank"
            rel="noopener noreferrer"
            className="text-gray-400 hover:text-gray-200 transition-colors"
          >
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
              <path
                fillRule="evenodd"
                clipRule="evenodd"
                d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
              />
            </svg>
          </a>
        </div>
      </header>

      {/*
        Main content - split pane.

        Stacked below `lg`, side by side above it. The hard 50/50 gave each pane
        195px on a 390px screen: source lines were truncated mid-token
        (`wordWrap` is off), every `*L…` fuse line was cut (`whitespace-pre`),
        and the Examples button measured at x = -56. The page had no breakpoints
        anywhere.
      */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        {/* Editor pane */}
        <div className="h-1/2 lg:h-auto lg:w-1/2 flex flex-col border-b lg:border-b-0 lg:border-r border-gray-800 min-h-0">
          <div className="px-4 py-2 bg-gray-900 border-b border-gray-800 text-sm text-gray-400">
            Source Code (*.pld)
          </div>
          <div className="flex-1 min-h-0">
            <CodeEditor
              value={source}
              onChange={setSource}
              errors={errors}
              pinNames={pinNames}
            />
          </div>
        </div>

        {/* Output pane */}
        <div className="h-1/2 lg:h-auto lg:w-1/2 flex flex-col min-h-0">
          <div className="px-4 py-2 bg-gray-900 border-b border-gray-800 text-sm text-gray-400">
            Output
          </div>
          <div className="flex-1 min-h-0">
            <OutputPanel result={result} isCompiling={isCompiling} />
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="px-4 py-2 bg-gray-900 border-t border-gray-800 text-xs text-gray-500 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span>
          GAL Assembler - TypeScript GAL compiler based on{' '}
          <a
            href="https://github.com/daveho/GALasm"
            target="_blank"
            rel="noopener noreferrer"
            className="text-gray-400 hover:text-gray-200"
          >
            GALasm
          </a>
        </span>
        <span>Supported: GAL16V8, GAL20V8, GAL22V10, GAL20RA10</span>
      </footer>
    </main>
  );
}
