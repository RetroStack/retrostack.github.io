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
import { IKeyValueStorage, createLocalStorageWrapper } from "@/core/lib/storage/interfaces";
import { CORE_STORAGE_KEY_THEME } from "@/core/lib/storage/keys";

export type Theme = "dark" | "light" | "system";

/** Default localStorage wrapper for SSR-safe storage */
const defaultStorage = createLocalStorageWrapper();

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

/**
 * Apply the theme to the document
 */
function applyTheme(theme: "dark" | "light") {
  if (typeof document === "undefined") return;

  const html = document.documentElement;

  // Remove both classes first
  html.classList.remove("dark", "light");

  // Add the appropriate class
  html.classList.add(theme);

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
    };

    mediaQuery.addEventListener("change", handleChange);
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, [theme]);

  // Set theme and persist to storage
  const setTheme = useCallback(
    (newTheme: Theme) => {
      setThemeState(newTheme);
      // The page first, then the record of it. A browser that refuses the
      // write - storage full, or blocked - threw between the two: the toggle
      // had flipped and the page had not changed.
      applyTheme(resolveTheme(newTheme));
      try {
        storage.setItem(CORE_STORAGE_KEY_THEME, newTheme);
      } catch {
        // The theme holds for this visit; it could not be kept for the next.
      }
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
