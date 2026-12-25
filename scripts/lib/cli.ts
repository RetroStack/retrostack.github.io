/**
 * How a script ends when it cannot go on
 *
 * One line on stderr that says which script and what went wrong, and a
 * non-zero exit. No stack unless DEBUG is set: these are local tools, and a
 * stack trace is not the answer to "the corpus is not checked out".
 *
 * For the TypeScript entry points, which tsx runs. The build hooks
 * (stamp-sw, stamp-csp, copy-monaco, prune-deploy-output) run under plain
 * node, cannot import this, and keep their own `fail`, which this follows.
 *
 * @module scripts/lib/cli
 */

/** Say what went wrong, as `[script] message`, and exit: 1 unless told otherwise (2 for a command called wrongly). */
export function fail(script: string, message: string, code = 1): never {
  console.error(`[${script}] ${message}`);
  process.exit(code);
}

/**
 * Run a script's `main`, and end it through `fail` whatever it throws or
 * rejects with. `script` is the name it is run by: its npm script.
 */
export function runMain(script: string, main: () => void | Promise<void>): Promise<void> {
  return Promise.resolve()
    .then(main)
    .catch((error: unknown) => {
      if (process.env.DEBUG && error instanceof Error && error.stack) console.error(error.stack);
      fail(script, error instanceof Error ? error.message : String(error));
    });
}

/** `items` as indented lines for a message: the first `limit`, and a line that says so when there are more. */
export function listed(items: readonly string[], limit = 20): string {
  const lines = items.slice(0, limit).map((item) => `  - ${item}`);
  if (items.length > limit) lines.push(`  (the first ${limit} of ${items.length})`);
  return lines.join("\n");
}
