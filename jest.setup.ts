import '@testing-library/jest-dom';
import { setImmediate as nodeSetImmediate, clearImmediate as nodeClearImmediate } from 'timers';

// fake-indexeddb needs both of these and jsdom provides neither. setImmediate
// drives its internal event loop, and structuredClone clones stored values.
// Without them requests silently never fire their callbacks: an empty store
// appears to work, while iterating a cursor over real records hangs forever.
if (typeof globalThis.setImmediate === 'undefined') {
  globalThis.setImmediate = nodeSetImmediate;
}
if (typeof globalThis.clearImmediate === 'undefined') {
  globalThis.clearImmediate = nodeClearImmediate;
}
// A JSON round-trip would corrupt the Uint8Array ROM data this application
// stores, and v8.serialize would return objects from Node's realm, so
// `instanceof Uint8Array` would be false in tests but true in the browser.
// Cloning through each value's own constructor keeps realm identity intact.
if (typeof globalThis.structuredClone === 'undefined') {
  const clone = (value: unknown, seen: WeakMap<object, unknown>): unknown => {
    if (value === null || typeof value !== 'object') return value;
    if (seen.has(value)) return seen.get(value);

    if (value instanceof Date) return new Date(value.getTime());
    if (value instanceof ArrayBuffer) return value.slice(0);
    if (ArrayBuffer.isView(value)) {
      const Ctor = value.constructor as new (buffer: ArrayBufferLike) => unknown;
      return new Ctor(clone(value.buffer, seen) as ArrayBufferLike);
    }

    if (Array.isArray(value)) {
      const out: unknown[] = [];
      seen.set(value, out);
      for (const item of value) out.push(clone(item, seen));
      return out;
    }
    if (value instanceof Map) {
      const out = new Map();
      seen.set(value, out);
      for (const [k, v] of value) out.set(clone(k, seen), clone(v, seen));
      return out;
    }
    if (value instanceof Set) {
      const out = new Set();
      seen.set(value, out);
      for (const v of value) out.add(clone(v, seen));
      return out;
    }

    const out: Record<string, unknown> = {};
    seen.set(value, out);
    for (const [k, v] of Object.entries(value)) out[k] = clone(v, seen);
    return out;
  };

  globalThis.structuredClone = ((value: unknown) => clone(value, new WeakMap())) as typeof structuredClone;
}

// jsdom ships no IndexedDB, so without this polyfill every storage code path
// is unreachable from a unit test. Imported after the globals above, which it
// depends on at module scope.
import 'fake-indexeddb/auto';
import { TextEncoder, TextDecoder } from 'util';

// Polyfill TextEncoder/TextDecoder for Node.js test environment
if (typeof globalThis.TextEncoder === 'undefined') {
  globalThis.TextEncoder = TextEncoder;
}
if (typeof globalThis.TextDecoder === 'undefined') {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  globalThis.TextDecoder = TextDecoder as any;
}

// Mock window.matchMedia for components that use media queries
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: jest.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: jest.fn(),
    removeListener: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
  })),
});
