import '@testing-library/jest-dom';
import { setImmediate as nodeSetImmediate, clearImmediate as nodeClearImmediate } from 'timers';
import { webcrypto } from 'node:crypto';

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

// jsdom exposes `crypto` as a getter that offers getRandomValues/randomUUID
// but no `subtle`, so every SubtleCrypto code path (the SHA checksums) is
// unreachable from a test and its suite silently skips. The getter also means
// `globalThis.crypto = ...` throws and `??=` never assigns; defining the
// property over it is the only way to install Node's WebCrypto.
if (typeof globalThis.crypto?.subtle === 'undefined') {
  Object.defineProperty(globalThis, 'crypto', {
    value: webcrypto,
    configurable: true,
    writable: true,
  });
}

// A JSON round-trip would corrupt the Uint8Array ROM data this application
// stores, and a clone produced by Node's own structuredClone would return
// objects from Node's realm, so `instanceof Uint8Array` would be false in
// tests but true in the browser. Cloning through each value's own constructor
// keeps realm identity intact. The branches below mirror the structured clone
// algorithm for the value kinds the application stores: anything a browser
// would refuse to clone is refused here too, instead of degrading to `{}`.
if (typeof globalThis.structuredClone === 'undefined') {
  const dataCloneError = (what: string): Error => {
    const message = `${what} could not be cloned.`;
    return typeof DOMException !== 'undefined'
      ? new DOMException(message, 'DataCloneError')
      : Object.assign(new Error(message), { name: 'DataCloneError' });
  };

  const cloneError = (value: Error): Error => {
    const Ctor = value.constructor as ErrorConstructor;
    let out: Error;
    try {
      out = new Ctor(value.message);
    } catch {
      out = new Error(value.message);
    }
    out.name = value.name;
    out.stack = value.stack;
    return out;
  };

  const clone = (value: unknown, seen: WeakMap<object, unknown>): unknown => {
    if (typeof value === 'function') throw dataCloneError(value.name || 'function');
    if (typeof value === 'symbol') throw dataCloneError(String(value));
    if (value === null || typeof value !== 'object') return value;
    if (seen.has(value)) return seen.get(value);

    if (value instanceof Date) return new Date(value.getTime());
    if (value instanceof RegExp) return new RegExp(value.source, value.flags);
    if (value instanceof Error) return cloneError(value);
    if (typeof Blob !== 'undefined' && value instanceof Blob) {
      return value.slice(0, value.size, value.type);
    }
    if (value instanceof ArrayBuffer) return value.slice(0);
    if (ArrayBuffer.isView(value)) {
      // byteOffset and length must be carried across. Cloning only the backing
      // buffer turns a subview - `bytes.subarray(0x100, 0x200)` - into a view of
      // the whole buffer, so a test writing a slice to storage silently reads
      // back the entire ROM. The DataView branch is separate because its
      // constructor takes a byte length where a typed array takes an element
      // count.
      const buffer = clone(value.buffer, seen) as ArrayBufferLike;
      if (value instanceof DataView) {
        return new DataView(buffer, value.byteOffset, value.byteLength);
      }
      const Ctor = value.constructor as new (
        buffer: ArrayBufferLike,
        byteOffset: number,
        length: number,
      ) => unknown;
      const bytesPerElement = (value as unknown as { BYTES_PER_ELEMENT: number }).BYTES_PER_ELEMENT;
      return new Ctor(buffer, value.byteOffset, value.byteLength / bytesPerElement);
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

// Mock window.matchMedia for components that use media queries. Skipped for
// test files that opt into the node environment (e.g. the service worker
// tests), which have no window at all.
if (typeof window !== 'undefined') {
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

  // jsdom has no layout: nothing whose size could be observed, nothing to
  // scroll into view and no pointer to capture. Components only need these to
  // exist, so they exist and do nothing. Some thirty suites each declared
  // their own. A suite that wants to see a call, or to deliver a size, puts
  // its own in their place.
  globalThis.ResizeObserver ??= class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  } as unknown as typeof ResizeObserver;
  Element.prototype.scrollIntoView ??= function scrollIntoView() {};
  Element.prototype.setPointerCapture ??= function setPointerCapture() {};
  Element.prototype.releasePointerCapture ??= function releasePointerCapture() {};
}

// jsdom's Blob implements neither arrayBuffer() nor text() (the real browser
// API has had both for years), and the tool code reads uploaded files through
// them. Route both through FileReader, which jsdom does implement.
if (typeof Blob !== 'undefined' && typeof Blob.prototype.arrayBuffer !== 'function') {
  const readWith = <T>(blob: Blob, read: (reader: FileReader) => void): Promise<T> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as T);
      reader.onerror = () => reject(reader.error);
      read(reader);
    });
  Blob.prototype.arrayBuffer = function arrayBuffer(this: Blob) {
    return readWith<ArrayBuffer>(this, (reader) => reader.readAsArrayBuffer(this));
  };
  Blob.prototype.text = function text(this: Blob) {
    return readWith<string>(this, (reader) => reader.readAsText(this));
  };
}
