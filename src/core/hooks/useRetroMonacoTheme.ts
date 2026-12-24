/**
 * Monaco theme, in step with the site's
 *
 * Monaco keeps its own theme registry and cannot read the site's CSS custom
 * properties, so both palettes are registered with it and the right one is
 * set by hand, in either mount order. The editor and the theme settle
 * independently: `useResolvedTheme` corrects itself in an effect after the
 * first render, while Monaco mounts whenever its chunk finishes loading.
 * Whichever happens second does the applying: the theme is pushed from the
 * effect here (for an editor that already exists) and pulled from the ref in
 * `applyOnMount` (for one that does not yet).
 *
 * It is applied explicitly rather than left to the editor's `theme` prop: the
 * prop is read when the editor is created, before the mount handler has
 * defined the theme it names, so Monaco falls back to its built-in light `vs`
 * and never revisits the decision.
 *
 * @module core/hooks/useRetroMonacoTheme
 */
"use client";

import { useCallback, useEffect, useRef } from "react";
import { useResolvedTheme } from "@/core/hooks/useResolvedTheme";
import { defineRetroMonacoThemes, monacoThemeFor, RETRO_DARK_THEME, type MonacoThemeApi } from "@/core/lib/monaco/themes";

export interface RetroMonacoTheme {
  /** The theme's name, for the editor's `theme` prop */
  theme: string;
  /** Call from the editor's mount handler, with the Monaco it was given */
  applyOnMount: (monaco: MonacoThemeApi) => void;
}

export function useRetroMonacoTheme(): RetroMonacoTheme {
  const theme = monacoThemeFor(useResolvedTheme());
  const themeRef = useRef(RETRO_DARK_THEME);
  const monacoRef = useRef<MonacoThemeApi | null>(null);

  useEffect(() => {
    themeRef.current = theme;
    monacoRef.current?.editor.setTheme(theme);
  }, [theme]);

  const applyOnMount = useCallback((monaco: MonacoThemeApi) => {
    monacoRef.current = monaco;
    defineRetroMonacoThemes(monaco);
    monaco.editor.setTheme(themeRef.current);
  }, []);

  return { theme, applyOnMount };
}
