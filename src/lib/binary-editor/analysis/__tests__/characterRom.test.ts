/**
 * Tests for Character ROM Detection
 *
 * Tests the character ROM detection functionality including:
 * - Entropy calculation
 * - Pattern statistics
 * - Region detection
 * - Configuration conversion
 */

import {
  calculateEntropy,
  calculatePatternStats,
  detectCharacterRomRegions,
  toCharacterSetConfig,
  getConfidenceLevel,
  formatRegionSize,
  COMMON_CONFIGS,
  type CharacterRomRegion,
} from "../characterRom";

describe("calculateEntropy", () => {
  it("should return 0 for empty data", () => {
    const result = calculateEntropy(new Uint8Array(0));
    expect(result).toBe(0);
  });

  it("should return 0 for uniform data", () => {
    const data = new Uint8Array(256).fill(0x00);
    const result = calculateEntropy(data);
    expect(result).toBe(0);
  });

  it("should return 8 for perfectly random data (all bytes equal frequency)", () => {
    // Create data with each byte value appearing exactly once
    const data = new Uint8Array(256);
    for (let i = 0; i < 256; i++) {
      data[i] = i;
    }
    const result = calculateEntropy(data);
    expect(result).toBeCloseTo(8, 5);
  });

  it("should return 1 for two equally distributed values", () => {
    const data = new Uint8Array(256);
    for (let i = 0; i < 128; i++) data[i] = 0x00;
    for (let i = 128; i < 256; i++) data[i] = 0xFF;
    const result = calculateEntropy(data);
    expect(result).toBeCloseTo(1, 5);
  });

  it("should return moderate entropy for typical character data", () => {
    // Simulate character ROM data (mix of 0x00, 0xFF, and patterns)
    const data = new Uint8Array(256);
    for (let i = 0; i < 256; i++) {
      data[i] = (i % 8 === 0) ? 0x00 : ((i % 16) < 8 ? 0x3C : 0x7E);
    }
    const result = calculateEntropy(data);
    expect(result).toBeGreaterThan(1);
    expect(result).toBeLessThan(7);
  });
});

describe("calculatePatternStats", () => {
  it("should return zeros for empty data", () => {
    const result = calculatePatternStats(new Uint8Array(0));
    expect(result.zeroPercent).toBe(0);
    expect(result.ffPercent).toBe(0);
    expect(result.entropy).toBe(0);
    expect(result.stdDev).toBe(0);
    expect(result.hasPeriodicity).toBe(false);
  });

  it("should calculate zero percentage correctly", () => {
    const data = new Uint8Array([0x00, 0x00, 0x01, 0x02]);
    const result = calculatePatternStats(data);
    expect(result.zeroPercent).toBe(0.5);
  });

  it("should calculate FF percentage correctly", () => {
    const data = new Uint8Array([0xFF, 0xFF, 0xFF, 0x00]);
    const result = calculatePatternStats(data);
    expect(result.ffPercent).toBe(0.75);
  });

  it("should calculate standard deviation", () => {
    // Data with known variance
    const data = new Uint8Array([0, 10, 20, 30]);
    const result = calculatePatternStats(data);
    expect(result.stdDev).toBeGreaterThan(0);
  });

  it("should detect periodicity in repeating patterns", () => {
    // Create data with 8-byte periodicity
    const data = new Uint8Array(64);
    for (let i = 0; i < 64; i++) {
      data[i] = i % 8 === 0 ? 0x00 : 0xFF;
    }
    const result = calculatePatternStats(data);
    expect(result.hasPeriodicity).toBe(true);
  });
});

describe("detectCharacterRomRegions", () => {
  it("should return empty array for empty data", () => {
    const result = detectCharacterRomRegions(new Uint8Array(0));
    expect(result).toEqual([]);
  });

  it("should return empty array for small data", () => {
    const result = detectCharacterRomRegions(new Uint8Array(16));
    expect(result).toEqual([]);
  });

  it("should detect 8x8 character ROM (256 chars = 2KB)", () => {
    // Create 2KB of character-like data (256 * 8 bytes)
    const data = new Uint8Array(2048);
    for (let i = 0; i < data.length; i++) {
      // Simulate character patterns
      data[i] = (i % 8 === 0 || i % 8 === 7) ? 0x00 : 0x3C;
    }

    const result = detectCharacterRomRegions(data);
    expect(result.length).toBeGreaterThan(0);

    // Should find 8x8 config
    const has8x8 = result.some(
      (r) => r.config.width === 8 && r.config.height === 8
    );
    expect(has8x8).toBe(true);
  });

  it("should detect 8x8 character ROM (128 chars = 1KB)", () => {
    // Create 1KB of character-like data (128 * 8 bytes)
    const data = new Uint8Array(1024);
    for (let i = 0; i < data.length; i++) {
      data[i] = (i % 8 === 0) ? 0x00 : 0x7E;
    }

    const result = detectCharacterRomRegions(data);
    expect(result.length).toBeGreaterThan(0);

    const found = result.find(
      (r) => r.config.width === 8 && r.config.height === 8 && r.characterCount === 128
    );
    expect(found).toBeDefined();
  });

  it("should respect minConfidence option", () => {
    const data = new Uint8Array(2048);
    for (let i = 0; i < data.length; i++) {
      data[i] = i % 256;
    }

    const lowThreshold = detectCharacterRomRegions(data, { minConfidence: 0.1 });
    const highThreshold = detectCharacterRomRegions(data, { minConfidence: 0.9 });

    expect(lowThreshold.length).toBeGreaterThanOrEqual(highThreshold.length);
  });

  it("should respect maxRegions option", () => {
    const data = new Uint8Array(4096);
    for (let i = 0; i < data.length; i++) {
      data[i] = (i % 8 === 0) ? 0x00 : 0x3C;
    }

    const result = detectCharacterRomRegions(data, { maxRegions: 2 });
    expect(result.length).toBeLessThanOrEqual(2);
  });

  it("should sort by confidence descending", () => {
    const data = new Uint8Array(2048);
    for (let i = 0; i < data.length; i++) {
      data[i] = (i % 8 === 0) ? 0x00 : 0x3C;
    }

    const result = detectCharacterRomRegions(data);
    for (let i = 1; i < result.length; i++) {
      expect(result[i - 1].confidence).toBeGreaterThanOrEqual(result[i].confidence);
    }
  });

  it("should remove overlapping regions", () => {
    const data = new Uint8Array(2048);
    for (let i = 0; i < data.length; i++) {
      data[i] = (i % 8 === 0) ? 0x00 : 0x3C;
    }

    const result = detectCharacterRomRegions(data);

    // Check no overlapping regions
    for (let i = 0; i < result.length; i++) {
      for (let j = i + 1; j < result.length; j++) {
        const a = result[i];
        const b = result[j];
        const overlaps =
          (b.startOffset >= a.startOffset && b.startOffset < a.endOffset) ||
          (b.endOffset > a.startOffset && b.endOffset <= a.endOffset);
        expect(overlaps).toBe(false);
      }
    }
  });

  it("should detect regions at common boundaries", () => {
    // Create 8KB file with character data at offset 0x1000
    const data = new Uint8Array(8192);
    // Fill with random-ish data
    for (let i = 0; i < data.length; i++) {
      data[i] = i % 256;
    }
    // Put character-like data at 0x1000 (4096) - 2KB
    for (let i = 4096; i < 6144; i++) {
      data[i] = ((i - 4096) % 8 === 0) ? 0x00 : 0x3C;
    }

    const result = detectCharacterRomRegions(data);

    // Should find region at 0x1000
    const atBoundary = result.some((r) => r.startOffset === 0x1000);
    expect(atBoundary).toBe(true);
  });
});

describe("toCharacterSetConfig", () => {
  it("should convert region config to CharacterSetConfig", () => {
    const region: CharacterRomRegion = {
      startOffset: 0,
      endOffset: 2048,
      config: COMMON_CONFIGS[0], // 8x8
      confidence: 0.8,
      characterCount: 256,
      reason: "test",
    };

    const result = toCharacterSetConfig(region);
    expect(result.width).toBe(8);
    expect(result.height).toBe(8);
    expect(result.padding).toBe("right");
    expect(result.bitDirection).toBe("msb");
    expect(result.byteOrder).toBe("big");
  });

  it("should handle different dimensions", () => {
    const region: CharacterRomRegion = {
      startOffset: 0,
      endOffset: 4096,
      config: COMMON_CONFIGS[1], // 8x16
      confidence: 0.7,
      characterCount: 256,
      reason: "test",
    };

    const result = toCharacterSetConfig(region);
    expect(result.width).toBe(8);
    expect(result.height).toBe(16);
  });
});

describe("getConfidenceLevel", () => {
  it("should return 'High' for >= 0.8", () => {
    expect(getConfidenceLevel(0.8)).toBe("High");
    expect(getConfidenceLevel(0.9)).toBe("High");
    expect(getConfidenceLevel(1.0)).toBe("High");
  });

  it("should return 'Medium' for >= 0.5 and < 0.8", () => {
    expect(getConfidenceLevel(0.5)).toBe("Medium");
    expect(getConfidenceLevel(0.7)).toBe("Medium");
    expect(getConfidenceLevel(0.79)).toBe("Medium");
  });

  it("should return 'Low' for >= 0.3 and < 0.5", () => {
    expect(getConfidenceLevel(0.3)).toBe("Low");
    expect(getConfidenceLevel(0.4)).toBe("Low");
    expect(getConfidenceLevel(0.49)).toBe("Low");
  });

  it("should return 'Very Low' for < 0.3", () => {
    expect(getConfidenceLevel(0.29)).toBe("Very Low");
    expect(getConfidenceLevel(0.1)).toBe("Very Low");
    expect(getConfidenceLevel(0)).toBe("Very Low");
  });
});

describe("formatRegionSize", () => {
  it("should format bytes", () => {
    expect(formatRegionSize(100)).toBe("100 bytes");
    expect(formatRegionSize(1023)).toBe("1023 bytes");
  });

  it("should format KB", () => {
    expect(formatRegionSize(1024)).toBe("1.0 KB");
    expect(formatRegionSize(2048)).toBe("2.0 KB");
    expect(formatRegionSize(1536)).toBe("1.5 KB");
  });

  it("should format MB", () => {
    expect(formatRegionSize(1024 * 1024)).toBe("1.0 MB");
    expect(formatRegionSize(1024 * 1024 * 2)).toBe("2.0 MB");
  });
});

describe("COMMON_CONFIGS", () => {
  it("should include standard 8x8 config", () => {
    const config8x8 = COMMON_CONFIGS.find(
      (c) => c.width === 8 && c.height === 8
    );
    expect(config8x8).toBeDefined();
    expect(config8x8?.bytesPerChar).toBe(8);
    expect(config8x8?.commonCounts).toContain(128);
    expect(config8x8?.commonCounts).toContain(256);
  });

  it("should include VGA 8x16 config", () => {
    const config8x16 = COMMON_CONFIGS.find(
      (c) => c.width === 8 && c.height === 16
    );
    expect(config8x16).toBeDefined();
    expect(config8x16?.bytesPerChar).toBe(16);
  });

  it("should have descriptions for all configs", () => {
    for (const config of COMMON_CONFIGS) {
      expect(config.description).toBeTruthy();
    }
  });

  it("should have correct bytesPerChar for all configs", () => {
    for (const config of COMMON_CONFIGS) {
      const expectedBytes = Math.ceil(config.width / 8) * config.height;
      expect(config.bytesPerChar).toBe(expectedBytes);
    }
  });
});
