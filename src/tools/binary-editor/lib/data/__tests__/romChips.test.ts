/**
 * The ROM chip picker's list, now that the datasheet corpus extends it.
 *
 * The hand-written entries carry editorial fields the corpus has no equivalent
 * of, so the rule is that they win wherever both describe a part. These are
 * the assertions that keep that true.
 */
import {
  CURATED_ROM_CHIPS,
  GENERAL_ROM_CHIPS,
  formatChipSize,
} from "@/tools/binary-editor/lib/data/romChips";
import { CORPUS_ROM_CHIPS } from "@/tools/binary-editor/lib/data/corpusRomChips";

const key = (part: string) => part.toUpperCase().replace(/[^A-Z0-9]/g, "");

describe("the ROM chip list", () => {
  it("keeps every hand-written chip, ahead of the corpus", () => {
    expect(GENERAL_ROM_CHIPS.slice(0, CURATED_ROM_CHIPS.length)).toEqual(CURATED_ROM_CHIPS);
    expect(GENERAL_ROM_CHIPS.length).toBeGreaterThan(CURATED_ROM_CHIPS.length);
  });

  it("never has a corpus chip collide with anything already listed", () => {
    // Scoped to what the corpus adds. The hand-written list has one collision
    // of its own - intel-27256 and microchip-27c256 both claim "27C256" - which
    // predates this and is left alone.
    const curatedIds = new Set(CURATED_ROM_CHIPS.map((c) => c.id));
    const seen = new Map<string, string>();
    for (const chip of CURATED_ROM_CHIPS) {
      for (const part of chip.partNumbers) if (!seen.has(key(part))) seen.set(key(part), chip.id);
    }
    const clashes: string[] = [];
    for (const chip of GENERAL_ROM_CHIPS) {
      if (curatedIds.has(chip.id)) continue;
      for (const part of chip.partNumbers) {
        const owner = seen.get(key(part));
        if (owner && owner !== chip.id) clashes.push(`${part}: ${owner} and ${chip.id}`);
        else seen.set(key(part), chip.id);
      }
    }
    expect(clashes).toEqual([]);
  });

  it("drops a corpus chip whose part number the curated list already names", () => {
    // The 2716 is in both. The hand-written one has commonUses and a real
    // introduction year; the corpus one has neither.
    const curatedParts = new Set(CURATED_ROM_CHIPS.flatMap((c) => c.partNumbers.map(key)));
    const overlapping = CORPUS_ROM_CHIPS.filter((c) => c.partNumbers.some((p) => curatedParts.has(key(p))));
    expect(overlapping.length).toBeGreaterThan(0);
    for (const chip of overlapping) {
      expect(GENERAL_ROM_CHIPS.some((c) => c.id === chip.id)).toBe(false);
    }
  });

  it("gives every corpus chip a size, an organisation and a package", () => {
    for (const chip of CORPUS_ROM_CHIPS) {
      expect(chip.sizeBytes).toBeGreaterThan(0);
      expect(chip.sizeBits).toBe(chip.sizeBytes * 8);
      expect(chip.organization).toMatch(/^\d+[KM]? x \d+$/);
      // Whole bytes only - a geometry that is not is not a memory geometry.
      expect(chip.sizeBits % 8).toBe(0);
      expect(chip.packages).toEqual(["dip"]);
      expect(formatChipSize(chip.sizeBytes)).toBeTruthy();
    }
  });

  it("does not claim an introduction year it cannot know", () => {
    // A databook's year is the year of the book. The 2764 shipped in 1981 and
    // the corpus's copies of it are from 1984 and 1990.
    expect(CORPUS_ROM_CHIPS.every((chip) => chip.yearIntroduced === undefined)).toBe(true);
  });
});
