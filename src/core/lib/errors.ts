/**
 * Errors as text
 *
 * `catch` hands over an `unknown`: usually an Error, sometimes a string or
 * whatever else was thrown. The expression that turns it into text was
 * written out at over a hundred catch sites.
 *
 * Pure: no React, no window, no document. Worker bundles import this.
 *
 * @module core/lib/errors
 */

/**
 * What a caught value says: an Error's message, and for anything else the
 * fallback, or the value as a string when no fallback is given.
 */
export function errorMessage(error: unknown, fallback?: string): string {
  if (error instanceof Error) return error.message;
  return fallback ?? String(error);
}

/**
 * What was caught, as an Error to throw on: the Error itself, so its class,
 * its stack and anything it carries (a file store's code, a cause) reach
 * whoever catches it next. Anything else becomes an Error with the fallback's
 * words and the thrown value as its cause.
 */
export function asError(error: unknown, fallback: string): Error {
  return error instanceof Error ? error : new Error(fallback, { cause: error });
}
