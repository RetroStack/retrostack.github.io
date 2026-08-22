/**
 * Font Import Worker Factory
 *
 * The only place the font import worker is constructed. It is a separate
 * module because `import.meta.url` cannot be compiled by ts-jest's CommonJS
 * output: tests mock this module (factory form) and exercise the real
 * FontParseController with a stub worker.
 */

export function createFontImportWorker(): Worker {
  return new Worker(new URL("./fontImportWorker.ts", import.meta.url), { type: "module" });
}
