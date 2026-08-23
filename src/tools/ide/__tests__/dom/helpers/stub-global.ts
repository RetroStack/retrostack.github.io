/**
 * Jest stand-in for Vitest's `vi.stubGlobal` / `vi.unstubAllGlobals`.
 *
 * Tests swap whole globals (`fetch`, `URL`), not just methods, so `jest.spyOn`
 * does not cover them. Every stub records what it replaced and
 * `unstubAllGlobals()` restores in reverse order, including deleting globals
 * that did not exist before (jsdom has no `fetch`).
 */
const stubbed: { name: string; hadOwn: boolean; previous: unknown }[] = [];

export function stubGlobal(name: string, value: unknown): void {
  const target = globalThis as Record<string, unknown>;
  stubbed.push({ name, hadOwn: Object.prototype.hasOwnProperty.call(target, name), previous: target[name] });
  Object.defineProperty(target, name, { value, writable: true, configurable: true });
}

export function unstubAllGlobals(): void {
  const target = globalThis as Record<string, unknown>;
  for (const { name, hadOwn, previous } of stubbed.reverse()) {
    if (hadOwn) Object.defineProperty(target, name, { value: previous, writable: true, configurable: true });
    else delete target[name];
  }
  stubbed.length = 0;
}
