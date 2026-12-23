/**
 * Tests for Multi-ROM Export Utilities
 */

import {
  getRomColor,
  ROM_COLORS,
  RomEntry,
  MultiArrangementOptions,
  getDefaultBinaryOptions,
  getDefaultArrangementOptions,
  getDefaultPreviewOptions,
  calculateRomSize,
  calculateSlotAssignments,
  formatAddress,
  formatByteSize,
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
