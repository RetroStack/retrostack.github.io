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
  formatAddress,
  formatByteSize,
  generateMultiRomBinary,
  generateMultiRomFilename,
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
    expect(options.addressFormat).toBe("hex");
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
    };
    expect(getEffectiveSlotSize(roms, options)).toBe(2048);
  });

  it("should return 0 for empty ROM list", () => {
    const options: MultiArrangementOptions = {
      useFixedSize: false,
      fixedSlotSize: 4096,
      fillerByte: 0x00,
      addressingDirection: "lsb",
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
    };
    const blocks = calculateRomBlocks(roms, options);
    expect(blocks.length).toBe(2);
    expect(blocks[0].isFiller).toBe(false);
    expect(blocks[0].endAddress).toBe(1024);
    expect(blocks[1].isFiller).toBe(true);
    expect(blocks[1].startAddress).toBe(1024);
    expect(blocks[1].endAddress).toBe(2048);
  });

  it("should reverse order for MSB addressing", () => {
    const roms: RomEntry[] = [
      createRomEntry("1", "ROM1", 256, 8, 8, 0),
      createRomEntry("2", "ROM2", 256, 8, 8, 1),
    ];
    const options: MultiArrangementOptions = {
      useFixedSize: false,
      fixedSlotSize: 2048,
      fillerByte: 0x00,
      addressingDirection: "msb",
    };
    const blocks = calculateRomBlocks(roms, options);
    expect(blocks.length).toBe(2);
    expect(blocks[0].label).toBe("ROM2"); // Reversed order
    expect(blocks[1].label).toBe("ROM1");
  });
});

describe("formatAddress", () => {
  it("should format decimal addresses", () => {
    expect(formatAddress(0, "dec")).toBe("0");
    expect(formatAddress(1024, "dec")).toBe("1024");
    expect(formatAddress(65535, "dec")).toBe("65535");
  });

  it("should format hex addresses", () => {
    expect(formatAddress(0, "hex")).toBe("$0000");
    expect(formatAddress(1024, "hex")).toBe("$0400");
    expect(formatAddress(65535, "hex")).toBe("$FFFF");
  });

  it("should format binary addresses", () => {
    expect(formatAddress(0, "bin")).toBe("%0000000000000000");
    expect(formatAddress(1, "bin")).toBe("%0000000000000001");
    expect(formatAddress(255, "bin")).toBe("%0000000011111111");
  });

  it("should format octal addresses", () => {
    expect(formatAddress(0, "oct")).toBe("o000000");
    expect(formatAddress(8, "oct")).toBe("o000010");
    expect(formatAddress(64, "oct")).toBe("o000100");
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
    };
    const result = generateMultiRomBinary(roms, defaultBinaryOptions, options);
    expect(result.length).toBe(64);
    // First 32 bytes are ROM data (all zeros), last 32 should be 0xFF
    expect(result[32]).toBe(0xff);
    expect(result[63]).toBe(0xff);
  });

  it("should respect addressingDirection for MSB", () => {
    // Create ROMs with identifiable content
    const rom1 = createRomEntry("1", "ROM1", 1, 8, 8, 0);
    rom1.characters[0].pixels[0] = [true, false, false, false, false, false, false, false]; // 0x80

    const rom2 = createRomEntry("2", "ROM2", 1, 8, 8, 1);
    rom2.characters[0].pixels[0] = [false, false, false, false, false, false, false, true]; // 0x01

    const optionsLsb: MultiArrangementOptions = {
      useFixedSize: true,
      fixedSlotSize: 8,
      fillerByte: 0x00,
      addressingDirection: "lsb",
    };

    const optionsMsb: MultiArrangementOptions = {
      useFixedSize: true,
      fixedSlotSize: 8,
      fillerByte: 0x00,
      addressingDirection: "msb",
    };

    const resultLsb = generateMultiRomBinary([rom1, rom2], defaultBinaryOptions, optionsLsb);
    const resultMsb = generateMultiRomBinary([rom1, rom2], defaultBinaryOptions, optionsMsb);

    // LSB: ROM1 at address 0, ROM2 at address 8
    expect(resultLsb[0]).toBe(0x80); // ROM1 first byte
    expect(resultLsb[8]).toBe(0x01); // ROM2 first byte

    // MSB: ROM2 at address 0, ROM1 at address 8
    expect(resultMsb[0]).toBe(0x01); // ROM2 first byte
    expect(resultMsb[8]).toBe(0x80); // ROM1 first byte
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
