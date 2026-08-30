/**
 * Inactivity detection.
 *
 * Two decisions here are load-bearing and both were arrived at the hard way
 * elsewhere in this codebase.
 *
 * **Capture phase.** Monaco calls `stopPropagation` on every keystroke it
 * recognises, React's delegation root is `document`, and the logic simulator
 * stops propagation in a dozen handlers. A bubble-phase window listener
 * therefore misses a developer editing assembly with the arrow keys, or
 * dragging devices around a schematic - both of which would register as idle.
 * `src/tools/ide/views/Page.tsx` documents this exact bug for shortcuts.
 *
 * **Timestamp plus poll.** Re-arming a `setTimeout` from the activity handler
 * would mean a `clearTimeout`/`setTimeout` pair per `pointermove` - up to a
 * thousand a second on a high-refresh trackpad, on every page of the site,
 * for a feature most visits never see. Writing a timestamp and letting one
 * slow interval decide costs nothing. The trigger is then accurate to within
 * one poll, which for a five-minute timer is not worth a syscall storm to fix.
 *
 * @module core/screensaver/hooks/useIdleTimer
 */
"use client";

import { useCallback, useEffect, useRef } from "react";
import { IDLE_POLL_MS } from "@/core/screensaver/lib/constants";

/** Everything that counts as the user still being there. */
const ACTIVITY_EVENTS = [
  "pointermove",
  "pointerdown",
  "keydown",
  "wheel",
  "scroll",
  "touchstart",
] as const;

export interface UseIdleTimerOptions {
  readonly timeoutMs: number;
  readonly enabled: boolean;
  readonly onIdle: () => void;
  /** Poll interval; exposed for tests. */
  readonly pollMs?: number;
}

export interface UseIdleTimerResult {
  /** Treat now as activity, restarting the countdown. */
  reset: () => void;
}

export function useIdleTimer({
  timeoutMs,
  enabled,
  onIdle,
  pollMs = IDLE_POLL_MS,
}: UseIdleTimerOptions): UseIdleTimerResult {
  // Seeded by the effect below rather than at render: reading the clock
  // during render is impure, and there is nothing to measure until the
  // listeners are actually attached.
  const lastActivityRef = useRef(0);
  // Held in a ref so a changing callback never re-registers the listeners.
  const onIdleRef = useRef(onIdle);

  useEffect(() => {
    onIdleRef.current = onIdle;
  }, [onIdle]);

  const reset = useCallback(() => {
    lastActivityRef.current = Date.now();
  }, []);

  useEffect(() => {
    if (!enabled) return;

    reset();

    const markActive = () => {
      lastActivityRef.current = Date.now();
    };

    for (const type of ACTIVITY_EVENTS) {
      window.addEventListener(type, markActive, { capture: true, passive: true });
    }

    const onVisibility = () => {
      // Coming back to a tab is not activity: a tab left for an hour should
      // not be handed a fresh five minutes. But nothing may fire while it is
      // hidden either, so the clock is pushed forward on return and the
      // countdown restarts from there.
      if (!document.hidden) lastActivityRef.current = Date.now();
    };
    document.addEventListener("visibilitychange", onVisibility);

    const poll = window.setInterval(() => {
      if (document.hidden) {
        // A background tab must never start the screensaver: its animation is
        // throttled to nothing and its audio would play unseen.
        lastActivityRef.current = Date.now();
        return;
      }
      if (Date.now() - lastActivityRef.current >= timeoutMs) {
        lastActivityRef.current = Date.now();
        onIdleRef.current();
      }
    }, pollMs);

    return () => {
      for (const type of ACTIVITY_EVENTS) {
        window.removeEventListener(type, markActive, { capture: true });
      }
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearInterval(poll);
    };
  }, [enabled, timeoutMs, pollMs, reset]);

  return { reset };
}
