import type { Page } from "@playwright/test";

/**
 * `next dev` fetches original stack frames for its error overlay from
 * `/__nextjs_original-stack-frames`. A reload cancels a fetch that is in
 * flight, and WebKit reports the cancellation as an uncaught error ("... due
 * to access control checks"). The endpoint does not exist in the static
 * export, so this is the dev server talking, not the page.
 */
const DEV_SERVER_NOISE = /\/__nextjs_/;

/**
 * Collect what the page throws while a test drives it.
 *
 * A `pageerror` is an exception nothing caught, which is what "works without
 * errors" has to mean in a spec. Call this before navigating and read the
 * array at the end; it fills as the page runs.
 */
export function collectPageErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => {
    if (!DEV_SERVER_NOISE.test(error.message)) errors.push(error.message);
  });
  return errors;
}
