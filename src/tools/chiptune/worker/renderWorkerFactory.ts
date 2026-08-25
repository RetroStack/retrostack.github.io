/**
 * The only place the render worker is constructed.
 *
 * A separate module because `import.meta.url` cannot be compiled by ts-jest's
 * CommonJS output — tests mock this factory and drive the engine with a stub
 * worker, the same arrangement the character editor's font import uses.
 */

export function createRenderWorker(): Worker {
  return new Worker(new URL("./audio.worker.ts", import.meta.url), { type: "module" });
}
