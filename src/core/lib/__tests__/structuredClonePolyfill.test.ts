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
