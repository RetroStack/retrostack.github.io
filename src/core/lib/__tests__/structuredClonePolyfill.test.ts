/**
 * The test environment installs a structuredClone polyfill in jest.setup.ts
 * because jsdom ships none. These tests pin the parts of the structured clone
 * algorithm the application and its tests rely on, so the polyfill cannot
 * silently degrade values that a real browser would clone faithfully or reject.
 */

function readBlobText(blob: Blob): Promise<string> {
  // jsdom's Blob has no text(); FileReader is the portable way to read it.
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}

function thrownBy(fn: () => unknown): Error | undefined {
  try {
    fn();
    return undefined;
  } catch (error) {
    return error as Error;
  }
}

describe("structuredClone in the test environment", () => {
  it("keeps typed arrays in the test realm so instanceof checks hold", () => {
    const original = new Uint8Array([1, 2, 3]);
    const clone = structuredClone(original);

    expect(clone).toBeInstanceOf(Uint8Array);
    expect(clone).not.toBe(original);
    expect(Array.from(clone)).toEqual([1, 2, 3]);
  });

  it("clones a RegExp with its source and flags", () => {
    const clone = structuredClone(/ab+c/gi);

    expect(clone).toBeInstanceOf(RegExp);
    expect(clone.source).toBe("ab+c");
    expect(clone.flags).toBe("gi");
  });

  it("clones an Error with its name and message", () => {
    const clone = structuredClone(new TypeError("bad input"));

    expect(clone).toBeInstanceOf(Error);
    expect(clone.name).toBe("TypeError");
    expect(clone.message).toBe("bad input");
  });

  it("clones a Blob with its size and type", async () => {
    const clone = structuredClone(new Blob(["abc"], { type: "text/plain" }));

    expect(clone).toBeInstanceOf(Blob);
    expect(clone.size).toBe(3);
    expect(clone.type).toBe("text/plain");
    expect(await readBlobText(clone)).toBe("abc");
  });

  it("rejects functions the way the browser does", () => {
    expect(thrownBy(() => structuredClone({ handler: () => undefined }))?.name).toBe("DataCloneError");
  });

  it("rejects symbols the way the browser does", () => {
    expect(thrownBy(() => structuredClone({ tag: Symbol("x") }))?.name).toBe("DataCloneError");
  });
});

// jsdom ships no structuredClone, so `jest.setup.ts` hand-rolls one - and that
// is what fake-indexeddb calls on every put. These tests guard the typed-array
// branch, because the filesystem stores payloads as Uint8Array rather than the
// base64 strings the old per-tool stores used: a clone that lost byteOffset
// would turn a written slice into the whole backing buffer, and every storage
// test would pass on silently wrong bytes.
describe("the structuredClone polyfill", () => {
  it("round-trips a plain typed array with its contents intact", () => {
    const source = new Uint8Array([1, 2, 3, 4]);
    const clone = structuredClone(source);

    expect(clone).toBeInstanceOf(Uint8Array);
    expect(Array.from(clone)).toEqual([1, 2, 3, 4]);
  });

  it("copies rather than aliases, so a later edit does not reach the clone", () => {
    const source = new Uint8Array([1, 2, 3]);
    const clone = structuredClone(source);
    source[0] = 99;

    expect(clone[0]).toBe(1);
  });

  it("preserves a subarray's window instead of widening it to the whole buffer", () => {
    const backing = new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7]);
    const window = backing.subarray(2, 5);

    const clone = structuredClone(window);

    expect(clone.length).toBe(3);
    expect(Array.from(clone)).toEqual([2, 3, 4]);
  });

  it("preserves the window for a wider element type, where offsets are not indices", () => {
    const backing = new Uint16Array([10, 20, 30, 40]);
    const window = backing.subarray(1, 3);

    const clone = structuredClone(window);

    expect(clone).toBeInstanceOf(Uint16Array);
    expect(clone.length).toBe(2);
    expect(Array.from(clone)).toEqual([20, 30]);
  });

  it("preserves a DataView's window, whose constructor takes a byte length", () => {
    const buffer = new ArrayBuffer(8);
    new Uint8Array(buffer).set([0, 1, 2, 3, 4, 5, 6, 7]);
    const view = new DataView(buffer, 2, 4);

    const clone = structuredClone(view);

    expect(clone).toBeInstanceOf(DataView);
    expect(clone.byteLength).toBe(4);
    expect(clone.getUint8(0)).toBe(2);
  });

  it("clones a typed array nested inside an object, as a stored record would be", () => {
    const record = { id: "a", data: new Uint8Array([7, 8, 9]).subarray(1) };

    const clone = structuredClone(record);

    expect(clone.data).toBeInstanceOf(Uint8Array);
    expect(Array.from(clone.data)).toEqual([8, 9]);
  });
});
