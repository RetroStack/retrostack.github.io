/**
 * A snapshot carries the dimensions the set had when it was taken, and the set
 * may have been resized since. Its characters were decoded with the
 * snapshot's dimensions and then dropped into a set with other ones, so the
 * glyphs and the set disagreed about their size and Save cropped them.
 */
import { describeRestore, planSnapshotRestore } from "../snapshotRestore";
import { createMockCharacter, createMockConfig } from "./testUtils";
import type { Character } from "../types";

const blank = (count: number, width: number, height: number): Character[] =>
  Array.from({ length: count }, () => createMockCharacter(width, height, "empty"));
const filled = (count: number, width: number, height: number): Character[] =>
  Array.from({ length: count }, () => createMockCharacter(width, height, "filled"));
const all = (count: number) => new Set(Array.from({ length: count }, (_, index) => index));

const size = (character: Character) => `${character.pixels[0].length}x${character.pixels.length}`;

describe("planSnapshotRestore", () => {
  it("puts the whole snapshot back with the dimensions it was taken at", () => {
    const snapshot = { characters: filled(4, 8, 8), config: createMockConfig({ width: 8, height: 8 }) };
    const current = { characters: blank(4, 8, 16), config: createMockConfig({ width: 8, height: 16 }) };

    const plan = planSnapshotRestore(snapshot, all(4), current);

    expect(plan.kind).toBe("full");
    if (plan.kind !== "full") return;
    expect(plan.state.config).toMatchObject({ width: 8, height: 8 });
    expect(plan.state.characters.map(size)).toEqual(["8x8", "8x8", "8x8", "8x8"]);
    expect(plan.applied).toBe(4);
  });

  it("is a full restore when the snapshot has a different number of characters, too", () => {
    const snapshot = { characters: filled(2, 8, 8), config: createMockConfig() };
    const current = { characters: blank(6, 8, 8), config: createMockConfig() };

    const plan = planSnapshotRestore(snapshot, all(2), current);

    expect(plan.kind).toBe("full");
    if (plan.kind !== "full") return;
    expect(plan.state.characters).toHaveLength(2);
  });

  it("hands over the chosen characters untouched when the sizes agree", () => {
    const snapshot = { characters: filled(4, 8, 8), config: createMockConfig() };
    const current = { characters: blank(4, 8, 8), config: createMockConfig() };

    const plan = planSnapshotRestore(snapshot, new Set([1, 3]), current);

    expect(plan).toMatchObject({ kind: "partial", applied: 2, skipped: 0, resizedFrom: null });
    if (plan.kind !== "partial") return;
    expect([...plan.indices]).toEqual([1, 3]);
    expect(plan.characters[1]).toEqual(snapshot.characters[1]);
  });

  it("resizes the chosen characters to the set they go into, keeping the top left", () => {
    // Taken at 8x8; the set is 8x16 now. The other characters are 16 rows
    // tall, so these have to be as well.
    const snapshot = { characters: filled(4, 8, 8), config: createMockConfig({ width: 8, height: 8 }) };
    const current = { characters: blank(4, 8, 16), config: createMockConfig({ width: 8, height: 16 }) };

    const plan = planSnapshotRestore(snapshot, new Set([2]), current);

    expect(plan).toMatchObject({ kind: "partial", applied: 1, resizedFrom: { width: 8, height: 8 } });
    if (plan.kind !== "partial") return;
    const glyph = plan.characters[2];
    expect(size(glyph)).toBe("8x16");
    // The 8 rows it had, then 8 blank ones.
    expect(glyph.pixels.slice(0, 8).every((row) => row.every(Boolean))).toBe(true);
    expect(glyph.pixels.slice(8).every((row) => row.every((pixel) => !pixel))).toBe(true);
    // The snapshot's own characters are not altered: the preview still shows them.
    expect(size(snapshot.characters[2])).toBe("8x8");
  });

  it("counts only the characters the set has room for", () => {
    // The snapshot has six characters and the set has four now. Five and six
    // have nowhere to go, and the toast used to count them as restored.
    const snapshot = { characters: filled(6, 8, 8), config: createMockConfig() };
    const current = { characters: blank(4, 8, 8), config: createMockConfig() };

    const plan = planSnapshotRestore(snapshot, new Set([0, 4, 5]), current);

    expect(plan).toMatchObject({ kind: "partial", applied: 1, skipped: 2 });
    if (plan.kind !== "partial") return;
    expect([...plan.indices]).toEqual([0]);
  });
});

describe("describeRestore", () => {
  const snapshot = { characters: filled(6, 8, 8), config: createMockConfig({ width: 8, height: 8 }) };

  it("gives the count alone when everything went in as it was", () => {
    const current = { characters: blank(6, 8, 8), config: createMockConfig() };
    expect(describeRestore(planSnapshotRestore(snapshot, all(6), current))).toEqual({ characters: 6 });
    expect(describeRestore(planSnapshotRestore(snapshot, new Set([1, 2]), current))).toEqual({ characters: 2 });
  });

  it("says what was resized and what had nowhere to go", () => {
    const current = { characters: blank(4, 8, 16), config: createMockConfig({ width: 8, height: 16 }) };
    expect(describeRestore(planSnapshotRestore(snapshot, new Set([0, 5]), current))).toEqual({
      characters: 1,
      resizedFrom: "8x8",
      skipped: 1,
    });
  });
});
