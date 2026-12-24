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
 * @param options.capture - Listen for presses as they go down the page,
 *   before the element pressed has them: for a popover beside something that
 *   keeps its presses to itself, such as a canvas that stops them.
 * @returns A ref to attach to the element to monitor
 */
export function useOutsideClick<T extends HTMLElement = HTMLElement>(
  callback: () => void,
  enabled: boolean = true,
  options: { ignore?: string; capture?: boolean } = {}
): RefObject<T | null> {
  const ref = useRef<T>(null);
  const { ignore, capture = false } = options;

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
    document.addEventListener("mousedown", handleClick, capture);
    document.addEventListener("touchstart", handleClick, capture);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handleClick, capture);
      document.removeEventListener("touchstart", handleClick, capture);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [callback, enabled, ignore, capture]);

  return ref;
}
