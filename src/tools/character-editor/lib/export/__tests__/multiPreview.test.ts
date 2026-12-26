import {
  calculateBankedBlocks,
  calculateBlocksByMode,
  calculateInterleavedBlocks,
  calculateMirroredBlocks,
  calculatePackBlocks,
  calculatePageAlignedBlocks,
  calculateSlotBlocks,
  calculateSplitBlocks,
  getInterleavedPreviewInfo,
  getMirroredPreviewInfo,
  getSplitPreviewInfo,
} from "@/tools/character-editor/lib/export/multiPreview";
import {
  getDefaultBankedOptions,
  getDefaultInterleavedOptions,
  getDefaultMirroredOptions,
  getDefaultPackOptions,
  getDefaultPageAlignedOptions,
  getDefaultSlotOptions,
  getDefaultSplitOptions,
} from "@/tools/character-editor/lib/export/multiTypes";
import type { RomBlock, RomEntry } from "@/tools/character-editor/lib/export/multi";
import type { LayoutMode } from "@/tools/character-editor/lib/export/multiTypes";
import { createMockCharacters, createMockConfig } from "@/tools/character-editor/lib/__tests__/testUtils";

/**
 * The address map the ROM export wizard draws in its preview sidebar. Every
 * layout mode computes its blocks here, and the user reads the result as
 * "this is what will be burned" - so a wrong offset is a wrong ROM, and the
 * only thing standing between the two is this module.
 *
 * It is pure: no DOM, no storage, no canvas. Its only imports are the sibling
 * layout modules. That makes it the cheapest high-value target in the tool,
 * and until now it had no suite of its own - the tool's plan does not mention
 * it at all.
 *
 * The blocks are asserted as contiguous, ordered address ranges rather than by
 * their colours or labels, because the address map is the part a programmer
 * acts on.
 */

/** A ROM entry of exactly `size` bytes. Contents do not affect the layout. */
function rom(name: string, size: number, color = "#ff0000"): RomEntry {
  return {
    id: `id-${name}`,
    characterSetId: `set-${name}`,
    name,
    characters: createMockCharacters(1, 8, 8),
    config: createMockConfig(),
    size,
    color,
  };
}

/** `[startAddress, endAddress]` for each block, in order. */
function ranges(blocks: RomBlock[]): Array<[number, number]> {
  return blocks.map((block) => [block.startAddress, block.endAddress]);
}

function labels(blocks: RomBlock[]): string[] {
  return blocks.map((block) => block.label);
}

/** Every block is non-empty and each starts exactly where the last ended. */
function expectContiguous(blocks: RomBlock[]): void {
  for (const [index, block] of blocks.entries()) {
    expect(block.endAddress).toBeGreaterThan(block.startAddress);
    expect(block.endAddress - block.startAddress).toBe(block.size);
    if (index > 0) {
      expect(block.startAddress).toBe(blocks[index - 1].endAddress);
    }
  }
}

describe("calculatePackBlocks", () => {
  it("lays ROMs end to end with no gaps", () => {
    const blocks = calculatePackBlocks([rom("A", 1024), rom("B", 2048)]);
    expect(ranges(blocks)).toEqual([
      [0, 1024],
      [1024, 3072],
    ]);
    expectContiguous(blocks);
  });

  it("returns nothing for an empty selection", () => {
    expect(calculatePackBlocks([])).toEqual([]);
  });

  it("records each ROM's position in the user's list", () => {
    const blocks = calculatePackBlocks([rom("A", 16), rom("B", 16), rom("C", 16)]);
    expect(blocks.map((block) => block.romIndex)).toEqual([0, 1, 2]);
    expect(blocks.map((block) => block.selectionIndex)).toEqual([0, 1, 2]);
  });

  it("labels each block with its ROM's name and colour", () => {
    const [block] = calculatePackBlocks([rom("Commodore", 16, "#00f5ff")]);
    expect(block).toMatchObject({ label: "Commodore", color: "#00f5ff", isFiller: false });
  });

  it("adds no padding when no options are given", () => {
    // The preview is also drawn before a format is chosen, with no options.
    expect(calculatePackBlocks([rom("A", 100)])).toHaveLength(1);
  });

  it("pads up to an explicit target size", () => {
    const options = { ...getDefaultPackOptions(), padToSize: 4096 };
    const blocks = calculatePackBlocks([rom("A", 1024)], options);
    expect(ranges(blocks)).toEqual([
      [0, 1024],
      [1024, 4096],
    ]);
    expect(blocks[1]).toMatchObject({ isFiller: true, label: "Padding", rom: null });
  });

  it("rounds up to the next power of two when asked", () => {
    const options = { ...getDefaultPackOptions(), padToPowerOf2: true };
    const blocks = calculatePackBlocks([rom("A", 1000)], options);
    expect(ranges(blocks)).toEqual([
      [0, 1000],
      [1000, 1024],
    ]);
  });

  it("adds no padding when the size is already a power of two", () => {
    const options = { ...getDefaultPackOptions(), padToPowerOf2: true };
    expect(calculatePackBlocks([rom("A", 2048)], options)).toHaveLength(1);
  });

  it("prefers an explicit target size over the power-of-two rounding", () => {
    const options = { ...getDefaultPackOptions(), padToSize: 5000, padToPowerOf2: true };
    const blocks = calculatePackBlocks([rom("A", 1000)], options);
    expect(blocks[1].endAddress).toBe(5000);
  });

  it("ignores a target size smaller than the content, which cannot truncate", () => {
    const options = { ...getDefaultPackOptions(), padToSize: 512 };
    expect(calculatePackBlocks([rom("A", 1024)], options)).toHaveLength(1);
  });

  it("marks the padding block as belonging to no ROM", () => {
    const options = { ...getDefaultPackOptions(), padToSize: 2048 };
    const [, padding] = calculatePackBlocks([rom("A", 1024)], options);
    expect(padding).toMatchObject({ romIndex: -1, selectionIndex: -1 });
  });
});

describe("calculateSlotBlocks", () => {
  const options = { ...getDefaultSlotOptions(), slotSize: 1024 };

  it("gives every ROM a slot of the configured size", () => {
    const blocks = calculateSlotBlocks([rom("A", 512), rom("B", 512)], options);
    expectContiguous(blocks);
    expect(blocks[blocks.length - 1].endAddress % 1024).toBe(0);
  });

  it("returns nothing for an empty selection", () => {
    expect(calculateSlotBlocks([], options)).toEqual([]);
  });

  it("uses exactly one slot per ROM under plain LSB addressing", () => {
    // No power-of-two rounding here: straight LSB decoding can address three
    // slots, so a fourth would be wasted space in the burned part.
    const blocks = calculateSlotBlocks(
      [rom("A", 1024), rom("B", 1024), rom("C", 1024)],
      options
    );
    expect(blocks[blocks.length - 1].endAddress).toBe(3 * 1024);
    expect(labels(blocks)).not.toContain("Empty slot");
  });

  it("rounds up to a power of two under MSB addressing, leaving empty slots", () => {
    // Bit-reversed decoding needs a full 2^k address space, so three ROMs
    // occupy four slots and the spare is empty rather than absent.
    const blocks = calculateSlotBlocks(
      [rom("A", 1024), rom("B", 1024), rom("C", 1024)],
      { ...options, addressingDirection: "msb" }
    );
    expect(blocks[blocks.length - 1].endAddress).toBe(4 * 1024);
    expect(labels(blocks)).toContain("Empty slot");
  });

  it("rounds up to a power of two when the address bits are inverted", () => {
    const blocks = calculateSlotBlocks(
      [rom("A", 1024), rom("B", 1024), rom("C", 1024)],
      { ...options, invertAddressBits: true }
    );
    expect(blocks[blocks.length - 1].endAddress).toBe(4 * 1024);
  });

  it("fills the unused tail of a slot rather than leaving it undefined", () => {
    const blocks = calculateSlotBlocks([rom("A", 512)], options);
    expect(labels(blocks)).toContain("Filler");
  });

  it("bit-reverses the slot order under MSB addressing", () => {
    // Needs at least three ROMs to be visible: with two the selection is one
    // bit wide and reversing a single bit is the identity.
    const roms = [rom("A", 1024), rom("B", 1024), rom("C", 1024)];
    const lsb = calculateSlotBlocks(roms, { ...options, addressingDirection: "lsb" });
    const msb = calculateSlotBlocks(roms, { ...options, addressingDirection: "msb" });
    expect(labels(lsb).slice(0, 3)).toEqual(["A", "B", "C"]);
    // Two bits reversed: ROM 1 (01) lands in slot 2 (10), ROM 2 (10) in slot 1.
    expect(labels(msb).slice(0, 3)).toEqual(["A", "C", "B"]);
  });

  it("leaves a one-bit selection unchanged, where reversal is the identity", () => {
    const roms = [rom("A", 1024), rom("B", 1024)];
    const lsb = calculateSlotBlocks(roms, { ...options, addressingDirection: "lsb" });
    const msb = calculateSlotBlocks(roms, { ...options, addressingDirection: "msb" });
    expect(labels(msb)).toEqual(labels(lsb));
  });
});

describe("calculatePageAlignedBlocks", () => {
  const options = { ...getDefaultPageAlignedOptions(), pageSize: 256 };

  it("ends with the padding a minimum size adds, and with none when the image is that large", () => {
    const padded = calculatePageAlignedBlocks([rom("A", 100)], { ...options, minimumTotalSize: 1024 });

    expect(ranges(padded)).toEqual([
      [0, 100],
      [100, 256],
      [256, 1024],
    ]);
    expect(padded[2]).toMatchObject({ label: "Padding", isFiller: true, rom: null, size: 768 });
    expect(calculatePageAlignedBlocks([rom("A", 100)], { ...options, minimumTotalSize: 256 })).toHaveLength(2);
  });

  it("returns nothing for an empty selection", () => {
    expect(calculatePageAlignedBlocks([], options)).toEqual([]);
  });

  it("pads each ROM up to the next page boundary", () => {
    const blocks = calculatePageAlignedBlocks([rom("A", 300), rom("B", 100)], options);
    expect(ranges(blocks)).toEqual([
      [0, 300],
      [300, 512],
      [512, 612],
      [612, 768],
    ]);
    expectContiguous(blocks);
  });

  it("starts every ROM on a page boundary", () => {
    const blocks = calculatePageAlignedBlocks(
      [rom("A", 300), rom("B", 100), rom("C", 700)],
      options
    );
    for (const block of blocks.filter((b) => !b.isFiller)) {
      expect(block.startAddress % 256).toBe(0);
    }
  });

  it("adds no padding to a ROM that already fills whole pages", () => {
    const blocks = calculatePageAlignedBlocks([rom("A", 512)], options);
    expect(blocks).toHaveLength(1);
    expect(ranges(blocks)).toEqual([[0, 512]]);
  });

  it("attributes each padding block to the ROM it follows", () => {
    // So the preview can shade the padding in that ROM's column.
    const blocks = calculatePageAlignedBlocks([rom("A", 300)], options);
    expect(blocks[1]).toMatchObject({
      isFiller: true,
      label: "Page Padding",
      selectionIndex: 0,
      romIndex: -1,
    });
  });

  it("honours a larger page size", () => {
    const blocks = calculatePageAlignedBlocks([rom("A", 300)], {
      ...options,
      pageSize: 1024,
    });
    expect(blocks[1].endAddress).toBe(1024);
  });
});

describe("calculateBankedBlocks", () => {
  const options = { ...getDefaultBankedOptions(), bankSize: 1024 };

  it("returns nothing for an empty selection", () => {
    expect(calculateBankedBlocks([], options)).toEqual([]);
  });

  it("emits no header block when the format is none", () => {
    const blocks = calculateBankedBlocks([rom("A", 1024)], options);
    expect(blocks[0].startAddress).toBe(0);
    expect(labels(blocks).join(" ")).not.toContain("Header");
  });

  it("puts a simple header at the front and offsets every bank behind it", () => {
    const blocks = calculateBankedBlocks([rom("A", 1024)], {
      ...options,
      headerFormat: "simple",
    });
    expect(blocks[0]).toMatchObject({ label: "Header (Simple)", startAddress: 0 });
    expect(blocks[1].startAddress).toBe(blocks[0].endAddress);
    expectContiguous(blocks);
  });

  it("labels a detailed header distinctly, since its size differs", () => {
    const simple = calculateBankedBlocks([rom("A", 1024)], {
      ...options,
      headerFormat: "simple",
    });
    const detailed = calculateBankedBlocks([rom("A", 1024)], {
      ...options,
      headerFormat: "detailed",
    });
    expect(detailed[0].label).toBe("Header (Detailed)");
    expect(detailed[0].endAddress).not.toBe(simple[0].endAddress);
  });

  it("names each bank by its index", () => {
    const blocks = calculateBankedBlocks([rom("A", 1024), rom("B", 1024)], options);
    expect(labels(blocks).some((label) => /^Bank \d+: A$/.test(label))).toBe(true);
  });

  it("uses one bank per ROM under plain LSB addressing", () => {
    const blocks = calculateBankedBlocks(
      [rom("A", 1024), rom("B", 1024), rom("C", 1024)],
      options
    );
    expect(blocks[blocks.length - 1].endAddress).toBe(3 * 1024);
  });

  it("rounds the bank count up to a power of two under MSB addressing", () => {
    const blocks = calculateBankedBlocks(
      [rom("A", 1024), rom("B", 1024), rom("C", 1024)],
      { ...options, addressingDirection: "msb" }
    );
    expect(blocks[blocks.length - 1].endAddress).toBe(4 * 1024);
  });
});

describe("calculateInterleavedBlocks", () => {
  const options = getDefaultInterleavedOptions();

  it("returns nothing for an empty selection", () => {
    expect(calculateInterleavedBlocks([], options)).toEqual([]);
  });

  it("shows one combined block, because interleaved output has no ROM regions", () => {
    // Every byte alternates between ROMs, so there is no contiguous range that
    // belongs to any one of them.
    const blocks = calculateInterleavedBlocks([rom("A", 512), rom("B", 512)], options);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toMatchObject({ rom: null, romIndex: -1, isFiller: false });
  });

  it("sizes the output as the widest ROM times the ROM count", () => {
    const blocks = calculateInterleavedBlocks([rom("A", 512), rom("B", 256)], options);
    expect(blocks[0].endAddress).toBe(512 * 2);
  });

  it("rounds a ROM up to a whole number of units", () => {
    // A 5-byte ROM interleaved by word occupies 3 words, not 2.5.
    const blocks = calculateInterleavedBlocks([rom("A", 5), rom("B", 5)], {
      ...options,
      unit: "word",
    });
    expect(blocks[0].endAddress).toBe(3 * 2 * 2);
  });

  it.each(["byte", "word", "dword"] as const)("names the %s unit in the label", (unit) => {
    const blocks = calculateInterleavedBlocks([rom("A", 16), rom("B", 16)], {
      ...options,
      unit,
    });
    expect(blocks[0].label).toBe(`Interleaved (${unit})`);
  });
});

describe("getInterleavedPreviewInfo", () => {
  const options = getDefaultInterleavedOptions();

  it.each([
    ["byte", 1],
    ["word", 2],
    ["dword", 4],
  ] as const)("reports %s as %d bytes", (unit, unitSize) => {
    const info = getInterleavedPreviewInfo([rom("A", 64)], { ...options, unit });
    expect(info.unitSize).toBe(unitSize);
  });

  it("spells out the interleave order one letter per ROM", () => {
    const info = getInterleavedPreviewInfo([rom("A", 4), rom("B", 4)], options);
    expect(info.pattern).toBe("A0 B0 A1 B1 A2 B2 A3 B3");
  });

  it("truncates a long pattern with an ellipsis rather than listing it all", () => {
    const info = getInterleavedPreviewInfo([rom("A", 64), rom("B", 64)], options);
    expect(info.pattern.startsWith("A0 B0 A1 B1 A2 B2 A3 B3")).toBe(true);
    expect(info.pattern.endsWith("...")).toBe(true);
  });

  it("counts the units of the widest ROM", () => {
    const info = getInterleavedPreviewInfo([rom("A", 64), rom("B", 16)], options);
    expect(info.unitCount).toBe(64);
  });

  it("survives an empty selection rather than reducing over nothing", () => {
    // Math.max of an empty list is -Infinity; the seed guards against it.
    const info = getInterleavedPreviewInfo([], options);
    expect(info).toMatchObject({ unitCount: 0, pattern: "" });
  });
});

describe("calculateMirroredBlocks", () => {
  it("returns nothing for an empty selection", () => {
    expect(calculateMirroredBlocks([], getDefaultMirroredOptions())).toEqual([]);
  });

  it("repeats the ROM until the target size is filled", () => {
    const blocks = calculateMirroredBlocks([rom("A", 1024)], {
      ...getDefaultMirroredOptions(),
      targetSize: 4096,
    });
    expect(ranges(blocks)).toEqual([
      [0, 1024],
      [1024, 2048],
      [2048, 3072],
      [3072, 4096],
    ]);
    expectContiguous(blocks);
  });

  it("names the first copy after the ROM and the rest as mirrors", () => {
    const blocks = calculateMirroredBlocks([rom("A", 1024)], {
      ...getDefaultMirroredOptions(),
      targetSize: 3072,
    });
    expect(labels(blocks)).toEqual(["A", "Mirror 1", "Mirror 2"]);
  });

  // It was drawn as one more copy, "Mirror 2 (partial)", in the ROM's colour. The bytes there are the filler.
  it("shows what is left after the last whole mirror as filler", () => {
    const blocks = calculateMirroredBlocks([rom("A", 1024)], {
      ...getDefaultMirroredOptions(),
      targetSize: 2560,
    });
    expect(ranges(blocks)).toEqual([
      [0, 1024],
      [1024, 2048],
      [2048, 2560],
    ]);
    expect(blocks[2]).toMatchObject({ label: "Filler", isFiller: true, rom: null, size: 512 });
    expect(blocks.slice(0, 2).map((block) => block.isFiller)).toEqual([false, false]);
  });

  /*
   * The blocks are drawn as the last step's address map, a row each, and are
   * what an agent is told. A row for every mirror is a few rows for a ROM
   * mirrored a few times, and two million for a character mirrored into 16 MB.
   */
  it("gives the mirrors after the first as one block once there are many of them", () => {
    const blocks = calculateMirroredBlocks([rom("A", 8)], { ...getDefaultMirroredOptions(), targetSize: 8192 + 4 });

    expect(labels(blocks)).toEqual(["A", "Mirrors 1 to 1023", "Filler"]);
    expect(ranges(blocks)).toEqual([
      [0, 8],
      [8, 8192],
      [8192, 8196],
    ]);
    expect(blocks[1]).toMatchObject({ isFiller: false, size: 8184, romIndex: 0 });
  });

  it("takes no longer for the largest target there is", () => {
    const started = performance.now();

    const blocks = calculateMirroredBlocks([rom("A", 8)], { ...getDefaultMirroredOptions(), targetSize: 16 * 1024 * 1024 });

    expect(blocks).toHaveLength(2);
    expect(blocks[1].endAddress).toBe(16 * 1024 * 1024);
    expect(performance.now() - started).toBeLessThan(200);
  });

  // Its mirrors were counted by dividing by its size, and a block made for each: without end.
  it("shows a ROM of no bytes as the filler the file is, and ends", () => {
    const blocks = calculateMirroredBlocks([rom("Empty", 0)], { ...getDefaultMirroredOptions(), targetSize: 16 });

    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toMatchObject({ label: "Filler", isFiller: true, rom: null, startAddress: 0, endAddress: 16, size: 16 });
    expect(calculateMirroredBlocks([rom("Empty", 0)], { ...getDefaultMirroredOptions(), targetSize: 0 })).toEqual([]);
  });

  it("still gives a row to each of a few mirrors", () => {
    const blocks = calculateMirroredBlocks([rom("A", 1024)], { ...getDefaultMirroredOptions(), targetSize: 16 * 1024 });

    expect(blocks).toHaveLength(16);
    expect(labels(blocks).slice(0, 3)).toEqual(["A", "Mirror 1", "Mirror 2"]);
  });

  it("does not mirror a ROM that already meets the target", () => {
    const blocks = calculateMirroredBlocks([rom("A", 4096)], {
      ...getDefaultMirroredOptions(),
      targetSize: 2048,
    });
    expect(blocks).toHaveLength(1);
    expect(blocks[0].endAddress).toBe(4096);
  });

  it("mirrors only the first ROM, which is all the mode supports", () => {
    const blocks = calculateMirroredBlocks([rom("A", 1024), rom("B", 1024)], {
      ...getDefaultMirroredOptions(),
      targetSize: 2048,
    });
    expect(blocks.every((block) => block.rom?.name === "A")).toBe(true);
  });
});

describe("getMirroredPreviewInfo", () => {
  const base = getDefaultMirroredOptions();

  it("counts whole mirrors when the target divides evenly", () => {
    expect(getMirroredPreviewInfo([rom("A", 1024)], { ...base, targetSize: 4096 })).toEqual({
      mirrorCount: 4,
      hasPartialMirror: false,
      partialMirrorSize: 0,
    });
  });

  it("counts and measures a partial final mirror", () => {
    expect(getMirroredPreviewInfo([rom("A", 1024)], { ...base, targetSize: 2560 })).toEqual({
      mirrorCount: 3,
      hasPartialMirror: true,
      partialMirrorSize: 512,
    });
  });

  it("reports a single copy when the ROM already meets the target", () => {
    expect(getMirroredPreviewInfo([rom("A", 4096)], { ...base, targetSize: 2048 })).toEqual({
      mirrorCount: 1,
      hasPartialMirror: false,
      partialMirrorSize: 0,
    });
  });

  it("reports nothing for an empty selection", () => {
    expect(getMirroredPreviewInfo([], base)).toEqual({
      mirrorCount: 0,
      hasPartialMirror: false,
      partialMirrorSize: 0,
    });
  });

  it("agrees with the block list it describes", () => {
    const options = { ...base, targetSize: 2560 };
    const blocks = calculateMirroredBlocks([rom("A", 1024)], options);
    expect(getMirroredPreviewInfo([rom("A", 1024)], options).mirrorCount).toBe(blocks.length);
  });
});

describe("calculateSplitBlocks", () => {
  const base = getDefaultSplitOptions();

  it("returns nothing for an empty selection", () => {
    expect(calculateSplitBlocks([], base)).toEqual([]);
  });

  it("splits a 16-bit ROM into two equal halves", () => {
    const blocks = calculateSplitBlocks([rom("A", 2048)], { ...base, wordSize: 16 });
    expect(ranges(blocks)).toEqual([
      [0, 1024],
      [1024, 2048],
    ]);
    expectContiguous(blocks);
  });

  it("splits a 32-bit ROM into four equal quarters", () => {
    const blocks = calculateSplitBlocks([rom("A", 2048)], { ...base, wordSize: 32 });
    expect(ranges(blocks)).toEqual([
      [0, 512],
      [512, 1024],
      [1024, 1536],
      [1536, 2048],
    ]);
  });

  it("orders the 16-bit sections by the chosen byte order", () => {
    const high = calculateSplitBlocks([rom("A", 2048)], {
      ...base,
      wordSize: 16,
      byteOrder: "high-first",
    });
    const low = calculateSplitBlocks([rom("A", 2048)], {
      ...base,
      wordSize: 16,
      byteOrder: "low-first",
    });
    expect(labels(high)).toEqual(["High Byte", "Low Byte"]);
    expect(labels(low)).toEqual(["Low Byte", "High Byte"]);
  });

  it("orders the 32-bit sections by the chosen byte order", () => {
    const high = calculateSplitBlocks([rom("A", 2048)], {
      ...base,
      wordSize: 32,
      byteOrder: "high-first",
    });
    const low = calculateSplitBlocks([rom("A", 2048)], {
      ...base,
      wordSize: 32,
      byteOrder: "low-first",
    });
    expect(labels(high)).toEqual(["Byte 3 (MSB)", "Byte 2", "Byte 1", "Byte 0 (LSB)"]);
    expect(labels(low)).toEqual([...labels(high)].reverse());
  });

  it("discards a trailing partial word rather than splitting it", () => {
    // 2050 bytes is 1025 whole words; the odd two bytes have no home.
    const blocks = calculateSplitBlocks([rom("A", 2050)], { ...base, wordSize: 16 });
    expect(ranges(blocks)).toEqual([
      [0, 1025],
      [1025, 2050],
    ]);
  });

  it("returns nothing when the ROM is smaller than one word", () => {
    expect(calculateSplitBlocks([rom("A", 2)], { ...base, wordSize: 32 })).toEqual([]);
  });

  it("splits only the first ROM, which is all the mode supports", () => {
    const blocks = calculateSplitBlocks([rom("A", 2048), rom("B", 2048)], base);
    expect(blocks.every((block) => block.rom?.name === "A")).toBe(true);
  });
});

describe("getSplitPreviewInfo", () => {
  const base = getDefaultSplitOptions();

  it("reports two sections for a 16-bit split", () => {
    expect(getSplitPreviewInfo([rom("A", 2048)], { ...base, wordSize: 16 })).toEqual({
      sectionCount: 2,
      sectionSize: 1024,
      sectionLabels: ["High Byte", "Low Byte"],
    });
  });

  it("reports four sections for a 32-bit split", () => {
    const info = getSplitPreviewInfo([rom("A", 2048)], { ...base, wordSize: 32 });
    expect(info).toMatchObject({ sectionCount: 4, sectionSize: 512 });
  });

  it("reports nothing for an empty selection", () => {
    expect(getSplitPreviewInfo([], base)).toEqual({
      sectionCount: 0,
      sectionSize: 0,
      sectionLabels: [],
    });
  });

  it("agrees with the block list it describes", () => {
    const options = { ...base, wordSize: 32 } as const;
    const info = getSplitPreviewInfo([rom("A", 2048)], options);
    const blocks = calculateSplitBlocks([rom("A", 2048)], options);
    expect(blocks).toHaveLength(info.sectionCount);
    expect(blocks[0].size).toBe(info.sectionSize);
  });
});

describe("calculateBlocksByMode", () => {
  const roms = [rom("A", 1024), rom("B", 1024)];

  it.each<LayoutMode>([
    "pack",
    "slot",
    "page-aligned",
    "banked",
    "interleaved",
    "mirrored",
    "split",
  ])("dispatches %s to a calculator that produces blocks", (mode) => {
    const options = {
      pack: getDefaultPackOptions(),
      slot: { ...getDefaultSlotOptions(), slotSize: 1024 },
      "page-aligned": getDefaultPageAlignedOptions(),
      banked: { ...getDefaultBankedOptions(), bankSize: 1024 },
      interleaved: getDefaultInterleavedOptions(),
      mirrored: { ...getDefaultMirroredOptions(), targetSize: 4096 },
      split: getDefaultSplitOptions(),
    }[mode];
    expect(calculateBlocksByMode(roms, options).length).toBeGreaterThan(0);
  });

  it("returns the same blocks as calling the mode's calculator directly", () => {
    const options = getDefaultPackOptions();
    expect(calculateBlocksByMode(roms, options)).toEqual(calculatePackBlocks(roms, options));
  });

  it("returns nothing for an empty selection, whatever the mode", () => {
    expect(calculateBlocksByMode([], getDefaultPackOptions())).toEqual([]);
    expect(calculateBlocksByMode([], getDefaultSplitOptions())).toEqual([]);
  });
});
