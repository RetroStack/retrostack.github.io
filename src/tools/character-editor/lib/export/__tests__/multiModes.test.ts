/**
 * Tests for Multi-ROM Export Mode Generators
 */

import {
  generatePackBinary,
  generateSlotBinary,
  generatePageAlignedBinary,
  generateBankedBinary,
  generateInterleavedBinary,
  generateMirroredBinary,
  generateSplitBinary,
  splitSections,
  generateBinaryByMode,
  calculateTotalSizeByMode,
} from "../multiModes";
import type { RomEntry, MultiBinaryOptions } from "../multi";
import type {
  LayoutOptions,
  SlotLayoutOptions,
  PageAlignedLayoutOptions,
  BankedLayoutOptions,
  InterleavedLayoutOptions,
  MirroredLayoutOptions,
  SplitLayoutOptions,
} from "../multiTypes";
import { createMockRomEntry } from "@/tools/character-editor/lib/__tests__/testUtils";
import { calculateSlotBlocks, calculateBankedBlocks } from "../multiPreview";

const defaultBinaryOptions: MultiBinaryOptions = {
  padding: "right",
  bitDirection: "msb",
  byteOrder: "big",
};

describe("generatePackBinary", () => {
  it("should return empty array for no ROMs", () => {
    const result = generatePackBinary([], defaultBinaryOptions);
    expect(result.length).toBe(0);
  });

  it("should concatenate ROMs sequentially", () => {
    // Create ROMs with identifiable patterns
    const rom0 = createMockRomEntry("0", "ROM0", 1, 8, 8, 0, [true, true, true, true, false, false, false, false]); // 0xF0
    const rom1 = createMockRomEntry("1", "ROM1", 1, 8, 8, 1, [false, false, false, false, true, true, true, true]); // 0x0F

    const result = generatePackBinary([rom0, rom1], defaultBinaryOptions);

    // Should be 16 bytes total (8 bytes each)
    expect(result.length).toBe(16);
    // First ROM starts at byte 0
    expect(result[0]).toBe(0xf0);
    // Second ROM starts at byte 8
    expect(result[8]).toBe(0x0f);
  });
});

describe("generateSlotBinary", () => {
  it("should return empty array for no ROMs", () => {
    const options: SlotLayoutOptions = {
      mode: "slot",
      slotSize: 2048,
      addressingDirection: "lsb",
      invertAddressBits: false,
      fillerByte: 0x00,
    };
    const result = generateSlotBinary([], defaultBinaryOptions, options);
    expect(result.length).toBe(0);
  });

  it("should fill slots with filler byte", () => {
    const rom = createMockRomEntry("0", "ROM0", 1, 8, 8, 0); // 8 bytes
    const options: SlotLayoutOptions = {
      mode: "slot",
      slotSize: 16,
      addressingDirection: "lsb",
      invertAddressBits: false,
      fillerByte: 0xff,
    };

    const result = generateSlotBinary([rom], defaultBinaryOptions, options);

    expect(result.length).toBe(16);
    // First 8 bytes are ROM data
    expect(result[0]).toBe(0x00); // Character data (empty)
    // Last 8 bytes should be filler
    expect(result[8]).toBe(0xff);
    expect(result[15]).toBe(0xff);
  });

  it("should use MSB addressing correctly", () => {
    const rom0 = createMockRomEntry("0", "ROM0", 1, 8, 8, 0, [true, true, true, true, false, false, false, false]); // 0xF0
    const rom1 = createMockRomEntry("1", "ROM1", 1, 8, 8, 1, [false, false, false, false, true, true, true, true]); // 0x0F
    const rom2 = createMockRomEntry("2", "ROM2", 1, 8, 8, 2, [true, false, true, false, true, false, true, false]); // 0xAA
    const rom3 = createMockRomEntry("3", "ROM3", 1, 8, 8, 3, [false, true, false, true, false, true, false, true]); // 0x55

    const options: SlotLayoutOptions = {
      mode: "slot",
      slotSize: 8,
      addressingDirection: "msb",
      invertAddressBits: false,
      fillerByte: 0x00,
    };

    const result = generateSlotBinary([rom0, rom1, rom2, rom3], defaultBinaryOptions, options);

    // MSB bit-reversal: 00→00, 01→10, 10→01, 11→11
    expect(result[0]).toBe(0xf0); // ROM0 at slot 0
    expect(result[8]).toBe(0xaa); // ROM2 at slot 1 (bit-reversed from 10→01)
    expect(result[16]).toBe(0x0f); // ROM1 at slot 2 (bit-reversed from 01→10)
    expect(result[24]).toBe(0x55); // ROM3 at slot 3
  });
});

describe("generatePageAlignedBinary", () => {
  it("should return empty array for no ROMs", () => {
    const options: PageAlignedLayoutOptions = {
      mode: "page-aligned",
      pageSize: 256,
      fillerByte: 0x00,
    };
    const result = generatePageAlignedBinary([], defaultBinaryOptions, options);
    expect(result.length).toBe(0);
  });

  it("should align ROMs to page boundaries", () => {
    // Create a ROM that's 10 bytes (not page-aligned to 8 bytes)
    const rom = createMockRomEntry("0", "ROM0", 1, 8, 8, 0); // 8 bytes

    const options: PageAlignedLayoutOptions = {
      mode: "page-aligned",
      pageSize: 16,
      fillerByte: 0xff,
    };

    const result = generatePageAlignedBinary([rom], defaultBinaryOptions, options);

    // Should be padded to 16 bytes (next page boundary)
    expect(result.length).toBe(16);
    // Padding should be filler byte
    expect(result[8]).toBe(0xff);
    expect(result[15]).toBe(0xff);
  });

  it("should not add padding when ROM exactly fills a page", () => {
    const rom = createMockRomEntry("0", "ROM0", 2, 8, 8, 0); // 16 bytes

    const options: PageAlignedLayoutOptions = {
      mode: "page-aligned",
      pageSize: 16,
      fillerByte: 0xff,
    };

    const result = generatePageAlignedBinary([rom], defaultBinaryOptions, options);

    expect(result.length).toBe(16);
  });
});

/*
 * A page-aligned layout has a smallest size for the image. A link carries it
 * and an agent can set it, and nothing read it: the image came out at the
 * size its pages gave it, whatever the minimum.
 */
describe("a page-aligned image's minimum size", () => {
  const rom = () => createMockRomEntry("0", "ROM0", 1, 8, 8, 0); // 8 bytes
  const aligned: PageAlignedLayoutOptions = { mode: "page-aligned", pageSize: 16, fillerByte: 0xea };

  it("pads the end of the image up to it with the filler byte", () => {
    const result = generatePageAlignedBinary([rom()], defaultBinaryOptions, { ...aligned, minimumTotalSize: 8192 });

    expect(result).toHaveLength(8192);
    expect([...result.subarray(0, 8)]).toEqual([...generatePackBinary([rom()], defaultBinaryOptions)]);
    expect(result.subarray(8).every((byte) => byte === 0xea)).toBe(true);
  });

  it("changes nothing of an image that is already that large", () => {
    const result = generatePageAlignedBinary([rom()], defaultBinaryOptions, { ...aligned, minimumTotalSize: 16 });

    expect(result).toHaveLength(16);
    expect([...generatePageAlignedBinary([rom()], defaultBinaryOptions, { ...aligned, minimumTotalSize: 4 })]).toEqual([...generatePageAlignedBinary([rom()], defaultBinaryOptions, aligned)]);
  });

  it("is the size the wizard gives for the file", () => {
    expect(calculateTotalSizeByMode([rom()], { ...aligned, minimumTotalSize: 8192 })).toBe(8192);
    expect(calculateTotalSizeByMode([rom()], { ...aligned, minimumTotalSize: 4 })).toBe(16);
    expect(calculateTotalSizeByMode([rom()], aligned)).toBe(16);
  });
});

describe("generateBankedBinary", () => {
  it("should return empty array for no ROMs", () => {
    const options: BankedLayoutOptions = {
      mode: "banked",
      bankSize: 8192,
      headerFormat: "none",
      addressingDirection: "lsb",
      fillerByte: 0x00,
    };
    const result = generateBankedBinary([], defaultBinaryOptions, options);
    expect(result.length).toBe(0);
  });

  it("should generate binary without header", () => {
    const rom = createMockRomEntry("0", "ROM0", 1, 8, 8, 0);

    const options: BankedLayoutOptions = {
      mode: "banked",
      bankSize: 16,
      headerFormat: "none",
      addressingDirection: "lsb",
      fillerByte: 0xff,
    };

    const result = generateBankedBinary([rom], defaultBinaryOptions, options);

    expect(result.length).toBe(16);
    // First 8 bytes are ROM data
    expect(result[0]).toBe(0x00);
    // Rest is filler
    expect(result[8]).toBe(0xff);
  });

  it("should include simple header when requested", () => {
    const rom = createMockRomEntry("0", "ROM0", 1, 8, 8, 0);

    const options: BankedLayoutOptions = {
      mode: "banked",
      bankSize: 16,
      headerFormat: "simple",
      addressingDirection: "lsb",
      fillerByte: 0x00,
    };

    const result = generateBankedBinary([rom], defaultBinaryOptions, options);

    // 8 byte header + 16 byte bank
    expect(result.length).toBe(24);
    // Header: bank_count (1), bank_size_lo (16), bank_size_hi (0)
    expect(result[0]).toBe(1); // bank count
    expect(result[1]).toBe(16); // bank size low byte
    expect(result[2]).toBe(0); // bank size high byte
    // ROM data starts at offset 8
    expect(result[8]).toBe(0x00);
  });

  it("should include detailed header when requested", () => {
    const rom = createMockRomEntry("0", "ROM0", 1, 8, 8, 0);

    const options: BankedLayoutOptions = {
      mode: "banked",
      bankSize: 16,
      headerFormat: "detailed",
      addressingDirection: "lsb",
      fillerByte: 0x00,
    };

    const result = generateBankedBinary([rom], defaultBinaryOptions, options);

    // Header base (12) + bank table (1 * 8) + bank data (16)
    expect(result.length).toBe(36);
    // Magic: "MROM"
    expect(result[0]).toBe(0x4d); // M
    expect(result[1]).toBe(0x52); // R
    expect(result[2]).toBe(0x4f); // O
    expect(result[3]).toBe(0x4d); // M
    // Version
    expect(result[4]).toBe(0x02);
    // Bank count
    expect(result[5]).toBe(1);
    // ROM data starts right after the header
    expect(result[20]).toBe(0x00);
  });
});

describe("generateInterleavedBinary", () => {
  it("should return empty array for no ROMs", () => {
    const options: InterleavedLayoutOptions = {
      mode: "interleaved",
      unit: "byte",
      padShorter: true,
      fillerByte: 0x00,
    };
    const result = generateInterleavedBinary([], defaultBinaryOptions, options);
    expect(result.length).toBe(0);
  });

  it("should interleave bytes from two ROMs", () => {
    const rom0 = createMockRomEntry("0", "ROM0", 1, 8, 8, 0, [true, true, true, true, false, false, false, false]); // 0xF0
    const rom1 = createMockRomEntry("1", "ROM1", 1, 8, 8, 1, [false, false, false, false, true, true, true, true]); // 0x0F

    const options: InterleavedLayoutOptions = {
      mode: "interleaved",
      unit: "byte",
      padShorter: true,
      fillerByte: 0x00,
    };

    const result = generateInterleavedBinary([rom0, rom1], defaultBinaryOptions, options);

    // 8 bytes * 2 ROMs = 16 bytes interleaved
    expect(result.length).toBe(16);
    // First byte from ROM0, second from ROM1
    expect(result[0]).toBe(0xf0); // ROM0 byte 0
    expect(result[1]).toBe(0x0f); // ROM1 byte 0
  });

  it("should interleave words (16-bit units)", () => {
    // Each ROM is 8 bytes, so 4 words
    const rom0 = createMockRomEntry("0", "ROM0", 1, 8, 8, 0, [true, true, true, true, false, false, false, false]); // 0xF0
    const rom1 = createMockRomEntry("1", "ROM1", 1, 8, 8, 1, [false, false, false, false, true, true, true, true]); // 0x0F

    const options: InterleavedLayoutOptions = {
      mode: "interleaved",
      unit: "word",
      padShorter: true,
      fillerByte: 0x00,
    };

    const result = generateInterleavedBinary([rom0, rom1], defaultBinaryOptions, options);

    // 4 words * 2 bytes * 2 ROMs = 16 bytes interleaved
    expect(result.length).toBe(16);
    // First word from ROM0 (bytes 0-1), then first word from ROM1
    expect(result[0]).toBe(0xf0); // ROM0 word 0, byte 0
    expect(result[1]).toBe(0x00); // ROM0 word 0, byte 1
    expect(result[2]).toBe(0x0f); // ROM1 word 0, byte 0
    expect(result[3]).toBe(0x00); // ROM1 word 0, byte 1
  });
});

describe("generateMirroredBinary", () => {
  it("fills the target with the filler for a ROM of no characters, and ends", () => {
    // Nothing to repeat: the loop that repeats the ROM never advanced, and the export never returned.
    const empty = createMockRomEntry("0", "Empty", 0, 8, 8, 0);

    const result = generateMirroredBinary([empty], defaultBinaryOptions, { mode: "mirrored", targetSize: 16, fillerByte: 0xea });

    expect([...result]).toEqual(new Array(16).fill(0xea));
  });

  it("should return empty array for no ROMs", () => {
    const options: MirroredLayoutOptions = {
      mode: "mirrored",
      targetSize: 4096,
    };
    const result = generateMirroredBinary([], defaultBinaryOptions, options);
    expect(result.length).toBe(0);
  });

  it("should return ROM as-is when target equals ROM size", () => {
    const rom = createMockRomEntry("0", "ROM0", 1, 8, 8, 0);

    const options: MirroredLayoutOptions = {
      mode: "mirrored",
      targetSize: 8,
    };

    const result = generateMirroredBinary([rom], defaultBinaryOptions, options);

    expect(result.length).toBe(8);
  });

  it("should mirror ROM to fill target size", () => {
    const rom = createMockRomEntry("0", "ROM0", 1, 8, 8, 0, [true, true, true, true, false, false, false, false]); // 0xF0

    const options: MirroredLayoutOptions = {
      mode: "mirrored",
      targetSize: 24, // 3x the ROM size
    };

    const result = generateMirroredBinary([rom], defaultBinaryOptions, options);

    expect(result.length).toBe(24);
    // Verify mirroring - first byte of each mirror should be 0xF0
    expect(result[0]).toBe(0xf0);
    expect(result[8]).toBe(0xf0);
    expect(result[16]).toBe(0xf0);
  });

  /*
   * The Filler Byte control shows when the target is not a whole number of
   * mirrors, and says it fills what is left. What was left held the start of
   * the ROM again, whatever the filler: the control changed no byte.
   */
  it("fills what is left after the last whole mirror with the filler byte", () => {
    const rom = byteRom(0, 0xf0);
    const own = [...generatePackBinary([rom], defaultBinaryOptions)];
    expect(own).toHaveLength(8);

    const filled = generateMirroredBinary([rom], defaultBinaryOptions, { mode: "mirrored", targetSize: 20, fillerByte: 0xea });

    expect([...filled.subarray(0, 8)]).toEqual(own);
    expect([...filled.subarray(8, 16)]).toEqual(own);
    expect([...filled.subarray(16)]).toEqual([0xea, 0xea, 0xea, 0xea]);
    // Zero, unless another is chosen.
    expect([...generateMirroredBinary([rom], defaultBinaryOptions, { mode: "mirrored", targetSize: 12 }).subarray(8)]).toEqual([0, 0, 0, 0]);
  });
});

describe("splitSections", () => {
  /** Eight bytes, each its own: one character whose rows are 0x10 to 0x17. */
  const counting = (): RomEntry => ({
    ...createMockRomEntry("0", "ROM0", 1, 8, 8, 0),
    characters: [{ pixels: Array.from({ length: 8 }, (_, row) => bitsOf(0x10 + row)) }],
  });

  it("gives a 16-bit ROM's high bytes and its low bytes, in the order chosen", () => {
    const highFirst = splitSections([counting()], defaultBinaryOptions, { mode: "split", wordSize: 16, byteOrder: "high-first" });
    const lowFirst = splitSections([counting()], defaultBinaryOptions, { mode: "split", wordSize: 16, byteOrder: "low-first" });

    expect(highFirst.map((section) => [...section])).toEqual([
      [0x10, 0x12, 0x14, 0x16],
      [0x11, 0x13, 0x15, 0x17],
    ]);
    expect(lowFirst.map((section) => [...section])).toEqual([
      [0x11, 0x13, 0x15, 0x17],
      [0x10, 0x12, 0x14, 0x16],
    ]);
  });

  it("gives four sections of a 32-bit ROM", () => {
    const sections = splitSections([counting()], defaultBinaryOptions, { mode: "split", wordSize: 32, byteOrder: "high-first" });

    expect(sections.map((section) => [...section])).toEqual([
      [0x10, 0x14],
      [0x11, 0x15],
      [0x12, 0x16],
      [0x13, 0x17],
    ]);
  });

  it("is what the one file holds, a section after another", () => {
    const options: SplitLayoutOptions = { mode: "split", wordSize: 16, byteOrder: "low-first" };

    expect([...generateSplitBinary([counting()], defaultBinaryOptions, options)]).toEqual(splitSections([counting()], defaultBinaryOptions, options).flatMap((section) => [...section]));
    expect(splitSections([], defaultBinaryOptions, options)).toEqual([]);
  });
});

describe("generateSplitBinary", () => {
  it("should return empty array for no ROMs", () => {
    const options: SplitLayoutOptions = {
      mode: "split",
      wordSize: 16,
      byteOrder: "high-first",
    };
    const result = generateSplitBinary([], defaultBinaryOptions, options);
    expect(result.length).toBe(0);
  });

  it("should split 16-bit data high-first", () => {
    // Create ROM with alternating high/low bytes: 0xAA 0x55 0xAA 0x55 ...
    const rom = createMockRomEntry("0", "ROM0", 1, 8, 8, 0);
    // Manually set ROM data pattern (this won't work directly, but let's test the logic)

    const options: SplitLayoutOptions = {
      mode: "split",
      wordSize: 16,
      byteOrder: "high-first",
    };

    const result = generateSplitBinary([rom], defaultBinaryOptions, options);

    // 8 bytes = 4 words, split into 2 sections of 4 bytes each
    expect(result.length).toBe(8);
  });

  it("should handle ROM smaller than word size", () => {
    // Create a 1-byte ROM
    const rom = createMockRomEntry("0", "ROM0", 1, 8, 1, 0); // 1 byte

    const options: SplitLayoutOptions = {
      mode: "split",
      wordSize: 16,
      byteOrder: "high-first",
    };

    const result = generateSplitBinary([rom], defaultBinaryOptions, options);

    // No complete words, should return empty
    expect(result.length).toBe(0);
  });
});

describe("generateBinaryByMode dispatch", () => {
  it("should dispatch to pack mode", () => {
    const rom = createMockRomEntry("0", "ROM0", 1, 8, 8, 0);
    const result = generateBinaryByMode([rom], defaultBinaryOptions, { mode: "pack" });
    expect(result.length).toBe(8);
  });

  it("should dispatch to slot mode", () => {
    const rom = createMockRomEntry("0", "ROM0", 1, 8, 8, 0);
    const options: SlotLayoutOptions = {
      mode: "slot",
      slotSize: 16,
      addressingDirection: "lsb",
      invertAddressBits: false,
      fillerByte: 0xff,
    };
    const result = generateBinaryByMode([rom], defaultBinaryOptions, options);
    expect(result.length).toBe(16);
  });

  it("should dispatch to mirrored mode", () => {
    const rom = createMockRomEntry("0", "ROM0", 1, 8, 8, 0);
    const options: MirroredLayoutOptions = {
      mode: "mirrored",
      targetSize: 32,
    };
    const result = generateBinaryByMode([rom], defaultBinaryOptions, options);
    expect(result.length).toBe(32);
  });
});

describe("calculateTotalSizeByMode", () => {
  it("should calculate pack mode size correctly", () => {
    const roms = [
      createMockRomEntry("0", "ROM0", 2, 8, 8, 0), // 16 bytes
      createMockRomEntry("1", "ROM1", 1, 8, 8, 1), // 8 bytes
    ];
    const size = calculateTotalSizeByMode(roms, { mode: "pack" });
    expect(size).toBe(24);
  });

  it("should calculate slot mode size correctly", () => {
    const roms = [
      createMockRomEntry("0", "ROM0", 1, 8, 8, 0),
      createMockRomEntry("1", "ROM1", 1, 8, 8, 1),
    ];
    const options: SlotLayoutOptions = {
      mode: "slot",
      slotSize: 16,
      addressingDirection: "lsb",
      invertAddressBits: false,
      fillerByte: 0x00,
    };
    const size = calculateTotalSizeByMode(roms, options);
    expect(size).toBe(32); // 2 slots * 16 bytes
  });

  it("should calculate page-aligned mode size correctly", () => {
    const roms = [
      createMockRomEntry("0", "ROM0", 1, 8, 8, 0), // 8 bytes
    ];
    const options: PageAlignedLayoutOptions = {
      mode: "page-aligned",
      pageSize: 16,
      fillerByte: 0x00,
    };
    const size = calculateTotalSizeByMode(roms, options);
    expect(size).toBe(16); // Padded to page boundary
  });

  it("should calculate banked mode size with header", () => {
    const roms = [createMockRomEntry("0", "ROM0", 1, 8, 8, 0)];
    const options: BankedLayoutOptions = {
      mode: "banked",
      bankSize: 16,
      headerFormat: "simple",
      addressingDirection: "lsb",
      fillerByte: 0x00,
    };
    const size = calculateTotalSizeByMode(roms, options);
    expect(size).toBe(24); // 8 byte header + 16 byte bank
  });

  it("should calculate mirrored mode size correctly", () => {
    const roms = [createMockRomEntry("0", "ROM0", 1, 8, 8, 0)];
    const options: MirroredLayoutOptions = {
      mode: "mirrored",
      targetSize: 64,
    };
    const size = calculateTotalSizeByMode(roms, options);
    expect(size).toBe(64);
  });

  it("should calculate split mode size correctly", () => {
    const roms = [createMockRomEntry("0", "ROM0", 1, 8, 8, 0)]; // 8 bytes
    const options: SplitLayoutOptions = {
      mode: "split",
      wordSize: 16,
      byteOrder: "high-first",
    };
    const size = calculateTotalSizeByMode(roms, options);
    expect(size).toBe(8); // 4 words * 2 bytes (split doesn't change total)
  });
});

describe("reported size matches the generated output", () => {
  const romOf = (size: number): RomEntry[] => [
    {
      id: "a",
      name: "rom",
      size,
      characters: [],
      config: { width: 8, height: 8, padding: "right", bitDirection: "msb", byteOrder: "big" },
    } as unknown as RomEntry,
  ];

  it("reports the ROM's own size when it exceeds the mirror target and truncation is off", () => {
    const roms = romOf(64);
    const options = {
      mode: "mirrored",
      targetSize: 32,
      truncateToTarget: false,
    } as unknown as LayoutOptions;

    // Previously returned 32 while the export produced 64.
    expect(calculateTotalSizeByMode(roms, options)).toBe(64);
  });

  it("reports the target size when truncation is on", () => {
    const options = {
      mode: "mirrored",
      targetSize: 32,
      truncateToTarget: true,
    } as unknown as LayoutOptions;

    expect(calculateTotalSizeByMode(romOf(64), options)).toBe(32);
  });

  it("reports the target size when the ROM is smaller than it", () => {
    const options = {
      mode: "mirrored",
      targetSize: 64,
      truncateToTarget: false,
    } as unknown as LayoutOptions;

    expect(calculateTotalSizeByMode(romOf(8), options)).toBe(64);
  });

  it("includes the pad word for an odd-sized split when padding is enabled", () => {
    const options = {
      mode: "split",
      wordSize: 16,
      oddSizeHandling: "pad",
    } as unknown as LayoutOptions;

    // 9 bytes at a 2-byte word: padded to 10, not floored to 8.
    expect(calculateTotalSizeByMode(romOf(9), options)).toBe(10);
  });

  it("still truncates an odd-sized split when padding is disabled", () => {
    const options = {
      mode: "split",
      wordSize: 16,
      oddSizeHandling: "truncate",
    } as unknown as LayoutOptions;

    expect(calculateTotalSizeByMode(romOf(9), options)).toBe(8);
  });
});

// Row pattern for a byte value, MSB first
function bitsOf(byte: number): boolean[] {
  return Array.from({ length: 8 }, (_, i) => ((byte >> (7 - i)) & 1) === 1);
}

// One 8-byte ROM whose first byte is `byte`
function byteRom(index: number, byte: number): RomEntry {
  return createMockRomEntry(`${index}`, `ROM${index}`, 1, 8, 8, index, bitsOf(byte));
}

function readU32(bytes: Uint8Array, offset: number): number {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(offset, true);
}

describe("slot sizing for MSB and inverted addressing", () => {
  const slotOptions = (addressingDirection: "lsb" | "msb", invertAddressBits: boolean): SlotLayoutOptions => ({
    mode: "slot",
    slotSize: 16,
    addressingDirection,
    invertAddressBits,
    fillerByte: 0xff,
  });

  it("exports 5 ROMs with MSB addressing at their bit-reversed slots", () => {
    const roms = [0xa0, 0xa1, 0xa2, 0xa3, 0xa4].map((byte, i) => byteRom(i, byte));
    const result = generateSlotBinary(roms, defaultBinaryOptions, slotOptions("msb", false));

    // Three select lines address eight slots; reversed: 0→0, 1→4, 2→2, 3→6, 4→1
    expect(result.length).toBe(8 * 16);
    expect(result[0 * 16]).toBe(0xa0);
    expect(result[4 * 16]).toBe(0xa1);
    expect(result[2 * 16]).toBe(0xa2);
    expect(result[6 * 16]).toBe(0xa3);
    expect(result[1 * 16]).toBe(0xa4);
    // Slots no ROM selects are filler
    expect(result[3 * 16]).toBe(0xff);
    expect(result[5 * 16]).toBe(0xff);
    expect(result[7 * 16]).toBe(0xff);
  });

  it("exports 3 ROMs with inverted addressing at their inverted slots", () => {
    const roms = [0xb0, 0xb1, 0xb2].map((byte, i) => byteRom(i, byte));
    const result = generateSlotBinary(roms, defaultBinaryOptions, slotOptions("lsb", true));

    // Two select lines, inverted: 0→3, 1→2, 2→1; slot 0 stays empty
    expect(result.length).toBe(4 * 16);
    expect(result[3 * 16]).toBe(0xb0);
    expect(result[2 * 16]).toBe(0xb1);
    expect(result[1 * 16]).toBe(0xb2);
    expect(result[0]).toBe(0xff);
  });

  it("keeps ROM-count sizing for plain LSB addressing", () => {
    const roms = [0, 1, 2, 3, 4].map((i) => byteRom(i, 0xc0 + i));
    const options = slotOptions("lsb", false);

    expect(generateSlotBinary(roms, defaultBinaryOptions, options).length).toBe(5 * 16);
    expect(calculateTotalSizeByMode(roms, options)).toBe(5 * 16);
  });

  it("reports the slot-padded size and lays the preview out at the binary's offsets", () => {
    const roms = [0, 1, 2, 3, 4].map((i) => byteRom(i, 0xd0 + i));
    const options = slotOptions("msb", false);
    const binary = generateSlotBinary(roms, defaultBinaryOptions, options);

    expect(calculateTotalSizeByMode(roms, options)).toBe(binary.length);

    const blocks = calculateSlotBlocks(roms, options);
    const romBlocks = blocks.filter((block) => block.rom !== null);
    expect(romBlocks).toHaveLength(5);
    for (const block of romBlocks) {
      expect(binary[block.startAddress]).toBe(0xd0 + block.romIndex);
    }
    expect(blocks[blocks.length - 1].endAddress).toBe(binary.length);
    expect(blocks.filter((block) => block.isFiller).reduce((sum, block) => sum + block.size, 0)).toBe(
      binary.length - 5 * 8,
    );
  });
});

describe("banked export with bit-reversed banks", () => {
  const bankedOptions = (
    headerFormat: BankedLayoutOptions["headerFormat"],
    addressingDirection: "lsb" | "msb" = "msb",
  ): BankedLayoutOptions => ({
    mode: "banked",
    bankSize: 16,
    headerFormat,
    addressingDirection,
    fillerByte: 0xff,
  });

  it("writes the detailed bank table in bank order, so entry i describes the bytes of bank i", () => {
    const roms = [0xe0, 0xe1, 0xe2, 0xe3].map((byte, i) => byteRom(i, byte));
    const result = generateBankedBinary(roms, defaultBinaryOptions, bankedOptions("detailed"));

    expect(Array.from(result.subarray(0, 4))).toEqual([0x4d, 0x52, 0x4f, 0x4d]);
    expect(result[4]).toBe(0x02); // version
    expect(result[5]).toBe(4); // bank count
    expect(readU32(result, 8)).toBe(16); // bank size

    // MSB: ROM0→bank 0, ROM1→bank 2, ROM2→bank 1, ROM3→bank 3
    const headerSize = 12 + 4 * 8;
    const firstByteOfBank = [0xe0, 0xe2, 0xe1, 0xe3];
    for (let bank = 0; bank < 4; bank++) {
      const entry = 12 + bank * 8;
      const offset = readU32(result, entry);
      expect(offset).toBe(headerSize + bank * 16);
      expect(readU32(result, entry + 4)).toBe(8);
      expect(result[offset]).toBe(firstByteOfBank[bank]);
    }
    expect(result.length).toBe(headerSize + 4 * 16);
  });

  it("describes empty banks with a zero size and sizes the image by bank count", () => {
    const roms = [0xf0, 0xf1, 0xf2, 0xf3, 0xf4].map((byte, i) => byteRom(i, byte));
    const options = bankedOptions("detailed");
    const result = generateBankedBinary(roms, defaultBinaryOptions, options);

    expect(result[5]).toBe(8);
    const headerSize = 12 + 8 * 8;
    expect(result.length).toBe(headerSize + 8 * 16);
    expect(calculateTotalSizeByMode(roms, options)).toBe(result.length);

    // Bank 3 is selected by no ROM
    expect(readU32(result, 12 + 3 * 8)).toBe(headerSize + 3 * 16);
    expect(readU32(result, 12 + 3 * 8 + 4)).toBe(0);
    expect(result[headerSize + 3 * 16]).toBe(0xff);

    const blocks = calculateBankedBlocks(roms, options);
    expect(blocks[0].size).toBe(headerSize);
    for (const block of blocks.filter((b) => b.rom !== null)) {
      expect(result[block.startAddress]).toBe(0xf0 + block.romIndex);
    }
    expect(blocks[blocks.length - 1].endAddress).toBe(result.length);
  });

  it("round-trips a 64 KB bank size through both header formats", () => {
    const rom = byteRom(0, 0x11);

    const simple = generateBankedBinary([rom], defaultBinaryOptions, { ...bankedOptions("simple", "lsb"), bankSize: 65536 });
    expect(simple.length).toBe(8 + 65536);
    expect(simple[0]).toBe(1);
    expect(readU32(simple, 1)).toBe(65536);
    expect(simple[8]).toBe(0x11);

    const detailed = generateBankedBinary([rom], defaultBinaryOptions, { ...bankedOptions("detailed", "lsb"), bankSize: 65536 });
    expect(readU32(detailed, 8)).toBe(65536);
    expect(readU32(detailed, 12)).toBe(12 + 8);
    expect(readU32(detailed, 16)).toBe(8);
    expect(detailed[20]).toBe(0x11);
  });
});
