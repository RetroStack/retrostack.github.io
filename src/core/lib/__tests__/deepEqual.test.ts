import { deepEqual } from "../deepEqual";

describe("deepEqual", () => {
  it("compares primitives with Object.is semantics", () => {
    expect(deepEqual(1, 1)).toBe(true);
    expect(deepEqual("a", "a")).toBe(true);
    expect(deepEqual(NaN, NaN)).toBe(true);
    expect(deepEqual(0, -0)).toBe(false);
    expect(deepEqual(1, "1")).toBe(false);
    expect(deepEqual(null, undefined)).toBe(false);
    expect(deepEqual(null, {})).toBe(false);
  });

  it("compares nested objects and arrays by content", () => {
    const a = { pixels: [[true, false]], config: { width: 2, height: 1 } };
    expect(deepEqual(a, { pixels: [[true, false]], config: { width: 2, height: 1 } })).toBe(true);
    expect(deepEqual(a, { pixels: [[true, true]], config: { width: 2, height: 1 } })).toBe(false);
    expect(deepEqual(a, { pixels: [[true, false]], config: { width: 2 } })).toBe(false);
    expect(deepEqual(a, { pixels: [[true, false]], config: { width: 2, height: 1 }, extra: 1 })).toBe(false);
    expect(deepEqual([1, 2], [1, 2, 3])).toBe(false);
    expect(deepEqual([1, 2], { 0: 1, 1: 2 })).toBe(false);
  });

  it("compares typed arrays by element", () => {
    expect(deepEqual(new Uint8Array([1, 2]), new Uint8Array([1, 2]))).toBe(true);
    expect(deepEqual(new Uint8Array([1, 2]), new Uint8Array([1, 3]))).toBe(false);
    expect(deepEqual(new Uint8Array([1, 2]), new Uint8Array([1, 2, 3]))).toBe(false);
    expect(deepEqual(new Uint8Array([1, 2]), new Int8Array([1, 2]))).toBe(false);
    expect(deepEqual(new Uint8Array([1, 2]), [1, 2])).toBe(false);
  });

  it("treats the same reference as equal without walking it", () => {
    const cyclic: { self?: unknown } = {};
    cyclic.self = cyclic;
    expect(deepEqual(cyclic, cyclic)).toBe(true);
  });
});
