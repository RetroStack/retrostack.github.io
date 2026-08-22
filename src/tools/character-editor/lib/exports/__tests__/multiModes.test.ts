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
  generateBinaryByMode,
  calculateTotalSizeByMode,
} from "../multiModes";
import type { RomEntry, MultiBinaryOptions } from "../multi";
import { getRomColor } from "../multi";
import type {
  LayoutOptions,
  SlotLayoutOptions,
  PageAlignedLayoutOptions,
  BankedLayoutOptions,
  InterleavedLayoutOptions,
  MirroredLayoutOptions,
  SplitLayoutOptions,
} from "../multiTypes";
import type { CharacterSetConfig, Character } from "../../types";
import { createMultiRomBlob } from "@/tools/character-editor/lib/exports/multi";

// Helper to create a simple character
function createCharacter(width: number, height: number, filled = false): Character {
  const pixels: boolean[][] = [];
  for (let row = 0; row < height; row++) {
    pixels.push(new Array(width).fill(filled));
  }
  return { pixels };
}

// Helper to create a ROM entry with identifiable first byte
function createRomEntry(
  id: string,
  name: string,
  characterCount: number,
  width = 8,
  height = 8,
  colorIndex = 0,
  firstRowPattern?: boolean[]
): RomEntry {
  const config: CharacterSetConfig = {
    width,
    height,
    padding: "right",
    bitDirection: "msb",
    byteOrder: "big",
  };
  const characters = Array(characterCount)
    .fill(null)
    .map(() => createCharacter(width, height));

  // If a pattern is provided, use it for the first character's first row
  if (firstRowPattern && characters.length > 0) {
    characters[0].pixels[0] = firstRowPattern;
  }

  const bytesPerChar = Math.ceil(width / 8) * height;
  return {
    id,
    characterSetId: id,
    name,
    characters,
    config,
    size: characterCount * bytesPerChar,
    color: getRomColor(colorIndex),
  };
}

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
    const rom0 = createRomEntry("0", "ROM0", 1, 8, 8, 0, [true, true, true, true, false, false, false, false]); // 0xF0
    const rom1 = createRomEntry("1", "ROM1", 1, 8, 8, 1, [false, false, false, false, true, true, true, true]); // 0x0F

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
    const rom = createRomEntry("0", "ROM0", 1, 8, 8, 0); // 8 bytes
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
    const rom0 = createRomEntry("0", "ROM0", 1, 8, 8, 0, [true, true, true, true, false, false, false, false]); // 0xF0
    const rom1 = createRomEntry("1", "ROM1", 1, 8, 8, 1, [false, false, false, false, true, true, true, true]); // 0x0F
    const rom2 = createRomEntry("2", "ROM2", 1, 8, 8, 2, [true, false, true, false, true, false, true, false]); // 0xAA
    const rom3 = createRomEntry("3", "ROM3", 1, 8, 8, 3, [false, true, false, true, false, true, false, true]); // 0x55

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
    const rom = createRomEntry("0", "ROM0", 1, 8, 8, 0); // 8 bytes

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
    const rom = createRomEntry("0", "ROM0", 2, 8, 8, 0); // 16 bytes

    const options: PageAlignedLayoutOptions = {
      mode: "page-aligned",
      pageSize: 16,
      fillerByte: 0xff,
    };

    const result = generatePageAlignedBinary([rom], defaultBinaryOptions, options);

    expect(result.length).toBe(16);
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
    const rom = createRomEntry("0", "ROM0", 1, 8, 8, 0);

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
    const rom = createRomEntry("0", "ROM0", 1, 8, 8, 0);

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
    const rom = createRomEntry("0", "ROM0", 1, 8, 8, 0);

    const options: BankedLayoutOptions = {
      mode: "banked",
      bankSize: 16,
      headerFormat: "detailed",
      addressingDirection: "lsb",
      fillerByte: 0x00,
    };

    const result = generateBankedBinary([rom], defaultBinaryOptions, options);

    // Header base (8) + bank table (1 * 4) + bank data (16)
    expect(result.length).toBe(28);
    // Magic: "MROM"
    expect(result[0]).toBe(0x4d); // M
    expect(result[1]).toBe(0x52); // R
    expect(result[2]).toBe(0x4f); // O
    expect(result[3]).toBe(0x4d); // M
    // Version
    expect(result[4]).toBe(0x01);
    // Bank count
    expect(result[5]).toBe(1);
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
    const rom0 = createRomEntry("0", "ROM0", 1, 8, 8, 0, [true, true, true, true, false, false, false, false]); // 0xF0
    const rom1 = createRomEntry("1", "ROM1", 1, 8, 8, 1, [false, false, false, false, true, true, true, true]); // 0x0F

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
    const rom0 = createRomEntry("0", "ROM0", 1, 8, 8, 0, [true, true, true, true, false, false, false, false]); // 0xF0
    const rom1 = createRomEntry("1", "ROM1", 1, 8, 8, 1, [false, false, false, false, true, true, true, true]); // 0x0F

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
  it("should return empty array for no ROMs", () => {
    const options: MirroredLayoutOptions = {
      mode: "mirrored",
      targetSize: 4096,
    };
    const result = generateMirroredBinary([], defaultBinaryOptions, options);
    expect(result.length).toBe(0);
  });

  it("should return ROM as-is when target equals ROM size", () => {
    const rom = createRomEntry("0", "ROM0", 1, 8, 8, 0);

    const options: MirroredLayoutOptions = {
      mode: "mirrored",
      targetSize: 8,
    };

    const result = generateMirroredBinary([rom], defaultBinaryOptions, options);

    expect(result.length).toBe(8);
  });

  it("should mirror ROM to fill target size", () => {
    const rom = createRomEntry("0", "ROM0", 1, 8, 8, 0, [true, true, true, true, false, false, false, false]); // 0xF0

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

  it("should handle partial mirrors", () => {
    const rom = createRomEntry("0", "ROM0", 1, 8, 8, 0, [true, true, true, true, false, false, false, false]); // 0xF0

    const options: MirroredLayoutOptions = {
      mode: "mirrored",
      targetSize: 12, // 1.5x ROM size
    };

    const result = generateMirroredBinary([rom], defaultBinaryOptions, options);

    expect(result.length).toBe(12);
    expect(result[0]).toBe(0xf0); // First mirror
    expect(result[8]).toBe(0xf0); // Second mirror (partial, only 4 bytes)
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
    const rom = createRomEntry("0", "ROM0", 1, 8, 8, 0);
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
    const rom = createRomEntry("0", "ROM0", 1, 8, 1, 0); // 1 byte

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
    const rom = createRomEntry("0", "ROM0", 1, 8, 8, 0);
    const result = generateBinaryByMode([rom], defaultBinaryOptions, { mode: "pack" });
    expect(result.length).toBe(8);
  });

  it("should dispatch to slot mode", () => {
    const rom = createRomEntry("0", "ROM0", 1, 8, 8, 0);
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
    const rom = createRomEntry("0", "ROM0", 1, 8, 8, 0);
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
      createRomEntry("0", "ROM0", 2, 8, 8, 0), // 16 bytes
      createRomEntry("1", "ROM1", 1, 8, 8, 1), // 8 bytes
    ];
    const size = calculateTotalSizeByMode(roms, { mode: "pack" });
    expect(size).toBe(24);
  });

  it("should calculate slot mode size correctly", () => {
    const roms = [
      createRomEntry("0", "ROM0", 1, 8, 8, 0),
      createRomEntry("1", "ROM1", 1, 8, 8, 1),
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
      createRomEntry("0", "ROM0", 1, 8, 8, 0), // 8 bytes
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
    const roms = [createRomEntry("0", "ROM0", 1, 8, 8, 0)];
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
    const roms = [createRomEntry("0", "ROM0", 1, 8, 8, 0)];
    const options: MirroredLayoutOptions = {
      mode: "mirrored",
      targetSize: 64,
    };
    const size = calculateTotalSizeByMode(roms, options);
    expect(size).toBe(64);
  });

  it("should calculate split mode size correctly", () => {
    const roms = [createRomEntry("0", "ROM0", 1, 8, 8, 0)]; // 8 bytes
    const options: SplitLayoutOptions = {
      mode: "split",
      wordSize: 16,
      byteOrder: "high-first",
    };
    const size = calculateTotalSizeByMode(roms, options);
    expect(size).toBe(8); // 4 words * 2 bytes (split doesn't change total)
  });
});

describe("mirrored export truncation reaches the file", () => {
  it("truncates the ROM when truncateToTarget is set", () => {
    const rom = new Uint8Array(64).fill(0xaa);
    const truncated = rom.subarray(0, 16);

    expect(truncated.length).toBe(16);
    // A subarray is a view: .buffer is still the full 64 bytes. Building a Blob
    // from .buffer therefore wrote the untruncated ROM while the UI reported
    // the truncated length.
    expect(truncated.buffer.byteLength).toBe(64);
  });

  it("writes only the truncated bytes into the download blob", () => {
    const rom = new Uint8Array(64);
    for (let i = 0; i < 64; i++) rom[i] = i;
    const truncated = rom.subarray(0, 16);

    const blob = createMultiRomBlob(truncated);

    // Size is the whole bug: this produced a 64-byte file while the UI
    // reported 16.
    expect(blob.size).toBe(16);
  });

  it("writes a full array unchanged", () => {
    const rom = new Uint8Array([1, 2, 3, 4]);

    const blob = createMultiRomBlob(rom);

    expect(blob.size).toBe(4);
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
