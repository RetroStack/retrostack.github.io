/**
 * Tests for Multi-ROM Export Utilities
 */

import {
  getRomColor,
  ROM_COLORS,
  RomEntry,
  MultiBinaryOptions,
  MultiArrangementOptions,
  getDefaultBinaryOptions,
  getDefaultArrangementOptions,
  getDefaultPreviewOptions,
  calculateRomSize,
  getEffectiveSlotSize,
  calculateTotalSize,
  validateArrangementOptions,
  calculateRomBlocks,
  calculateSlotAssignments,
  formatAddress,
  formatByteSize,
  generateMultiRomBinary,
  generateMultiRomFilename,
  nextPowerOf2,
  getRomSelectionBitCount,
  getRomSelectionBitStart,
  formatRomSelectionBits,
  generateSlotSizeOptions,
  needsFillerBytes,
  formatRomSelectionBitsRange,
  reverseBits,
  getBitReversalOrder,
} from "../multi";
import type { CharacterSetConfig, Character } from "../../types";

// Helper to create a simple character
function createCharacter(width: number, height: number, filled = false): Character {
  const pixels: boolean[][] = [];
  for (let row = 0; row < height; row++) {
    pixels.push(new Array(width).fill(filled));
  }
  return { pixels };
}

// Helper to create a ROM entry
function createRomEntry(
  id: string,
  name: string,
  characterCount: number,
  width = 8,
  height = 8,
  colorIndex = 0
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

describe("ROM Colors", () => {
  it("should return colors from the palette", () => {
    expect(getRomColor(0)).toBe(ROM_COLORS[0]);
    expect(getRomColor(1)).toBe(ROM_COLORS[1]);
    expect(getRomColor(9)).toBe(ROM_COLORS[9]);
  });

  it("should cycle through colors for indices beyond 10", () => {
    expect(getRomColor(10)).toBe(ROM_COLORS[0]);
    expect(getRomColor(11)).toBe(ROM_COLORS[1]);
    expect(getRomColor(20)).toBe(ROM_COLORS[0]);
  });
});

describe("Default Options", () => {
  it("should return default binary options", () => {
    const options = getDefaultBinaryOptions();
    expect(options.padding).toBe("right");
    expect(options.bitDirection).toBe("msb");
    expect(options.byteOrder).toBe("big");
  });

  it("should return default arrangement options", () => {
    const options = getDefaultArrangementOptions();
    expect(options.useFixedSize).toBe(false);
    expect(options.fixedSlotSize).toBe(2048);
    expect(options.fillerByte).toBe(0x00);
    expect(options.addressingDirection).toBe("lsb");
  });

  it("should return default preview options", () => {
    const options = getDefaultPreviewOptions();
    expect(options.addressFormat).toBe("dec");
  });
});

describe("calculateRomSize", () => {
  it("should calculate size for 8x8 characters", () => {
    const config: CharacterSetConfig = {
      width: 8,
      height: 8,
      padding: "right",
      bitDirection: "msb",
    };
    const characters = Array(256)
      .fill(null)
      .map(() => createCharacter(8, 8));
    expect(calculateRomSize(characters, config)).toBe(2048); // 256 chars * 8 bytes
  });

  it("should calculate size for 8x16 characters", () => {
    const config: CharacterSetConfig = {
      width: 8,
      height: 16,
      padding: "right",
      bitDirection: "msb",
    };
    const characters = Array(256)
      .fill(null)
      .map(() => createCharacter(8, 16));
    expect(calculateRomSize(characters, config)).toBe(4096); // 256 chars * 16 bytes
  });

  it("should calculate size for wide characters (>8 bits)", () => {
    const config: CharacterSetConfig = {
      width: 16,
      height: 8,
      padding: "right",
      bitDirection: "msb",
    };
    const characters = Array(128)
      .fill(null)
      .map(() => createCharacter(16, 8));
    expect(calculateRomSize(characters, config)).toBe(2048); // 128 chars * 16 bytes
  });
});

describe("getEffectiveSlotSize", () => {
  it("should return fixed size when useFixedSize is true", () => {
    const roms: RomEntry[] = [
      createRomEntry("1", "ROM1", 256), // 2048 bytes
      createRomEntry("2", "ROM2", 128), // 1024 bytes
    ];
    const options: MultiArrangementOptions = {
      useFixedSize: true,
      fixedSlotSize: 4096,
      fillerByte: 0x00,
      addressingDirection: "lsb",
      invertAddressBits: false,
    };
    expect(getEffectiveSlotSize(roms, options)).toBe(4096);
  });

  it("should return max ROM size when useFixedSize is false", () => {
    const roms: RomEntry[] = [
      createRomEntry("1", "ROM1", 256), // 2048 bytes
      createRomEntry("2", "ROM2", 128), // 1024 bytes
    ];
    const options: MultiArrangementOptions = {
      useFixedSize: false,
      fixedSlotSize: 4096,
      fillerByte: 0x00,
      addressingDirection: "lsb",
      invertAddressBits: false,
    };
    expect(getEffectiveSlotSize(roms, options)).toBe(2048);
  });

  it("should return 0 for empty ROM list", () => {
    const options: MultiArrangementOptions = {
      useFixedSize: false,
      fixedSlotSize: 4096,
      fillerByte: 0x00,
      addressingDirection: "lsb",
      invertAddressBits: false,
    };
    expect(getEffectiveSlotSize([], options)).toBe(0);
  });
});

describe("calculateTotalSize", () => {
  it("should calculate total size for multiple ROMs", () => {
    const roms: RomEntry[] = [
      createRomEntry("1", "ROM1", 256), // 2048 bytes
      createRomEntry("2", "ROM2", 256), // 2048 bytes
    ];
    const options: MultiArrangementOptions = {
      useFixedSize: false,
      fixedSlotSize: 4096,
      fillerByte: 0x00,
      addressingDirection: "lsb",
      invertAddressBits: false,
    };
    expect(calculateTotalSize(roms, options)).toBe(4096); // 2 * 2048
  });

  it("should include padding with fixed size", () => {
    const roms: RomEntry[] = [
      createRomEntry("1", "ROM1", 128), // 1024 bytes
      createRomEntry("2", "ROM2", 128), // 1024 bytes
    ];
    const options: MultiArrangementOptions = {
      useFixedSize: true,
      fixedSlotSize: 2048,
      fillerByte: 0x00,
      addressingDirection: "lsb",
      invertAddressBits: false,
    };
    expect(calculateTotalSize(roms, options)).toBe(4096); // 2 * 2048 (with padding)
  });
});

describe("validateArrangementOptions", () => {
  it("should return null when not using fixed size", () => {
    const roms: RomEntry[] = [createRomEntry("1", "ROM1", 256)];
    const options: MultiArrangementOptions = {
      useFixedSize: false,
      fixedSlotSize: 1024,
      fillerByte: 0x00,
      addressingDirection: "lsb",
      invertAddressBits: false,
    };
    expect(validateArrangementOptions(roms, options)).toBeNull();
  });

  it("should return null when all ROMs fit in fixed size", () => {
    const roms: RomEntry[] = [
      createRomEntry("1", "ROM1", 128), // 1024 bytes
      createRomEntry("2", "ROM2", 128), // 1024 bytes
    ];
    const options: MultiArrangementOptions = {
      useFixedSize: true,
      fixedSlotSize: 2048,
      fillerByte: 0x00,
      addressingDirection: "lsb",
      invertAddressBits: false,
    };
    expect(validateArrangementOptions(roms, options)).toBeNull();
  });

  it("should return error when ROM exceeds fixed size", () => {
    const roms: RomEntry[] = [
      createRomEntry("1", "ROM1", 256), // 2048 bytes
    ];
    const options: MultiArrangementOptions = {
      useFixedSize: true,
      fixedSlotSize: 1024,
      fillerByte: 0x00,
      addressingDirection: "lsb",
      invertAddressBits: false,
    };
    const error = validateArrangementOptions(roms, options);
    expect(error).not.toBeNull();
    expect(error).toContain("ROM1");
    expect(error).toContain("exceeds");
  });
});

describe("calculateRomBlocks", () => {
  it("should return empty array for no ROMs", () => {
    const options: MultiArrangementOptions = {
      useFixedSize: false,
      fixedSlotSize: 2048,
      fillerByte: 0x00,
      addressingDirection: "lsb",
      invertAddressBits: false,
    };
    expect(calculateRomBlocks([], options)).toEqual([]);
  });

  it("should calculate blocks for single ROM without fixed size", () => {
    const roms: RomEntry[] = [createRomEntry("1", "ROM1", 256)]; // 2048 bytes
    const options: MultiArrangementOptions = {
      useFixedSize: false,
      fixedSlotSize: 4096,
      fillerByte: 0x00,
      addressingDirection: "lsb",
      invertAddressBits: false,
    };
    const blocks = calculateRomBlocks(roms, options);
    expect(blocks.length).toBe(1);
    expect(blocks[0].isFiller).toBe(false);
    expect(blocks[0].startAddress).toBe(0);
    expect(blocks[0].endAddress).toBe(2048);
    expect(blocks[0].label).toBe("ROM1");
  });

  it("should include filler blocks with fixed size", () => {
    const roms: RomEntry[] = [createRomEntry("1", "ROM1", 128)]; // 1024 bytes
    const options: MultiArrangementOptions = {
      useFixedSize: true,
      fixedSlotSize: 2048,
      fillerByte: 0x00,
      addressingDirection: "lsb",
      invertAddressBits: false,
    };
    const blocks = calculateRomBlocks(roms, options);
    expect(blocks.length).toBe(2);
    expect(blocks[0].isFiller).toBe(false);
    expect(blocks[0].endAddress).toBe(1024);
    expect(blocks[1].isFiller).toBe(true);
    expect(blocks[1].startAddress).toBe(1024);
    expect(blocks[1].endAddress).toBe(2048);
  });

  it("should use bit-reversal order for MSB addressing with 4 ROMs in slot mode", () => {
    // For 4 ROMs (2 bits): 00→00, 01→10, 10→01, 11→11
    // So order becomes: ROM0, ROM2, ROM1, ROM3
    const roms: RomEntry[] = [
      createRomEntry("0", "ROM0", 256, 8, 8, 0),
      createRomEntry("1", "ROM1", 256, 8, 8, 1),
      createRomEntry("2", "ROM2", 256, 8, 8, 2),
      createRomEntry("3", "ROM3", 256, 8, 8, 3),
    ];
    const options: MultiArrangementOptions = {
      useFixedSize: true, // Slot mode required for MSB addressing
      fixedSlotSize: 256,
      fillerByte: 0x00,
      addressingDirection: "msb",
      invertAddressBits: false,
    };
    const blocks = calculateRomBlocks(roms, options);
    expect(blocks.length).toBe(4);
    // Bit-reversal order: 0(00→00), 2(10→01), 1(01→10), 3(11→11)
    expect(blocks[0].label).toBe("ROM0"); // 00 → 00
    expect(blocks[1].label).toBe("ROM2"); // 10 → 01 (slot 1)
    expect(blocks[2].label).toBe("ROM1"); // 01 → 10 (slot 2)
    expect(blocks[3].label).toBe("ROM3"); // 11 → 11
  });

  it("should keep same order for MSB with 2 ROMs (1 bit) in slot mode", () => {
    // For 2 ROMs (1 bit): 0→0, 1→1 - no change
    const roms: RomEntry[] = [
      createRomEntry("0", "ROM0", 256, 8, 8, 0),
      createRomEntry("1", "ROM1", 256, 8, 8, 1),
    ];
    const options: MultiArrangementOptions = {
      useFixedSize: true, // Slot mode required for MSB addressing
      fixedSlotSize: 256,
      fillerByte: 0x00,
      addressingDirection: "msb",
      invertAddressBits: false,
    };
    const blocks = calculateRomBlocks(roms, options);
    expect(blocks.length).toBe(2);
    expect(blocks[0].label).toBe("ROM0");
    expect(blocks[1].label).toBe("ROM1");
  });

  it("should use sequential order in pack mode (useFixedSize=false)", () => {
    // Pack mode ignores addressingDirection and just concatenates sequentially
    // createRomEntry(id, name, charCount, width=8, height=8) => size = charCount * (width/8 * height)
    // 32 chars * 8 bytes = 256 bytes
    // 64 chars * 8 bytes = 512 bytes
    // 16 chars * 8 bytes = 128 bytes
    const roms: RomEntry[] = [
      createRomEntry("0", "ROM0", 32, 8, 8, 0),  // 256 bytes
      createRomEntry("1", "ROM1", 64, 8, 8, 1),  // 512 bytes
      createRomEntry("2", "ROM2", 16, 8, 8, 2),  // 128 bytes
    ];
    const options: MultiArrangementOptions = {
      useFixedSize: false, // Pack mode
      fixedSlotSize: 2048,
      fillerByte: 0x00,
      addressingDirection: "msb", // Should be ignored in pack mode
      invertAddressBits: false,
    };
    const blocks = calculateRomBlocks(roms, options);
    expect(blocks.length).toBe(3);
    // Sequential order with actual ROM sizes
    expect(blocks[0].label).toBe("ROM0");
    expect(blocks[0].startAddress).toBe(0);
    expect(blocks[0].size).toBe(256);
    expect(blocks[1].label).toBe("ROM1");
    expect(blocks[1].startAddress).toBe(256);
    expect(blocks[1].size).toBe(512);
    expect(blocks[2].label).toBe("ROM2");
    expect(blocks[2].startAddress).toBe(768);
    expect(blocks[2].size).toBe(128);
  });
});

describe("formatAddress", () => {
  it("should format decimal addresses", () => {
    expect(formatAddress(0, "dec")).toBe("0");
    expect(formatAddress(1024, "dec")).toBe("1024");
    expect(formatAddress(65535, "dec")).toBe("65535");
  });

  it("should format binary addresses", () => {
    expect(formatAddress(0, "bin")).toBe("%0000000000000000");
    expect(formatAddress(1, "bin")).toBe("%0000000000000001");
    expect(formatAddress(255, "bin")).toBe("%0000000011111111");
  });
});

describe("formatByteSize", () => {
  it("should format bytes", () => {
    expect(formatByteSize(0)).toBe("0 B");
    expect(formatByteSize(512)).toBe("512 B");
    expect(formatByteSize(1023)).toBe("1023 B");
  });

  it("should format kilobytes", () => {
    expect(formatByteSize(1024)).toBe("1 KB");
    expect(formatByteSize(2048)).toBe("2 KB");
    expect(formatByteSize(1536)).toBe("1.5 KB");
  });

  it("should format megabytes", () => {
    expect(formatByteSize(1048576)).toBe("1 MB");
    expect(formatByteSize(2097152)).toBe("2 MB");
  });
});

describe("generateMultiRomBinary", () => {
  const defaultBinaryOptions: MultiBinaryOptions = {
    padding: "right",
    bitDirection: "msb",
    byteOrder: "big",
  };

  it("should return empty array for no ROMs", () => {
    const options: MultiArrangementOptions = {
      useFixedSize: false,
      fixedSlotSize: 2048,
      fillerByte: 0x00,
      addressingDirection: "lsb",
      invertAddressBits: false,
    };
    const result = generateMultiRomBinary([], defaultBinaryOptions, options);
    expect(result.length).toBe(0);
  });

  it("should generate binary for single ROM", () => {
    const roms: RomEntry[] = [createRomEntry("1", "ROM1", 4)]; // 32 bytes (4 chars * 8 bytes)
    const options: MultiArrangementOptions = {
      useFixedSize: false,
      fixedSlotSize: 2048,
      fillerByte: 0x00,
      addressingDirection: "lsb",
      invertAddressBits: false,
    };
    const result = generateMultiRomBinary(roms, defaultBinaryOptions, options);
    expect(result.length).toBe(32);
  });

  it("should fill with filler byte when using fixed size", () => {
    const roms: RomEntry[] = [createRomEntry("1", "ROM1", 4)]; // 32 bytes
    const options: MultiArrangementOptions = {
      useFixedSize: true,
      fixedSlotSize: 64,
      fillerByte: 0xff,
      addressingDirection: "lsb",
      invertAddressBits: false,
    };
    const result = generateMultiRomBinary(roms, defaultBinaryOptions, options);
    expect(result.length).toBe(64);
    // First 32 bytes are ROM data (all zeros), last 32 should be 0xFF
    expect(result[32]).toBe(0xff);
    expect(result[63]).toBe(0xff);
  });

  it("should use bit-reversal for MSB with 4 ROMs", () => {
    // Create 4 ROMs with identifiable content
    const rom0 = createRomEntry("0", "ROM0", 1, 8, 8, 0);
    rom0.characters[0].pixels[0] = [true, true, true, true, false, false, false, false]; // 0xF0

    const rom1 = createRomEntry("1", "ROM1", 1, 8, 8, 1);
    rom1.characters[0].pixels[0] = [false, false, false, false, true, true, true, true]; // 0x0F

    const rom2 = createRomEntry("2", "ROM2", 1, 8, 8, 2);
    rom2.characters[0].pixels[0] = [true, false, true, false, true, false, true, false]; // 0xAA

    const rom3 = createRomEntry("3", "ROM3", 1, 8, 8, 3);
    rom3.characters[0].pixels[0] = [false, true, false, true, false, true, false, true]; // 0x55

    const roms = [rom0, rom1, rom2, rom3];

    const optionsLsb: MultiArrangementOptions = {
      useFixedSize: true,
      fixedSlotSize: 8,
      fillerByte: 0x00,
      addressingDirection: "lsb",
      invertAddressBits: false,
    };

    const optionsMsb: MultiArrangementOptions = {
      useFixedSize: true,
      fixedSlotSize: 8,
      fillerByte: 0x00,
      addressingDirection: "msb",
      invertAddressBits: false,
    };

    const resultLsb = generateMultiRomBinary(roms, defaultBinaryOptions, optionsLsb);
    const resultMsb = generateMultiRomBinary(roms, defaultBinaryOptions, optionsMsb);

    // LSB: ROM0 at slot 0, ROM1 at slot 1, ROM2 at slot 2, ROM3 at slot 3
    expect(resultLsb[0]).toBe(0xF0);  // ROM0 at offset 0
    expect(resultLsb[8]).toBe(0x0F);  // ROM1 at offset 8
    expect(resultLsb[16]).toBe(0xAA); // ROM2 at offset 16
    expect(resultLsb[24]).toBe(0x55); // ROM3 at offset 24

    // MSB with bit-reversal: 00→00, 01→10, 10→01, 11→11
    // ROM0 at slot 0 (00→00), ROM1 at slot 2 (01→10), ROM2 at slot 1 (10→01), ROM3 at slot 3 (11→11)
    expect(resultMsb[0]).toBe(0xF0);  // ROM0 at slot 0
    expect(resultMsb[8]).toBe(0xAA);  // ROM2 at slot 1 (bit-reversed from 10→01)
    expect(resultMsb[16]).toBe(0x0F); // ROM1 at slot 2 (bit-reversed from 01→10)
    expect(resultMsb[24]).toBe(0x55); // ROM3 at slot 3
  });
});

describe("generateMultiRomFilename", () => {
  it("should return default for empty ROM list", () => {
    expect(generateMultiRomFilename([])).toBe("multi-rom.bin");
  });

  it("should use ROM name for single ROM", () => {
    const roms: RomEntry[] = [createRomEntry("1", "Test ROM", 1)];
    expect(generateMultiRomFilename(roms)).toBe("test-rom.bin");
  });

  it("should include count for multiple ROMs", () => {
    const roms: RomEntry[] = [
      createRomEntry("1", "First ROM", 1),
      createRomEntry("2", "Second ROM", 1),
      createRomEntry("3", "Third ROM", 1),
    ];
    expect(generateMultiRomFilename(roms)).toBe("first-rom-multi-3.bin");
  });

  it("should handle special characters in name", () => {
    const roms: RomEntry[] = [createRomEntry("1", "Test@ROM#123", 1)];
    expect(generateMultiRomFilename(roms)).toBe("test-rom-123.bin");
  });
});

describe("nextPowerOf2", () => {
  it("should return 1 for 0 or negative numbers", () => {
    expect(nextPowerOf2(0)).toBe(1);
    expect(nextPowerOf2(-1)).toBe(1);
    expect(nextPowerOf2(-100)).toBe(1);
  });

  it("should return same value for powers of 2", () => {
    expect(nextPowerOf2(1)).toBe(1);
    expect(nextPowerOf2(2)).toBe(2);
    expect(nextPowerOf2(4)).toBe(4);
    expect(nextPowerOf2(1024)).toBe(1024);
    expect(nextPowerOf2(2048)).toBe(2048);
  });

  it("should return next power of 2 for non-powers", () => {
    expect(nextPowerOf2(3)).toBe(4);
    expect(nextPowerOf2(5)).toBe(8);
    expect(nextPowerOf2(1000)).toBe(1024);
    expect(nextPowerOf2(2049)).toBe(4096);
  });
});

describe("getRomSelectionBitCount", () => {
  it("should return 0 for 0 or 1 ROM", () => {
    expect(getRomSelectionBitCount(0)).toBe(0);
    expect(getRomSelectionBitCount(1)).toBe(0);
  });

  it("should return correct bit count for multiple ROMs", () => {
    expect(getRomSelectionBitCount(2)).toBe(1); // 1 bit for 2 ROMs
    expect(getRomSelectionBitCount(3)).toBe(2); // 2 bits for 3-4 ROMs
    expect(getRomSelectionBitCount(4)).toBe(2);
    expect(getRomSelectionBitCount(5)).toBe(3); // 3 bits for 5-8 ROMs
    expect(getRomSelectionBitCount(8)).toBe(3);
    expect(getRomSelectionBitCount(16)).toBe(4);
  });
});

describe("reverseBits", () => {
  it("should reverse bits correctly for 1 bit", () => {
    expect(reverseBits(0, 1)).toBe(0); // 0 → 0
    expect(reverseBits(1, 1)).toBe(1); // 1 → 1
  });

  it("should reverse bits correctly for 2 bits", () => {
    expect(reverseBits(0, 2)).toBe(0); // 00 → 00
    expect(reverseBits(1, 2)).toBe(2); // 01 → 10
    expect(reverseBits(2, 2)).toBe(1); // 10 → 01
    expect(reverseBits(3, 2)).toBe(3); // 11 → 11
  });

  it("should reverse bits correctly for 3 bits", () => {
    expect(reverseBits(0, 3)).toBe(0); // 000 → 000
    expect(reverseBits(1, 3)).toBe(4); // 001 → 100
    expect(reverseBits(2, 3)).toBe(2); // 010 → 010
    expect(reverseBits(3, 3)).toBe(6); // 011 → 110
    expect(reverseBits(4, 3)).toBe(1); // 100 → 001
    expect(reverseBits(5, 3)).toBe(5); // 101 → 101
    expect(reverseBits(6, 3)).toBe(3); // 110 → 011
    expect(reverseBits(7, 3)).toBe(7); // 111 → 111
  });
});

describe("getBitReversalOrder", () => {
  it("should return [0] for 1 ROM", () => {
    expect(getBitReversalOrder(1)).toEqual([0]);
  });

  it("should return correct order for 2 ROMs", () => {
    // 1 bit: 0→0, 1→1
    expect(getBitReversalOrder(2)).toEqual([0, 1]);
  });

  it("should return correct order for 4 ROMs", () => {
    // 2 bits: 00→00, 01→10, 10→01, 11→11
    expect(getBitReversalOrder(4)).toEqual([0, 2, 1, 3]);
  });

  it("should return correct order for 8 ROMs", () => {
    // 3 bits: 000→000, 001→100, 010→010, 011→110, 100→001, 101→101, 110→011, 111→111
    expect(getBitReversalOrder(8)).toEqual([0, 4, 2, 6, 1, 5, 3, 7]);
  });
});

describe("getRomSelectionBitStart", () => {
  it("should return correct start bit for slot size", () => {
    expect(getRomSelectionBitStart(256)).toBe(8); // 256 = 2^8
    expect(getRomSelectionBitStart(512)).toBe(9);
    expect(getRomSelectionBitStart(1024)).toBe(10);
    expect(getRomSelectionBitStart(2048)).toBe(11);
    expect(getRomSelectionBitStart(4096)).toBe(12);
  });
});

describe("formatRomSelectionBits", () => {
  it("should format as decimal", () => {
    expect(formatRomSelectionBits(0, 4, "dec")).toBe("0");
    expect(formatRomSelectionBits(1, 4, "dec")).toBe("1");
    expect(formatRomSelectionBits(2, 4, "dec")).toBe("2");
    expect(formatRomSelectionBits(3, 4, "dec")).toBe("3");
  });

  it("should format as binary with correct padding", () => {
    expect(formatRomSelectionBits(0, 4, "bin")).toBe("00"); // 2 bits for 4 ROMs
    expect(formatRomSelectionBits(1, 4, "bin")).toBe("01");
    expect(formatRomSelectionBits(2, 4, "bin")).toBe("10");
    expect(formatRomSelectionBits(3, 4, "bin")).toBe("11");
  });

  it("should adjust bit count based on total ROMs", () => {
    expect(formatRomSelectionBits(0, 2, "bin")).toBe("0"); // 1 bit for 2 ROMs
    expect(formatRomSelectionBits(1, 2, "bin")).toBe("1");
    expect(formatRomSelectionBits(0, 8, "bin")).toBe("000"); // 3 bits for 8 ROMs
    expect(formatRomSelectionBits(7, 8, "bin")).toBe("111");
  });
});

describe("generateSlotSizeOptions", () => {
  it("should return default presets for empty ROM list", () => {
    const options = generateSlotSizeOptions([]);
    expect(options.length).toBeGreaterThan(0);
    expect(options[0].value).toBe(256);
  });

  it("should start at minimum size that fits largest ROM", () => {
    const roms = [
      createRomEntry("1", "ROM1", 256, 8, 8), // 2048 bytes
    ];
    const options = generateSlotSizeOptions(roms);
    expect(options[0].value).toBe(2048);
  });

  it("should round up to next power of 2", () => {
    const roms = [
      createRomEntry("1", "ROM1", 300, 8, 8), // 2400 bytes (not power of 2)
    ];
    const options = generateSlotSizeOptions(roms);
    expect(options[0].value).toBe(4096); // Next power of 2 after 2400
  });

  it("should generate doubling options", () => {
    const roms = [createRomEntry("1", "ROM1", 256, 8, 8)]; // 2048 bytes
    const options = generateSlotSizeOptions(roms);
    expect(options.length).toBeGreaterThan(1);
    expect(options[1].value).toBe(options[0].value * 2);
    if (options.length > 2) {
      expect(options[2].value).toBe(options[0].value * 4);
    }
  });

  it("should not exceed 64KB", () => {
    const roms = [createRomEntry("1", "ROM1", 256, 8, 8)];
    const options = generateSlotSizeOptions(roms);
    const maxOption = options[options.length - 1];
    expect(maxOption.value).toBeLessThanOrEqual(65536);
  });
});

describe("needsFillerBytes", () => {
  it("should return false when useFixedSize is false", () => {
    const roms = [createRomEntry("1", "ROM1", 256, 8, 8)];
    const options: MultiArrangementOptions = {
      useFixedSize: false,
      fixedSlotSize: 4096,
      fillerByte: 0,
      addressingDirection: "lsb",
      invertAddressBits: false,
    };
    expect(needsFillerBytes(roms, options)).toBe(false);
  });

  it("should return false when all ROMs fill the slot", () => {
    const roms = [createRomEntry("1", "ROM1", 256, 8, 8)]; // 2048 bytes
    const options: MultiArrangementOptions = {
      useFixedSize: true,
      fixedSlotSize: 2048,
      fillerByte: 0,
      addressingDirection: "lsb",
      invertAddressBits: false,
    };
    expect(needsFillerBytes(roms, options)).toBe(false);
  });

  it("should return true when any ROM is smaller than slot", () => {
    const roms = [createRomEntry("1", "ROM1", 256, 8, 8)]; // 2048 bytes
    const options: MultiArrangementOptions = {
      useFixedSize: true,
      fixedSlotSize: 4096, // Larger than ROM
      fillerByte: 0,
      addressingDirection: "lsb",
      invertAddressBits: false,
    };
    expect(needsFillerBytes(roms, options)).toBe(true);
  });
});

describe("formatRomSelectionBitsRange", () => {
  it("should return empty string for 0 or 1 ROM", () => {
    expect(formatRomSelectionBitsRange(2048, 0)).toBe("");
    expect(formatRomSelectionBitsRange(2048, 1)).toBe("");
  });

  it("should return single bit for 2 ROMs", () => {
    expect(formatRomSelectionBitsRange(2048, 2)).toBe("A11"); // 2048 = 2^11
  });

  it("should return bit range for multiple ROMs", () => {
    expect(formatRomSelectionBitsRange(2048, 4)).toBe("A11-A12"); // 2 bits for 4 ROMs
    expect(formatRomSelectionBitsRange(2048, 8)).toBe("A11-A13"); // 3 bits for 8 ROMs
  });

  it("should adjust based on slot size", () => {
    expect(formatRomSelectionBitsRange(4096, 4)).toBe("A12-A13"); // 4096 = 2^12
    expect(formatRomSelectionBitsRange(1024, 4)).toBe("A10-A11"); // 1024 = 2^10
  });
});

describe("calculateRomBlocks with selectionIndex", () => {
  it("should include selectionIndex in blocks", () => {
    const roms = [
      createRomEntry("1", "ROM1", 256, 8, 8),
      createRomEntry("2", "ROM2", 256, 8, 8),
    ];
    const options: MultiArrangementOptions = {
      useFixedSize: false,
      fixedSlotSize: 2048,
      fillerByte: 0,
      addressingDirection: "lsb",
      invertAddressBits: false,
    };
    const blocks = calculateRomBlocks(roms, options);
    expect(blocks[0].selectionIndex).toBe(0);
    expect(blocks[1].selectionIndex).toBe(1);
  });

  it("should include selectionIndex in filler blocks", () => {
    const roms = [
      createRomEntry("1", "ROM1", 128, 8, 8), // 1024 bytes
    ];
    const options: MultiArrangementOptions = {
      useFixedSize: true,
      fixedSlotSize: 2048,
      fillerByte: 0,
      addressingDirection: "lsb",
      invertAddressBits: false,
    };
    const blocks = calculateRomBlocks(roms, options);
    // First block is ROM, second is filler
    expect(blocks[0].selectionIndex).toBe(0);
    expect(blocks[1].selectionIndex).toBe(0); // Filler has same index as its ROM
  });
});

describe("calculateSlotAssignments", () => {
  it("should return empty array for 0 ROMs", () => {
    const options: MultiArrangementOptions = {
      useFixedSize: true,
      fixedSlotSize: 2048,
      fillerByte: 0,
      addressingDirection: "lsb",
      invertAddressBits: false,
    };
    expect(calculateSlotAssignments(0, options)).toEqual([]);
  });

  it("should assign sequential slots for LSB without inversion", () => {
    const options: MultiArrangementOptions = {
      useFixedSize: true,
      fixedSlotSize: 2048,
      fillerByte: 0,
      addressingDirection: "lsb",
      invertAddressBits: false,
    };
    expect(calculateSlotAssignments(4, options)).toEqual([0, 1, 2, 3]);
  });

  it("should assign bit-reversed slots for MSB without inversion", () => {
    const options: MultiArrangementOptions = {
      useFixedSize: true,
      fixedSlotSize: 2048,
      fillerByte: 0,
      addressingDirection: "msb",
      invertAddressBits: false,
    };
    // 2-bit reversal: 00→00, 01→10, 10→01, 11→11
    expect(calculateSlotAssignments(4, options)).toEqual([0, 2, 1, 3]);
  });

  it("should assign inverted slots for LSB with inversion", () => {
    const options: MultiArrangementOptions = {
      useFixedSize: true,
      fixedSlotSize: 2048,
      fillerByte: 0,
      addressingDirection: "lsb",
      invertAddressBits: true,
    };
    // ROM 0 → slot ~0 & 3 = 3
    // ROM 1 → slot ~1 & 3 = 2
    // ROM 2 → slot ~2 & 3 = 1
    // ROM 3 → slot ~3 & 3 = 0
    expect(calculateSlotAssignments(4, options)).toEqual([3, 2, 1, 0]);
  });

  it("should assign bit-reversed then inverted slots for MSB with inversion", () => {
    const options: MultiArrangementOptions = {
      useFixedSize: true,
      fixedSlotSize: 2048,
      fillerByte: 0,
      addressingDirection: "msb",
      invertAddressBits: true,
    };
    // First bit-reverse: 00→00, 01→10, 10→01, 11→11 → [0, 2, 1, 3]
    // Then invert each: ~0&3=3, ~2&3=1, ~1&3=2, ~3&3=0 → [3, 1, 2, 0]
    expect(calculateSlotAssignments(4, options)).toEqual([3, 1, 2, 0]);
  });

  it("should handle 2 ROMs with inversion", () => {
    const options: MultiArrangementOptions = {
      useFixedSize: true,
      fixedSlotSize: 2048,
      fillerByte: 0,
      addressingDirection: "lsb",
      invertAddressBits: true,
    };
    // 1-bit inversion: ROM 0 → ~0 & 1 = 1, ROM 1 → ~1 & 1 = 0
    expect(calculateSlotAssignments(2, options)).toEqual([1, 0]);
  });
});

describe("calculateRomBlocks with invertAddressBits", () => {
  it("should reverse ROM order in binary for LSB + invert", () => {
    const roms: RomEntry[] = [
      createRomEntry("0", "ROM0", 256, 8, 8, 0),
      createRomEntry("1", "ROM1", 256, 8, 8, 1),
      createRomEntry("2", "ROM2", 256, 8, 8, 2),
      createRomEntry("3", "ROM3", 256, 8, 8, 3),
    ];
    const options: MultiArrangementOptions = {
      useFixedSize: true,
      fixedSlotSize: 256, // No filler, each ROM fills its slot
      fillerByte: 0,
      addressingDirection: "lsb",
      invertAddressBits: true,
    };
    const blocks = calculateRomBlocks(roms, options);

    // With inversion, ROM order in file should be reversed:
    // Slot 0: ROM3 (because ROM3 index 3 → slot ~3&3 = 0)
    // Slot 1: ROM2 (because ROM2 index 2 → slot ~2&3 = 1)
    // Slot 2: ROM1 (because ROM1 index 1 → slot ~1&3 = 2)
    // Slot 3: ROM0 (because ROM0 index 0 → slot ~0&3 = 3)
    expect(blocks.length).toBe(4);
    expect(blocks[0].label).toBe("ROM3");
    expect(blocks[0].romIndex).toBe(3);
    expect(blocks[0].selectionIndex).toBe(0);

    expect(blocks[1].label).toBe("ROM2");
    expect(blocks[1].romIndex).toBe(2);
    expect(blocks[1].selectionIndex).toBe(1);

    expect(blocks[2].label).toBe("ROM1");
    expect(blocks[2].romIndex).toBe(1);
    expect(blocks[2].selectionIndex).toBe(2);

    expect(blocks[3].label).toBe("ROM0");
    expect(blocks[3].romIndex).toBe(0);
    expect(blocks[3].selectionIndex).toBe(3);
  });

  it("should include romIndex in all blocks", () => {
    // Create small ROMs (32 chars × 8 bytes = 256 bytes each)
    const roms: RomEntry[] = [
      createRomEntry("0", "ROM0", 32, 8, 8, 0), // 256 bytes
      createRomEntry("1", "ROM1", 32, 8, 8, 1), // 256 bytes
    ];
    const options: MultiArrangementOptions = {
      useFixedSize: true,
      fixedSlotSize: 512, // Slot is 512, ROM is 256, so filler blocks will be added
      fillerByte: 0,
      addressingDirection: "lsb",
      invertAddressBits: true,
    };
    const blocks = calculateRomBlocks(roms, options);

    // Should have 4 blocks: ROM1, filler, ROM0, filler
    // With invert: ROM0 → slot 1, ROM1 → slot 0
    expect(blocks.length).toBe(4);
    expect(blocks[0].label).toBe("ROM1"); // ROM1 at slot 0
    expect(blocks[0].romIndex).toBe(1);
    expect(blocks[1].isFiller).toBe(true); // Filler for ROM1's slot
    expect(blocks[1].romIndex).toBe(-1);
    expect(blocks[2].label).toBe("ROM0"); // ROM0 at slot 1
    expect(blocks[2].romIndex).toBe(0);
    expect(blocks[3].isFiller).toBe(true); // Filler for ROM0's slot
    expect(blocks[3].romIndex).toBe(-1);
  });
});

describe("generateMultiRomBinary with invertAddressBits", () => {
  const defaultBinaryOptions: MultiBinaryOptions = {
    padding: "right",
    bitDirection: "msb",
    byteOrder: "big",
  };

  it("should write ROMs in reversed order for LSB + invert", () => {
    // Create ROMs with identifiable first bytes
    const rom0 = createRomEntry("0", "ROM0", 1, 8, 8, 0);
    rom0.characters[0].pixels[0] = [true, true, true, true, false, false, false, false]; // 0xF0

    const rom1 = createRomEntry("1", "ROM1", 1, 8, 8, 1);
    rom1.characters[0].pixels[0] = [false, false, false, false, true, true, true, true]; // 0x0F

    const rom2 = createRomEntry("2", "ROM2", 1, 8, 8, 2);
    rom2.characters[0].pixels[0] = [true, false, true, false, true, false, true, false]; // 0xAA

    const rom3 = createRomEntry("3", "ROM3", 1, 8, 8, 3);
    rom3.characters[0].pixels[0] = [false, true, false, true, false, true, false, true]; // 0x55

    const roms = [rom0, rom1, rom2, rom3];

    const optionsNoInvert: MultiArrangementOptions = {
      useFixedSize: true,
      fixedSlotSize: 8,
      fillerByte: 0x00,
      addressingDirection: "lsb",
      invertAddressBits: false,
    };

    const optionsInvert: MultiArrangementOptions = {
      useFixedSize: true,
      fixedSlotSize: 8,
      fillerByte: 0x00,
      addressingDirection: "lsb",
      invertAddressBits: true,
    };

    const resultNoInvert = generateMultiRomBinary(roms, defaultBinaryOptions, optionsNoInvert);
    const resultInvert = generateMultiRomBinary(roms, defaultBinaryOptions, optionsInvert);

    // Without invert: ROM0, ROM1, ROM2, ROM3 in order
    expect(resultNoInvert[0]).toBe(0xF0);  // ROM0 at slot 0
    expect(resultNoInvert[8]).toBe(0x0F);  // ROM1 at slot 1
    expect(resultNoInvert[16]).toBe(0xAA); // ROM2 at slot 2
    expect(resultNoInvert[24]).toBe(0x55); // ROM3 at slot 3

    // With invert: ROM3, ROM2, ROM1, ROM0 (reversed)
    expect(resultInvert[0]).toBe(0x55);  // ROM3 at slot 0 (ROM3 idx=3 → slot ~3&3=0)
    expect(resultInvert[8]).toBe(0xAA);  // ROM2 at slot 1 (ROM2 idx=2 → slot ~2&3=1)
    expect(resultInvert[16]).toBe(0x0F); // ROM1 at slot 2 (ROM1 idx=1 → slot ~1&3=2)
    expect(resultInvert[24]).toBe(0xF0); // ROM0 at slot 3 (ROM0 idx=0 → slot ~0&3=3)
  });

  it("should handle MSB + invert correctly", () => {
    const rom0 = createRomEntry("0", "ROM0", 1, 8, 8, 0);
    rom0.characters[0].pixels[0] = [true, true, true, true, false, false, false, false]; // 0xF0

    const rom1 = createRomEntry("1", "ROM1", 1, 8, 8, 1);
    rom1.characters[0].pixels[0] = [false, false, false, false, true, true, true, true]; // 0x0F

    const rom2 = createRomEntry("2", "ROM2", 1, 8, 8, 2);
    rom2.characters[0].pixels[0] = [true, false, true, false, true, false, true, false]; // 0xAA

    const rom3 = createRomEntry("3", "ROM3", 1, 8, 8, 3);
    rom3.characters[0].pixels[0] = [false, true, false, true, false, true, false, true]; // 0x55

    const roms = [rom0, rom1, rom2, rom3];

    const optionsMsbInvert: MultiArrangementOptions = {
      useFixedSize: true,
      fixedSlotSize: 8,
      fillerByte: 0x00,
      addressingDirection: "msb",
      invertAddressBits: true,
    };

    const result = generateMultiRomBinary(roms, defaultBinaryOptions, optionsMsbInvert);

    // MSB + invert:
    // ROM0: bitRev(0)=0 → invert(0)=3 → slot 3
    // ROM1: bitRev(1)=2 → invert(2)=1 → slot 1
    // ROM2: bitRev(2)=1 → invert(1)=2 → slot 2
    // ROM3: bitRev(3)=3 → invert(3)=0 → slot 0
    expect(result[0]).toBe(0x55);  // ROM3 at slot 0
    expect(result[8]).toBe(0x0F);  // ROM1 at slot 1
    expect(result[16]).toBe(0xAA); // ROM2 at slot 2
    expect(result[24]).toBe(0xF0); // ROM0 at slot 3
  });
});

describe("formatRomSelectionBits with inversion", () => {
  it("should invert bits for display when invert=true", () => {
    // For 4 ROMs (2 bits):
    // Slot 0 with invert: user needs to input ~0 & 3 = 3 ("11")
    // Slot 1 with invert: user needs to input ~1 & 3 = 2 ("10")
    // Slot 2 with invert: user needs to input ~2 & 3 = 1 ("01")
    // Slot 3 with invert: user needs to input ~3 & 3 = 0 ("00")
    expect(formatRomSelectionBits(0, 4, "bin", true)).toBe("11");
    expect(formatRomSelectionBits(1, 4, "bin", true)).toBe("10");
    expect(formatRomSelectionBits(2, 4, "bin", true)).toBe("01");
    expect(formatRomSelectionBits(3, 4, "bin", true)).toBe("00");
  });

  it("should invert decimal values when invert=true", () => {
    expect(formatRomSelectionBits(0, 4, "dec", true)).toBe("3");
    expect(formatRomSelectionBits(1, 4, "dec", true)).toBe("2");
    expect(formatRomSelectionBits(2, 4, "dec", true)).toBe("1");
    expect(formatRomSelectionBits(3, 4, "dec", true)).toBe("0");
  });

  it("should handle 2 ROMs with inversion", () => {
    // 1 bit: ~0 & 1 = 1, ~1 & 1 = 0
    expect(formatRomSelectionBits(0, 2, "bin", true)).toBe("1");
    expect(formatRomSelectionBits(1, 2, "bin", true)).toBe("0");
  });

  it("should not invert when invert=false", () => {
    expect(formatRomSelectionBits(0, 4, "bin", false)).toBe("00");
    expect(formatRomSelectionBits(1, 4, "bin", false)).toBe("01");
    expect(formatRomSelectionBits(2, 4, "bin", false)).toBe("10");
    expect(formatRomSelectionBits(3, 4, "bin", false)).toBe("11");
  });
});

describe("slot-count sizing", () => {
  function byteRom(index: number, byte: number): RomEntry {
    const rom = createRomEntry(`${index}`, `ROM${index}`, 1, 8, 8, index);
    rom.characters[0].pixels[0] = Array.from({ length: 8 }, (_, i) => ((byte >> (7 - i)) & 1) === 1);
    return rom;
  }

  it("sizes the image, the summary and the preview by slot count for MSB addressing", () => {
    const roms = [0, 1, 2, 3, 4].map((i) => byteRom(i, 0x50 + i));
    const options: MultiArrangementOptions = {
      useFixedSize: true,
      fixedSlotSize: 8,
      fillerByte: 0xff,
      addressingDirection: "msb",
      invertAddressBits: false,
    };

    const binary = generateMultiRomBinary(roms, getDefaultBinaryOptions(), options);
    expect(binary.length).toBe(8 * 8);
    expect(calculateTotalSize(roms, options)).toBe(binary.length);
    // Reversed over three bits: 0→0, 1→4, 2→2, 3→6, 4→1
    expect(binary[4 * 8]).toBe(0x51);
    expect(binary[6 * 8]).toBe(0x53);
    expect(binary[7 * 8]).toBe(0xff);

    const blocks = calculateRomBlocks(roms, options);
    for (const block of blocks.filter((b) => b.rom !== null)) {
      expect(binary[block.startAddress]).toBe(0x50 + block.romIndex);
    }
    expect(blocks[blocks.length - 1].endAddress).toBe(binary.length);
  });
});
