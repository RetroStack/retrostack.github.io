/*
 * Which bytes are not the saved copy's. Asked by offset, because the grid
 * draws a screenful of a file that may hold sixteen million.
 */
import { modifiedSince } from "../modified";

const bytes = (...values: number[]) => new Uint8Array(values);

describe("modifiedSince", () => {
  it("has the offsets whose byte differs, and counts them", () => {
    const modified = modifiedSince(bytes(1, 2, 3, 4), bytes(1, 9, 3, 8));

    expect([0, 1, 2, 3].map((offset) => modified.has(offset))).toEqual([false, true, false, true]);
    expect(modified.size).toBe(2);
  });

  it("has none for the saved bytes themselves", () => {
    const saved = bytes(1, 2, 3);

    expect(modifiedSince(saved, saved).size).toBe(0);
    expect(modifiedSince(saved, saved).has(1)).toBe(false);
    // Other bytes of the same values are the same bytes.
    expect(modifiedSince(saved, bytes(1, 2, 3)).size).toBe(0);
  });

  it("has every byte the saved copy has no byte for", () => {
    const modified = modifiedSince(bytes(1, 2), bytes(1, 2, 0, 0));

    expect([1, 2, 3].map((offset) => modified.has(offset))).toEqual([false, true, true]);
    expect(modified.size).toBe(2);
  });

  it("has nothing past the end, or before the start", () => {
    const modified = modifiedSince(bytes(1, 2, 3, 4), bytes(9));

    expect([-1, 1, 4].map((offset) => modified.has(offset))).toEqual([false, false, false]);
    expect(modified.size).toBe(1);
  });
});
