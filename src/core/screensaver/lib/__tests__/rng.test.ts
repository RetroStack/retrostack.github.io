import { createRng, nextFloat, nextInt, nextRange } from "../rng";

describe("createRng / nextFloat", () => {
  it("reproduces the same sequence from the same seed", () => {
    const a = createRng(12345);
    const b = createRng(12345);
    const seqA = Array.from({ length: 100 }, () => nextFloat(a));
    const seqB = Array.from({ length: 100 }, () => nextFloat(b));
    expect(seqA).toEqual(seqB);
  });

  it("produces different sequences from different seeds", () => {
    const a = createRng(1);
    const b = createRng(2);
    const seqA = Array.from({ length: 50 }, () => nextFloat(a));
    const seqB = Array.from({ length: 50 }, () => nextFloat(b));
    expect(seqA).not.toEqual(seqB);
  });

  it("stays within [0, 1)", () => {
    const rng = createRng(9);
    let outOfRange = 0;
    for (let i = 0; i < 10_000; i++) {
      const value = nextFloat(rng);
      if (value < 0 || value >= 1) outOfRange++;
    }
    expect(outOfRange).toBe(0);
  });

  it("has a mean near 0.5 over many draws", () => {
    const rng = createRng(4242);
    let total = 0;
    const draws = 100_000;
    for (let i = 0; i < draws; i++) total += nextFloat(rng);
    expect(total / draws).toBeCloseTo(0.5, 2);
  });
});

describe("nextInt", () => {
  it("stays within [0, maxExclusive)", () => {
    const rng = createRng(7);
    let bad = 0;
    for (let i = 0; i < 10_000; i++) {
      const value = nextInt(rng, 13);
      if (value < 0 || value >= 13 || !Number.isInteger(value)) bad++;
    }
    expect(bad).toBe(0);
  });

  it("reaches both ends of its range", () => {
    const rng = createRng(11);
    const seen = new Set<number>();
    for (let i = 0; i < 1000; i++) seen.add(nextInt(rng, 4));
    expect(seen).toEqual(new Set([0, 1, 2, 3]));
  });

  it("returns 0 for a non-positive bound rather than NaN", () => {
    const rng = createRng(1);
    expect(nextInt(rng, 0)).toBe(0);
    expect(nextInt(rng, -5)).toBe(0);
  });
});

describe("nextRange", () => {
  it("is inclusive at both ends", () => {
    const rng = createRng(3);
    const seen = new Set<number>();
    for (let i = 0; i < 1000; i++) seen.add(nextRange(rng, 2, 5));
    expect(seen).toEqual(new Set([2, 3, 4, 5]));
  });

  it("returns lo when the range is empty or inverted", () => {
    const rng = createRng(3);
    expect(nextRange(rng, 7, 7)).toBe(7);
    expect(nextRange(rng, 7, 2)).toBe(7);
  });
});
