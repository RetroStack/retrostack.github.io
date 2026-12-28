'use client';

/**
 * Code Editor Component
 * =====================
 *
 * Monaco Editor wrapper with GAL language support including:
 * - Syntax highlighting
 * - Error markers (red squiggles)
 * - Autocomplete for pin names and suffixes
 * - Hover information
 */

import { useRef, useEffect, useCallback, useImperativeHandle, type Ref } from 'react';
import Editor, { loader, OnMount, Monaco } from '@monaco-editor/react';
import type { editor } from 'monaco-editor';
import {
  GAL_LANGUAGE_ID,
  claimGalRegistration,
  galPinNames,
  registerGalLanguage,
  registerGalCompletionProvider,
  registerGalHoverProvider,
  setGalPinNameSource,
  errorsToMarkers,
} from '@/tools/gal/lib/monaco-gal';
import { useRetroMonacoTheme } from '@/core/hooks/useRetroMonacoTheme';
import { MONACO_VS_PATH } from '@/core/lib/monaco/themes';
import type { CompilerError } from '@/tools/gal/lib/compiler/types';

// Serve the Monaco runtime from this origin (public/monaco/vs, populated by
// scripts/copy-monaco.mjs) instead of the wrapper's default CDN.
loader.config({ paths: { vs: MONACO_VS_PATH } });

/** What a page can ask of the editor. */
export interface CodeEditorHandle {
  /** Scroll to a line, put the cursor there and take the focus: where an error is. Counted from 1. */
  revealLine(line: number, column?: number): void;
}

interface CodeEditorProps {
  ref?: Ref<CodeEditorHandle>;
  value: string;
  onChange: (value: string) => void;
  errors?: CompilerError[];
  pinNames?: string[];
  className?: string;
}

export function CodeEditor({
  ref,
  value,
  onChange,
  errors = [],
  pinNames = [],
  className = '',
}: CodeEditorProps) {
  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null);
  const monacoRef = useRef<Monaco | null>(null);
  const pinNamesRef = useRef(pinNames);
  /** The latest errors, for the mount handler: a compile can finish before the editor arrives. */
  const errorsRef = useRef(errors);
  const releasePinNames = useRef<(() => void) | null>(null);
  useEffect(() => () => releasePinNames.current?.(), []);
  // Monaco's theme, kept in step with the site's in either mount order.
  const { theme: monacoTheme, applyOnMount: applyTheme } = useRetroMonacoTheme();

  useImperativeHandle(
    ref,
    () => ({
      revealLine(line, column = 1) {
        const editor = editorRef.current;
        const model = editor?.getModel();
        if (!editor || !model) return;
        // An error at the end of the file names the line after the last one.
        const lineNumber = Math.max(1, Math.min(model.getLineCount(), Math.round(line)));
        editor.revealLineInCenter(lineNumber);
        editor.setPosition({ lineNumber, column: Math.max(1, Math.min(model.getLineMaxColumn(lineNumber), Math.round(column))) });
        editor.focus();
      },
    }),
    [],
  );

  // Keep pin names ref updated for the completion provider
  useEffect(() => {
    pinNamesRef.current = pinNames;
  }, [pinNames]);

  /**
   * Handle editor mount.
   */
  const handleEditorMount: OnMount = useCallback((editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;

    applyTheme(monaco);

    // The language and its providers are registered once for the page, by the
    // first editor to mount; every editor points the providers at its own pin names.
    releasePinNames.current = setGalPinNameSource(() => pinNamesRef.current);
    if (claimGalRegistration(monaco)) {
      registerGalLanguage(monaco);
      registerGalCompletionProvider(monaco, galPinNames);
      registerGalHoverProvider(monaco);
    }

    // The errors of a compile that finished before the editor arrived: the
    // source of the last visit is compiled as the page loads, well before
    // Monaco has. They were marked only when they next changed.
    const model = editor.getModel();
    if (model) {
      monaco.editor.setModelMarkers(model, 'gal-compiler', errorsToMarkers(errorsRef.current));
    }

    // Focus the editor, where there is a keyboard to type on. On a touch
    // screen the focus raises the on-screen keyboard over half the page
    // before anything was touched. Read here, once: this runs when Monaco
    // arrives, and is no place for a hook.
    if (!window.matchMedia?.('(pointer: coarse)').matches) editor.focus();
  }, [applyTheme]);

  /**
   * Update error markers when errors change.
   */
  useEffect(() => {
    errorsRef.current = errors;
    if (!editorRef.current || !monacoRef.current) return;

    const model = editorRef.current.getModel();
    if (!model) return;

    const markers = errorsToMarkers(errors);
    monacoRef.current.editor.setModelMarkers(model, 'gal-compiler', markers);
  }, [errors]);

  /**
   * Handle value changes.
   */
  const handleChange = useCallback(
    (newValue: string | undefined) => {
      if (newValue !== undefined) {
        onChange(newValue);
      }
    },
    [onChange]
  );

  return (
    <div className={`h-full w-full ${className}`}>
      <Editor
        height="100%"
        defaultLanguage={GAL_LANGUAGE_ID}
        language={GAL_LANGUAGE_ID}
        value={value}
        onChange={handleChange}
        onMount={handleEditorMount}
        theme={monacoTheme}
        options={{
          fontSize: 14,
          fontFamily: 'Menlo, Monaco, "Courier New", monospace',
          lineNumbers: 'on',
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          automaticLayout: true,
          tabSize: 2,
          wordWrap: 'off',
          renderWhitespace: 'selection',
          quickSuggestions: {
            other: true,
            comments: false,
            strings: false,
          },
          suggestOnTriggerCharacters: true,
          // Tab accepts a suggestion; Enter always inserts a newline.
          //
          // With 'on', Enter accepted whatever the suggest widget had highlighted
          // instead of breaking the line - and because every equation in a .pld
          // file ends in an identifier, the widget was open essentially all the
          // time. Typing `Q0.R = C` and pressing Enter on a design that declares
          // a `Clear` pin produced `Q0.R = Clear` and no new line: the editor
          // silently rewrote a finished expression and swallowed the keystroke.
          acceptSuggestionOnEnter: 'off',
          folding: false,
          glyphMargin: true,
          lineDecorationsWidth: 10,
          overviewRulerLanes: 0,
        }}
      />
    </div>
  );
}
