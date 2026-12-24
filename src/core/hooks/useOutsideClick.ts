/**
 * Outside Click Detection Hook
 *
 * Detects clicks outside of a specified element and Escape key presses.
 * Essential for closing dropdowns, modals, and popovers when user
 * clicks elsewhere or presses Escape.
 *
 * Uses mousedown/touchstart for faster response than click events.
 *
 * @module hooks/useOutsideClick
 */
"use client";

import { useEffect, useRef, RefObject } from "react";

/**
 * Hook that detects clicks outside of a specified element.
 * Useful for closing dropdowns, modals, and popovers.
 *
 * @param callback - Function to call when a click outside is detected
 * @param enabled - Whether the listener is active (default: true)
 * @param options.ignore - A selector for elements whose presses are not
 *   outside, though they are not in the element: the button that toggles a
 *   popover from elsewhere on the page. Counted as outside, a press on it
 *   closed the popover and the click that followed opened it again.
 * @returns A ref to attach to the element to monitor
 */
export function useOutsideClick<T extends HTMLElement = HTMLElement>(
  callback: () => void,
  enabled: boolean = true,
  options: { ignore?: string } = {}
): RefObject<T | null> {
  const ref = useRef<T>(null);
  const { ignore } = options;

  useEffect(() => {
    if (!enabled) return;

    const handleClick = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (!ref.current || ref.current.contains(target)) return;
      if (ignore && target instanceof Element && target.closest(ignore)) return;
      callback();
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        callback();
      }
    };

    // Use mousedown and touchstart for faster response
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("touchstart", handleClick);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("touchstart", handleClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [callback, enabled, ignore]);

  return ref;
}
