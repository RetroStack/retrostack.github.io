/**
 * Media Query Hook
 *
 * Tracks whether a CSS media query matches, with SSR safety.
 * Includes predefined hooks for common breakpoints matching Tailwind CSS:
 * - useIsMobile: max-width 639px
 * - useIsTablet: 640px to 1023px
 * - useIsDesktop: min-width 1024px
 * - useIsWideDesktop: min-width 1280px
 * - usePrefersTouch: pointer: coarse (touch devices)
 * - usePrefersReducedMotion: prefers-reduced-motion: reduce
 *
 * @module hooks/useMediaQuery
 */
"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * Get initial match state for SSR safety
 */
function getInitialMatch(query: string): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia(query).matches;
}

/**
 * Hook that tracks whether a media query matches.
 * Useful for responsive logic in components.
 *
 * @param query - Media query string (e.g., "(max-width: 640px)")
 * @returns Boolean indicating if the media query matches
 *
 * @example
 * const isMobile = useMediaQuery('(max-width: 640px)');
 * const isTablet = useMediaQuery('(min-width: 641px) and (max-width: 1024px)');
 * const isDesktop = useMediaQuery('(min-width: 1025px)');
 * const prefersTouch = useMediaQuery('(pointer: coarse)');
 * const prefersDark = useMediaQuery('(prefers-color-scheme: dark)');
 */
function useMediaQuery(query: string): boolean {
  // useSyncExternalStore subscribes once per query and reads the live value, so
  // a match flip never re-runs the subscription. It also gives correct SSR
  // hydration via the server snapshot.
  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      const mediaQuery = window.matchMedia(query);
      mediaQuery.addEventListener("change", onStoreChange);
      return () => mediaQuery.removeEventListener("change", onStoreChange);
    },
    [query],
  );

  const getSnapshot = useCallback(() => getInitialMatch(query), [query]);
  const getServerSnapshot = () => false;

  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/**
 * Predefined breakpoint hooks for common responsive patterns.
 * These match Tailwind CSS default breakpoints.
 */
export function useIsSmallScreen(): boolean {
  return useMediaQuery("(max-width: 1023px)");
}

export function useIsLargeScreen(): boolean {
  return useMediaQuery("(min-width: 1024px)");
}

export function useIsTouchScreen(): boolean {
  return useMediaQuery("(pointer: coarse)");
}

/**
 * Whether the viewer has asked for reduced motion.
 *
 * `globals.css` handles `prefers-reduced-motion` as a hand-maintained class
 * allowlist plus a transitions-only `*` rule, which cannot reach animation
 * driven from JavaScript — a `requestAnimationFrame` loop moving a playhead is
 * invisible to it. Anything animated in script has to ask here instead.
 */
export function usePrefersReducedMotion(): boolean {
  return useMediaQuery("(prefers-reduced-motion: reduce)");
}
