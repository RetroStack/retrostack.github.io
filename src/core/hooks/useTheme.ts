/**
 * Theme Management Hook
 *
 * Manages dark/light mode with localStorage persistence and system
 * preference detection. Supports three modes:
 * - "dark": Always dark mode
 * - "light": Always light mode
 * - "system": Follows OS/browser preference
 *
 * Automatically applies theme class to document.documentElement and
 * updates meta theme-color for mobile browsers.
 *
 * Supports dependency injection for testing via IKeyValueStorage.
 *
 * @module hooks/useTheme
 */
"use client";

import { useState, useEffect, useCallback } from "react";
import { IKeyValueStorage, createLocalStorageWrapper, trySetItem } from "@/core/lib/storage/interfaces";
import { CORE_STORAGE_KEY_THEME } from "@/core/lib/storage/keys";

export type Theme = "dark" | "light" | "system";

/** Default localStorage wrapper for SSR-safe storage */
const defaultStorage = createLocalStorageWrapper();

/**
 * Every mounted use of the hook, by the storage it keeps the theme in. The
 * header's button and the mobile menu's are two uses, each with a state of
 * its own. A theme chosen through one is told to the others: the one that
 * stays on the page would otherwise go on showing what it had, and nobody
 * would be left following the system once the menu that chose it closed.
 */
const uses = new WeakMap<IKeyValueStorage, Set<(theme: Theme) => void>>();

/**
 * Get the system color scheme preference
 */
function getSystemTheme(): "dark" | "light" {
  if (typeof window === "undefined") return "dark";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/**
 * Get the resolved theme (dark or light) from the preference
 */
function resolveTheme(theme: Theme): "dark" | "light" {
  if (theme === "system") {
    return getSystemTheme();
  }
  return theme;
}

/** Give the document a theme's colors, and no more: what the page looks like, not what the browser around it does. */
function applyColors(theme: "dark" | "light") {
  const html = document.documentElement;

  // Remove both classes first
  html.classList.remove("dark", "light");

  // Add the appropriate class
  html.classList.add(theme);
}

/**
 * Apply the theme to the document
 */
function applyTheme(theme: "dark" | "light") {
  if (typeof document === "undefined") return;

  applyColors(theme);

  // Update meta theme-color for mobile browsers
  const metaThemeColor = document.querySelector('meta[name="theme-color"]');
  if (metaThemeColor) {
    metaThemeColor.setAttribute("content", theme === "dark" ? "#0a0a1a" : "#ffffff");
  }
}

export interface UseThemeOptions {
  /** Optional storage implementation for dependency injection (defaults to localStorage) */
  storage?: IKeyValueStorage;
}

export interface UseThemeResult {
  /** Current theme preference */
  theme: Theme;
  /** Resolved theme (dark or light) */
  resolvedTheme: "dark" | "light";
  /** Set the theme */
  setTheme: (theme: Theme) => void;
  /** Toggle between dark and light */
  toggleTheme: () => void;
  /** Whether the theme has been loaded from storage */
  mounted: boolean;
}

/**
 * Hook for managing theme (dark/light mode)
 *
 * @param options - Optional configuration including storage implementation
 */
export function useTheme(options?: UseThemeOptions): UseThemeResult {
  const storage = options?.storage ?? defaultStorage;

  const [theme, setThemeState] = useState<Theme>("dark");
  const [mounted, setMounted] = useState(false);
  // Counted so that a change of the system's scheme is a render: what this returns is resolved from it.
  const [, setSystemChanges] = useState(0);

  useEffect(() => {
    const mountedUses = uses.get(storage) ?? new Set();
    uses.set(storage, mountedUses);
    mountedUses.add(setThemeState);
    return () => {
      mountedUses.delete(setThemeState);
    };
  }, [storage]);

  // Initialize theme from storage on mount
  useEffect(() => {
    // Only a theme this build knows: whatever else the key holds was applied
    // as a class name and handed to the toggle. Anything else is the default.
    const stored = storage.getItem(CORE_STORAGE_KEY_THEME);
    const initialTheme: Theme = stored === "dark" || stored === "light" || stored === "system" ? stored : "dark";
    // eslint-disable-next-line react-hooks/set-state-in-effect -- SSR-safe hydration from localStorage
    setThemeState(initialTheme);
    applyTheme(resolveTheme(initialTheme));
    setMounted(true);
  }, [storage]);

  // Listen for system theme changes when in system mode
  useEffect(() => {
    if (theme !== "system") return;

    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

    const handleChange = () => {
      applyTheme(getSystemTheme());
      setSystemChanges((count) => count + 1);
    };

    mediaQuery.addEventListener("change", handleChange);
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, [theme]);

  /*
   * On paper, the light theme's colors. A page printed from the dark theme
   * came out with near-white text on white. The page takes the light colors
   * for as long as it prints and its own again after; nothing is chosen by
   * it, and nothing saved.
   */
  useEffect(() => {
    const toPaper = () => applyColors("light");
    const backToScreen = () => applyColors(resolveTheme(theme));
    window.addEventListener("beforeprint", toPaper);
    window.addEventListener("afterprint", backToScreen);
    return () => {
      window.removeEventListener("beforeprint", toPaper);
      window.removeEventListener("afterprint", backToScreen);
    };
  }, [theme]);

  // Set theme and persist to storage
  const setTheme = useCallback(
    (newTheme: Theme) => {
      setThemeState(newTheme);
      for (const tell of uses.get(storage) ?? []) tell(newTheme);
      // The page first, then the record of it. A browser that refuses the
      // write - storage full, or blocked - threw between the two: the toggle
      // had flipped and the page had not changed.
      applyTheme(resolveTheme(newTheme));
      // Where the write is refused the theme holds for this visit, and is not kept for the next.
      trySetItem(storage, CORE_STORAGE_KEY_THEME, newTheme);
    },
    [storage],
  );

  // Toggle between dark and light
  const toggleTheme = useCallback(() => {
    const resolved = resolveTheme(theme);
    const newTheme = resolved === "dark" ? "light" : "dark";
    setTheme(newTheme);
  }, [theme, setTheme]);

  return {
    theme,
    resolvedTheme: resolveTheme(theme),
    setTheme,
    toggleTheme,
    mounted,
  };
}
