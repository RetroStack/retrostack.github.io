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
