/**
 * A failure that is the site having been updated
 *
 * A page left open across a deploy still runs the build it loaded. When it
 * then asks for a part of that build it has not fetched yet (a route's code,
 * a lazily loaded panel), the deploy has replaced the file and the request
 * fails. Nothing in the page is at fault and nothing in it can mend this:
 * only a reload fetches the build that is there now.
 *
 * @module core/lib/support/staleBuild
 */

/**
 * What says a part of the site was asked for and is not there: webpack's
 * error by its name and its message, the bundler's own wording, and what
 * Chromium, Firefox and Safari each say of an `import()` whose file is gone.
 */
const GONE = /ChunkLoadError|Loading chunk \S+ failed|Failed to load chunk|dynamically imported module|Importing a module script failed/i;

/** Whether `error` is the page asking for code a newer deploy has removed. */
export function isStaleBuildError(error: unknown): boolean {
  return error instanceof Error && (GONE.test(error.name) || GONE.test(error.message));
}
