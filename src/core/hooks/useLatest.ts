/**
 * useLatest
 *
 * A ref that holds what the last committed render was given.
 *
 * A callback registered once (an agent tool's binding, a window listener)
 * has to act on the page as it is when it is called, not as it was when it
 * was made. It reads `latest.current`.
 *
 * The ref is written in a layout effect, not while rendering: a render React
 * abandons must not be what a callback sees, and writing a ref during render
 * is what the compiler's lint forbids.
 *
 * @module core/hooks/useLatest
 */
"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";

export function useLatest<T>(value: T): RefObject<T> {
  const latest = useRef(value);
  useLayoutEffect(() => {
    latest.current = value;
  });
  return latest;
}
