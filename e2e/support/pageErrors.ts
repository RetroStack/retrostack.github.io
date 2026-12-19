import type { Page } from "@playwright/test";

/**
 * Collect what the page throws while a test drives it.
 *
 * A `pageerror` is an exception nothing caught, which is what "works without
 * errors" has to mean in a spec. Call this before navigating and read the
 * array at the end; it fills as the page runs.
 */
export function collectPageErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}
