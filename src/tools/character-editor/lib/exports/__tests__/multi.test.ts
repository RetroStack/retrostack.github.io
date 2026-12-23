/**
 * Tests for Multi-ROM Export Utilities
 */

import {
  RomEntry,
  MultiArrangementOptions,
  calculateSlotAssignments,
  formatByteSize,
  nextPowerOf2,
  getRomSelectionBitCount,
  generateSlotSizeOptions,
  reverseBits,
} from "../multi";
import { getRomColor } from "../wizardTypes";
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
    color: getRomColor(colorIndex).value,
  };
}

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
