/**
 * Monaco Editor Themes
 *
 * Monaco keeps its own theme registry and paints into a canvas-like DOM of its
 * own, so it cannot pick up the site's CSS custom properties the way the rest of
 * the UI does. Its colours therefore have to be registered explicitly and
 * re-applied whenever the site theme changes.
 *
 * Both editors on the site — the GAL assembler's and the assembly IDE's — use
 * these, which is why they live in `core` rather than in either tool: a tool may
 * not import from another tool.
 *
 * The palettes track `--surface-*` / `--text-*` from `globals.css`. They are
 * literal values rather than `var()` references because Monaco parses these as
 * colours itself and does not resolve CSS variables.
 *
 * @module lib/monaco/themes
 */

import type { ResolvedTheme } from "@/core/hooks/useResolvedTheme";

/**
 * The subset of the Monaco namespace these helpers need.
 *
 * Declared structurally so this module does not depend on `monaco-editor`'s
 * types, which would pull the editor into any bundle that imports it.
 */
export interface MonacoThemeApi {
  editor: {
    defineTheme: (name: string, theme: MonacoThemeData) => void;
    setTheme: (name: string) => void;
  };
}

interface MonacoThemeData {
  base: "vs" | "vs-dark";
  inherit: boolean;
  rules: { token: string; foreground?: string; fontStyle?: string }[];
  colors: Record<string, string>;
}

/**
 * Where the Monaco runtime is served from: this origin, staged there by
 * scripts/copy-monaco.mjs. Each editor configures its loader with it; left
 * alone, the loader fetches Monaco from a CDN, which fails offline and under
 * the site's content security policy.
 */
export const MONACO_VS_PATH = "/monaco/vs";

export const RETRO_DARK_THEME = "retro-dark";
export const RETRO_LIGHT_THEME = "retro-light";

/**
 * Syntax colours, shared in shape between the two themes.
 *
 * The dark set is the one the IDE already shipped; the light set is the same
 * assignment re-picked against a white background, since the dark foregrounds
 * (notably the pale blue and green) drop well below readable contrast there.
 */
const DARK_RULES: MonacoThemeData["rules"] = [
  { token: "keyword", foreground: "569cd6", fontStyle: "bold" },
  { token: "variable.predefined", foreground: "9cdcfe" },
  { token: "keyword.directive", foreground: "c586c0" },
  { token: "type.identifier", foreground: "dcdcaa" },
  { token: "number", foreground: "b5cea8" },
  { token: "number.hex", foreground: "b5cea8" },
  { token: "number.binary", foreground: "b5cea8" },
  { token: "string", foreground: "ce9178" },
  { token: "comment", foreground: "6a9955" },
  { token: "delimiter", foreground: "d4d4d4" },
];

const LIGHT_RULES: MonacoThemeData["rules"] = [
  { token: "keyword", foreground: "0000ff", fontStyle: "bold" },
  { token: "variable.predefined", foreground: "0070c1" },
  { token: "keyword.directive", foreground: "af00db" },
  { token: "type.identifier", foreground: "795e26" },
  { token: "number", foreground: "098658" },
  { token: "number.hex", foreground: "098658" },
  { token: "number.binary", foreground: "098658" },
  { token: "string", foreground: "a31515" },
  { token: "comment", foreground: "008000" },
  { token: "delimiter", foreground: "393a34" },
];

const DARK_COLORS: Record<string, string> = {
  // Approximates --surface-secondary / --text-primary in the dark palette.
  // Kept at the IDE's shipped value rather than snapped exactly to the token:
  // the line-highlight and selection tints below are mixed against it.
  "editor.background": "#1a1a2e",
  "editor.foreground": "#e0e0e0",
  "editorLineNumber.foreground": "#555577",
  "editor.lineHighlightBackground": "#22224a",
  "editor.selectionBackground": "#33366688",
  "editorCursor.foreground": "#aeafad",
};

const LIGHT_COLORS: Record<string, string> = {
  // Tracks --surface-secondary (#f5f5fa) and --text-primary (#1a1a2e) in the
  // light palette, so the editor sits flush with the panels around it.
  "editor.background": "#f5f5fa",
  "editor.foreground": "#1a1a2e",
  "editorLineNumber.foreground": "#8a8aa0",
  "editor.lineHighlightBackground": "#e8e8f4",
  "editor.selectionBackground": "#b8c8e8aa",
  "editorCursor.foreground": "#1a1a2e",
};

/**
 * Register both site themes with a Monaco instance.
 *
 * Safe to call more than once: `defineTheme` overwrites by name.
 */
export function defineRetroMonacoThemes(monaco: MonacoThemeApi): void {
  monaco.editor.defineTheme(RETRO_DARK_THEME, {
    base: "vs-dark",
    inherit: true,
    rules: DARK_RULES,
    colors: DARK_COLORS,
  });

  monaco.editor.defineTheme(RETRO_LIGHT_THEME, {
    base: "vs",
    inherit: true,
    rules: LIGHT_RULES,
    colors: LIGHT_COLORS,
  });
}

/** The registered theme name matching a resolved site theme. */
export function monacoThemeFor(theme: ResolvedTheme): string {
  return theme === "light" ? RETRO_LIGHT_THEME : RETRO_DARK_THEME;
}
