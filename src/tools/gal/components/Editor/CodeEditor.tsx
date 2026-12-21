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

import { useRef, useEffect, useCallback } from 'react';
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
import { useResolvedTheme } from '@/core/hooks/useResolvedTheme';
import { defineRetroMonacoThemes, monacoThemeFor, RETRO_DARK_THEME } from '@/core/lib/monaco/themes';
import type { CompilerError } from '@/tools/gal/lib/compiler/types';

// Serve the Monaco runtime from this origin (public/monaco/vs, populated by
// scripts/copy-monaco.mjs) instead of the wrapper's default CDN.
loader.config({ paths: { vs: '/monaco/vs' } });

interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  errors?: CompilerError[];
  pinNames?: string[];
  className?: string;
}

export function CodeEditor({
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
  const resolvedTheme = useResolvedTheme();
  const monacoTheme = monacoThemeFor(resolvedTheme);

  // Keep pin names ref updated for the completion provider
  useEffect(() => {
    pinNamesRef.current = pinNames;
  }, [pinNames]);

  /**
   * Keep Monaco's theme in step with the site's, in either mount order.
   *
   * The editor and the theme settle independently, so whichever settles second
   * does the applying: pushed here when the editor already exists, pulled from
   * the ref in the mount handler when it does not yet.
   */
  const monacoThemeRef = useRef(RETRO_DARK_THEME);
  useEffect(() => {
    monacoThemeRef.current = monacoTheme;
    monacoRef.current?.editor.setTheme(monacoTheme);
  }, [monacoTheme]);

  /**
   * Handle editor mount.
   */
  const handleEditorMount: OnMount = useCallback((editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;

    // Monaco owns its own theme registry, so the site palette has to be
    // registered with it rather than inherited through CSS.
    //
    // Applied explicitly rather than left to the `theme` prop: the prop is read
    // when the editor is created, before this callback defines the theme it
    // names, so Monaco can fall back to its built-in light `vs` and never
    // revisit it - the prop's value has not changed, so nothing re-applies it.
    defineRetroMonacoThemes(monaco);
    monaco.editor.setTheme(monacoThemeRef.current);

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

    // Focus editor
    editor.focus();
  }, []);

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

export default CodeEditor;
