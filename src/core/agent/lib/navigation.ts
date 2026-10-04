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

/** Return `result` with where the page is going, and go there once the call has returned. */
export function navigateAfterCall<T extends object = Record<string, never>>(
  push: (href: string) => void,
  href: string,
  result?: T,
): T & NavigatingResult {
  setTimeout(() => push(href), 0);
  return { ...((result ?? {}) as T), navigatingTo: href };
}

