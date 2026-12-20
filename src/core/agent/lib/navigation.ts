/**
 * Leaving the page at the end of a call.
 *
 * A page's tools belong to the page. Navigating inside a call would unmount
 * it and abort the call mid-flight, so a tool that leads elsewhere returns
 * where it is going, and the navigation happens on the next task, once the
 * result is on its way. A browser's agent then sees the new page's tools
 * arrive; the on-device assistant waits for them before its next step.
 *
 * @module core/agent/lib/navigation
 */

export interface NavigatingResult {
  /** Where the page is going; its tools replace this page's. */
  navigatingTo: string;
}

/** The navigation each result announced and has not made yet. */
const scheduled = new WeakMap<object, ReturnType<typeof setTimeout>>();

/** Return `result` with where the page is going, and go there once the call has returned. */
export function navigateAfterCall<T extends object = Record<string, never>>(
  push: (href: string) => void,
  href: string,
  result?: T,
): T & NavigatingResult {
  const value = { ...((result ?? {}) as T), navigatingTo: href };
  scheduled.set(
    value,
    setTimeout(() => push(href), 0),
  );
  return value;
}

/**
 * Do not make the navigation `result` announced.
 *
 * For a call that was given up - cancelled, or timed out - while its binding
 * was still running. The caller has been told the call did not happen, so the
 * page must not leave when the binding gets to its last line. The registry
 * calls this as the binding returns, which is before the navigation's turn.
 */
export function cancelNavigation(result: unknown): void {
  if (typeof result !== "object" || result === null) return;
  const timer = scheduled.get(result);
  if (timer === undefined) return;
  clearTimeout(timer);
  scheduled.delete(result);
}

