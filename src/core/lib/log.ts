/**
 * Logging
 *
 * One way to write to the console, so a line says where it came from and a
 * reader can tell what kind of line it is.
 *
 * ```typescript
 * const log = createLogger("vfs");
 * log.error("Could not commit the journal", error);
 * ```
 *
 * Which level:
 *
 * - `error`: something the user asked for did not happen, or stored data may
 *   be lost or wrong. A save that failed, a file that could not be read.
 * - `warn`: something went wrong and was dealt with, and the result is still
 *   usable. A fallback taken, an entry skipped, an optional feature that is
 *   not available here.
 * - `debug`: tracing for whoever is looking into a problem. Silent unless the
 *   page's address asks for it: `?debug=<scope>`, or `?debug=all`.
 *
 * `error` and `warn` always print. Pass what was caught as a further argument
 * rather than folding it into the message, so the console keeps its stack.
 *
 * `errorOnce` and `warnOnce` are for what holds for the whole session, a store
 * the database lacks or a browser with no database, where every call would
 * report the same thing: the first line for a key prints and the rest do not.
 *
 * Worker bundles import this, so it reads `globalThis.location` and never
 * `window` or `document`. In a worker that location is the worker script's
 * address, not the page's, so `?debug` on the page does not switch on a
 * worker's debug lines.
 *
 * @module core/lib/log
 */

export interface Logger {
  /** Something asked for did not happen, or data may be lost or wrong. Always printed. */
  error(message: string, ...details: unknown[]): void;
  /** Something went wrong and was dealt with. Always printed. */
  warn(message: string, ...details: unknown[]): void;
  /** Tracing. Printed only while `isDebugEnabled(scope)`. */
  debug(message: string, ...details: unknown[]): void;
  /** As `error`, the first time this logger meets `key` and not again. */
  errorOnce(key: string, message: string, ...details: unknown[]): void;
  /** As `warn`, the first time this logger meets `key` and not again. */
  warnOnce(key: string, message: string, ...details: unknown[]): void;
}

/**
 * Whether the address asks for a scope's debug output: `?debug=<scope>` or
 * `?debug=all`. Read on every call, since the address changes without this
 * module being loaded again.
 */
export function isDebugEnabled(scope: string): boolean {
  const search = (globalThis as { location?: { search?: string } }).location?.search;
  if (!search) return false;
  const asked = new URLSearchParams(search).get("debug");
  return asked === scope || asked === "all";
}

/** A logger whose lines open with `[scope]`. */
export function createLogger(scope: string): Logger {
  const prefix = `[${scope}]`;
  const said = new Set<string>();
  /** Whether this is the first line of its level for the key. */
  const first = (level: "error" | "warn", key: string) => {
    const entry = `${level}:${key}`;
    if (said.has(entry)) return false;
    said.add(entry);
    return true;
  };
  return {
    error: (message, ...details) => console.error(`${prefix} ${message}`, ...details),
    warn: (message, ...details) => console.warn(`${prefix} ${message}`, ...details),
    debug: (message, ...details) => {
      if (isDebugEnabled(scope)) console.debug(`${prefix} ${message}`, ...details);
    },
    errorOnce: (key, message, ...details) => {
      if (first("error", key)) console.error(`${prefix} ${message}`, ...details);
    },
    warnOnce: (key, message, ...details) => {
      if (first("warn", key)) console.warn(`${prefix} ${message}`, ...details);
    },
  };
}
