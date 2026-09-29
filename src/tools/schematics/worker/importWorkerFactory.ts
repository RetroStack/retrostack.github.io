/**
 * The only place the import worker is constructed. A separate module because
 * `import.meta.url` cannot be compiled by ts-jest's CommonJS output: tests mock this
 * factory, as the character editor's font import and Chiptune's renderer do.
 */
export function createImportWorker(): Worker {
  return new Worker(new URL("./importWorker.ts", import.meta.url), { type: "module" });
}
