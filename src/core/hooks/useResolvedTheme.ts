/**
 * Resolved Theme Hook
 *
 * Reports whether the document is currently rendering dark or light, by
 * watching the class `useTheme` writes onto `<html>`.
 *
 * Why not `useTheme` itself: each `useTheme` call owns its own `theme` state,
 * seeded from localStorage on mount and updated only by that instance's
 * `setTheme`. Two components calling it do not share state, so a component that
 * merely wants to *follow* the theme never re-renders when the header's toggle
 * changes it. The `<html>` class is the one piece of shared, authoritative state
 * both sides already agree on, so this observes that instead.
 *
 * Use this for anything that has to restyle itself imperatively rather than
 * through CSS — a canvas, or an embedded editor with its own theme registry.
 * Anything expressible in CSS should use the design tokens, which switch on
 * their own.
 *
 * @module hooks/useResolvedTheme
 */
"use client";

import { useEffect, useState } from "react";

export type ResolvedTheme = "dark" | "light";

function readTheme(): ResolvedTheme {
  if (typeof document === "undefined") return "dark";
  return document.documentElement.classList.contains("light") ? "light" : "dark";
}

/**
 * The theme currently applied to the document.
 *
 * Starts at "dark" — the site default, and what the server renders — then
 * corrects itself on mount and on every subsequent change.
 */
export function useResolvedTheme(): ResolvedTheme {
  const [theme, setTheme] = useState<ResolvedTheme>("dark");

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads a DOM class the server cannot know
    setTheme(readTheme());

    // `useTheme` swaps the class on the root element; nothing emits an event for
    // it, so the class list is observed directly.
    const observer = new MutationObserver(() => setTheme(readTheme()));
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    return () => observer.disconnect();
  }, []);

  return theme;
}
