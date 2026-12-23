import {
  // Constants
  UNIFIED_DIMENSION_PRESETS,
  UNIFIED_CHARACTER_COUNT_PRESETS,
  CHARACTER_RANGE_PRESETS,
  ANCHOR_POSITION_PRESETS,
  // Functions
  getAnchorPositions,
  getAnchorPositionLabel,
} from "@/tools/character-editor/lib/presets";

// ============================================================================
// UNIFIED_DIMENSION_PRESETS Tests
// ============================================================================

describe("UNIFIED_DIMENSION_PRESETS", () => {
  it("contains expected number of dimension presets", () => {
    expect(UNIFIED_DIMENSION_PRESETS.length).toBeGreaterThan(0);
    expect(UNIFIED_DIMENSION_PRESETS.length).toBe(15);
  });

  it("has required structure for all presets", () => {
    UNIFIED_DIMENSION_PRESETS.forEach((preset) => {
      expect(preset).toHaveProperty("width");
      expect(preset).toHaveProperty("height");
      expect(preset).toHaveProperty("label");
      expect(preset).toHaveProperty("examples");
      expect(preset).toHaveProperty("priority");

      expect(typeof preset.width).toBe("number");
      expect(typeof preset.height).toBe("number");
      expect(typeof preset.label).toBe("string");
      expect(Array.isArray(preset.examples)).toBe(true);
      expect(typeof preset.priority).toBe("number");
    });
  });

  it("has valid dimensions for all presets (positive integers)", () => {
    UNIFIED_DIMENSION_PRESETS.forEach((preset) => {
      expect(preset.width).toBeGreaterThan(0);
      expect(preset.height).toBeGreaterThan(0);
      expect(Number.isInteger(preset.width)).toBe(true);
      expect(Number.isInteger(preset.height)).toBe(true);
    });
  });

  it("has labels matching dimensions format", () => {
    UNIFIED_DIMENSION_PRESETS.forEach((preset) => {
      expect(preset.label).toBe(`${preset.width}x${preset.height}`);
    });
  });

  it("has priority values in valid range (0-3)", () => {
    UNIFIED_DIMENSION_PRESETS.forEach((preset) => {
      expect(preset.priority).toBeGreaterThanOrEqual(0);
      expect(preset.priority).toBeLessThanOrEqual(3);
    });
  });

  it("contains common retro computer formats", () => {
    const labels = UNIFIED_DIMENSION_PRESETS.map((p) => p.label);

    // Essential formats
    expect(labels).toContain("8x8");
    expect(labels).toContain("8x16");
    expect(labels).toContain("5x7");

    // Important formats
    expect(labels).toContain("5x8");
    expect(labels).toContain("5x9");
    expect(labels).toContain("8x14");

    // Additional formats
    expect(labels).toContain("16x16");
    expect(labels).toContain("32x32");
  });

  it("has recommendedFontSize for presets that have it defined", () => {
    const presetsWithFontSize = UNIFIED_DIMENSION_PRESETS.filter((p) => p.recommendedFontSize !== undefined);

    presetsWithFontSize.forEach((preset) => {
      expect(preset.recommendedFontSize).toBeGreaterThan(0);
      expect(typeof preset.recommendedFontSize).toBe("number");
    });
  });

  it("has 8x8 preset with C64 as an example", () => {
    const preset8x8 = UNIFIED_DIMENSION_PRESETS.find((p) => p.label === "8x8");

    expect(preset8x8).toBeDefined();
    expect(preset8x8?.examples).toContain("C64");
    expect(preset8x8?.priority).toBe(3); // Essential
  });

  it("has 5x7 preset with Apple II as an example", () => {
    const preset5x7 = UNIFIED_DIMENSION_PRESETS.find((p) => p.label === "5x7");

    expect(preset5x7).toBeDefined();
    expect(preset5x7?.examples).toContain("Apple II");
    expect(preset5x7?.priority).toBe(3); // Essential
  });
});

// ============================================================================
// UNIFIED_CHARACTER_COUNT_PRESETS Tests
// ============================================================================

describe("UNIFIED_CHARACTER_COUNT_PRESETS", () => {
  it("contains expected number of character count presets", () => {
    expect(UNIFIED_CHARACTER_COUNT_PRESETS.length).toBeGreaterThan(0);
    expect(UNIFIED_CHARACTER_COUNT_PRESETS.length).toBe(6);
  });

  it("has required structure for all presets", () => {
    UNIFIED_CHARACTER_COUNT_PRESETS.forEach((preset) => {
      expect(preset).toHaveProperty("count");
      expect(preset).toHaveProperty("label");
      expect(preset).toHaveProperty("examples");
      expect(preset).toHaveProperty("priority");

      expect(typeof preset.count).toBe("number");
      expect(typeof preset.label).toBe("string");
      expect(Array.isArray(preset.examples)).toBe(true);
      expect(typeof preset.priority).toBe("number");
    });
  });

  it("has valid counts for all presets (positive integers)", () => {
    UNIFIED_CHARACTER_COUNT_PRESETS.forEach((preset) => {
      expect(preset.count).toBeGreaterThan(0);
      expect(Number.isInteger(preset.count)).toBe(true);
    });
  });

  it("has labels matching count as string", () => {
    UNIFIED_CHARACTER_COUNT_PRESETS.forEach((preset) => {
      expect(preset.label).toBe(String(preset.count));
    });
  });

  it("has priority values in valid range (0-3)", () => {
    UNIFIED_CHARACTER_COUNT_PRESETS.forEach((preset) => {
      expect(preset.priority).toBeGreaterThanOrEqual(0);
      expect(preset.priority).toBeLessThanOrEqual(3);
    });
  });

  it("contains common ROM character counts", () => {
    const counts = UNIFIED_CHARACTER_COUNT_PRESETS.map((p) => p.count);

    expect(counts).toContain(64);
    expect(counts).toContain(96);
    expect(counts).toContain(128);
    expect(counts).toContain(256);
  });

  it("has 256 preset with C64 as an example", () => {
    const preset256 = UNIFIED_CHARACTER_COUNT_PRESETS.find((p) => p.count === 256);

    expect(preset256).toBeDefined();
    expect(preset256?.examples).toContain("C64");
    expect(preset256?.description).toBe("Full Set");
    expect(preset256?.priority).toBe(3); // Essential
  });

  it("has 128 preset with Atari as an example", () => {
    const preset128 = UNIFIED_CHARACTER_COUNT_PRESETS.find((p) => p.count === 128);

    expect(preset128).toBeDefined();
    expect(preset128?.examples).toContain("Atari 400/800");
    expect(preset128?.description).toBe("Half ROM");
  });

  it("has optional description for presets", () => {
    UNIFIED_CHARACTER_COUNT_PRESETS.forEach((preset) => {
      if (preset.description !== undefined) {
        expect(typeof preset.description).toBe("string");
        expect(preset.description.length).toBeGreaterThan(0);
      }
    });
  });
});

// ============================================================================
// CHARACTER_RANGE_PRESETS Tests
// ============================================================================

describe("CHARACTER_RANGE_PRESETS", () => {
  it("contains expected number of range presets", () => {
    expect(CHARACTER_RANGE_PRESETS.length).toBeGreaterThan(0);
    expect(CHARACTER_RANGE_PRESETS.length).toBe(6);
  });

  it("has required structure for all presets", () => {
    CHARACTER_RANGE_PRESETS.forEach((preset) => {
      expect(preset).toHaveProperty("name");
      expect(preset).toHaveProperty("startCode");
      expect(preset).toHaveProperty("endCode");
      expect(preset).toHaveProperty("count");

      expect(typeof preset.name).toBe("string");
      expect(typeof preset.startCode).toBe("number");
      expect(typeof preset.endCode).toBe("number");
      expect(typeof preset.count).toBe("number");
    });
  });

  it("has valid code ranges (start <= end)", () => {
    CHARACTER_RANGE_PRESETS.forEach((preset) => {
      expect(preset.startCode).toBeLessThanOrEqual(preset.endCode);
      expect(preset.startCode).toBeGreaterThanOrEqual(0);
      expect(preset.endCode).toBeLessThanOrEqual(255);
    });
  });

  it("has count matching the range (inclusive)", () => {
    CHARACTER_RANGE_PRESETS.forEach((preset) => {
      const expectedCount = preset.endCode - preset.startCode + 1;
      expect(preset.count).toBe(expectedCount);
    });
  });

  it("contains Printable ASCII preset (32-126)", () => {
    const printableAscii = CHARACTER_RANGE_PRESETS.find((p) => p.name === "Printable ASCII");

    expect(printableAscii).toBeDefined();
    expect(printableAscii?.startCode).toBe(32);
    expect(printableAscii?.endCode).toBe(126);
    expect(printableAscii?.count).toBe(95);
  });

  it("contains Full 256 preset (0-255)", () => {
    const full256 = CHARACTER_RANGE_PRESETS.find((p) => p.name === "Full 256");

    expect(full256).toBeDefined();
    expect(full256?.startCode).toBe(0);
    expect(full256?.endCode).toBe(255);
    expect(full256?.count).toBe(256);
  });

  it("contains uppercase and lowercase letter presets", () => {
    const uppercase = CHARACTER_RANGE_PRESETS.find((p) => p.name === "Uppercase Only");
    const lowercase = CHARACTER_RANGE_PRESETS.find((p) => p.name === "Lowercase Only");

    expect(uppercase).toBeDefined();
    expect(uppercase?.startCode).toBe(65); // 'A'
    expect(uppercase?.endCode).toBe(90); // 'Z'
    expect(uppercase?.count).toBe(26);

    expect(lowercase).toBeDefined();
    expect(lowercase?.startCode).toBe(97); // 'a'
    expect(lowercase?.endCode).toBe(122); // 'z'
    expect(lowercase?.count).toBe(26);
  });

  it("contains digits preset", () => {
    const digits = CHARACTER_RANGE_PRESETS.find((p) => p.name === "Digits Only");

    expect(digits).toBeDefined();
    expect(digits?.startCode).toBe(48); // '0'
    expect(digits?.endCode).toBe(57); // '9'
    expect(digits?.count).toBe(10);
  });
});

// ============================================================================
// ANCHOR_POSITION_PRESETS Tests
// ============================================================================

describe("ANCHOR_POSITION_PRESETS", () => {
  it("contains all 9 anchor positions (3x3 grid)", () => {
    expect(ANCHOR_POSITION_PRESETS.length).toBe(9);
  });

  it("has required structure for all presets", () => {
    ANCHOR_POSITION_PRESETS.forEach((preset) => {
      expect(preset).toHaveProperty("position");
      expect(preset).toHaveProperty("label");
      expect(preset).toHaveProperty("shortLabel");

      expect(typeof preset.position).toBe("string");
      expect(typeof preset.label).toBe("string");
      expect(typeof preset.shortLabel).toBe("string");
    });
  });

  it("contains all position codes", () => {
    const positions = ANCHOR_POSITION_PRESETS.map((p) => p.position);

    expect(positions).toContain("tl");
    expect(positions).toContain("tc");
    expect(positions).toContain("tr");
    expect(positions).toContain("ml");
    expect(positions).toContain("mc");
    expect(positions).toContain("mr");
    expect(positions).toContain("bl");
    expect(positions).toContain("bc");
    expect(positions).toContain("br");
  });

  it("has correct labels for each position", () => {
    const expectedLabels: Record<string, string> = {
      tl: "Top Left",
      tc: "Top Center",
      tr: "Top Right",
      ml: "Middle Left",
      mc: "Middle Center",
      mr: "Middle Right",
      bl: "Bottom Left",
      bc: "Bottom Center",
      br: "Bottom Right",
    };

    ANCHOR_POSITION_PRESETS.forEach((preset) => {
      expect(preset.label).toBe(expectedLabels[preset.position]);
    });
  });

  it("has correct short labels for each position", () => {
    const expectedShortLabels: Record<string, string> = {
      tl: "TL",
      tc: "TC",
      tr: "TR",
      ml: "ML",
      mc: "MC",
      mr: "MR",
      bl: "BL",
      bc: "BC",
      br: "BR",
    };

    ANCHOR_POSITION_PRESETS.forEach((preset) => {
      expect(preset.shortLabel).toBe(expectedShortLabels[preset.position]);
    });
  });

  it("is ordered row by row (top to bottom, left to right)", () => {
    const expectedOrder = ["tl", "tc", "tr", "ml", "mc", "mr", "bl", "bc", "br"];

    ANCHOR_POSITION_PRESETS.forEach((preset, index) => {
      expect(preset.position).toBe(expectedOrder[index]);
    });
  });
});

// ============================================================================
// getAnchorPositions Tests
// ============================================================================

describe("getAnchorPositions", () => {
  it("returns array of 9 anchor positions", () => {
    const positions = getAnchorPositions();

    expect(positions).toHaveLength(9);
  });

  it("returns all anchor position codes", () => {
    const positions = getAnchorPositions();

    expect(positions).toContain("tl");
    expect(positions).toContain("tc");
    expect(positions).toContain("tr");
    expect(positions).toContain("ml");
    expect(positions).toContain("mc");
    expect(positions).toContain("mr");
    expect(positions).toContain("bl");
    expect(positions).toContain("bc");
    expect(positions).toContain("br");
  });

  it("returns positions in grid order (row by row)", () => {
    const positions = getAnchorPositions();

    expect(positions[0]).toBe("tl");
    expect(positions[1]).toBe("tc");
    expect(positions[2]).toBe("tr");
    expect(positions[3]).toBe("ml");
    expect(positions[4]).toBe("mc");
    expect(positions[5]).toBe("mr");
    expect(positions[6]).toBe("bl");
    expect(positions[7]).toBe("bc");
    expect(positions[8]).toBe("br");
  });

  it("returns array matching ANCHOR_POSITION_PRESETS positions", () => {
    const positions = getAnchorPositions();
    const presetPositions = ANCHOR_POSITION_PRESETS.map((p) => p.position);

    expect(positions).toEqual(presetPositions);
  });

  it("returns a new array each time (not the same reference)", () => {
    const positions1 = getAnchorPositions();
    const positions2 = getAnchorPositions();

    expect(positions1).not.toBe(positions2);
    expect(positions1).toEqual(positions2);
  });
});

// ============================================================================
// getAnchorPositionLabel Tests
// ============================================================================

describe("getAnchorPositionLabel", () => {
  it("returns correct label for top-left", () => {
    expect(getAnchorPositionLabel("tl")).toBe("Top Left");
  });

  it("returns correct label for top-center", () => {
    expect(getAnchorPositionLabel("tc")).toBe("Top Center");
  });

  it("returns correct label for top-right", () => {
    expect(getAnchorPositionLabel("tr")).toBe("Top Right");
  });

  it("returns correct label for middle-left", () => {
    expect(getAnchorPositionLabel("ml")).toBe("Middle Left");
  });

  it("returns correct label for middle-center", () => {
    expect(getAnchorPositionLabel("mc")).toBe("Middle Center");
  });

  it("returns correct label for middle-right", () => {
    expect(getAnchorPositionLabel("mr")).toBe("Middle Right");
  });

  it("returns correct label for bottom-left", () => {
    expect(getAnchorPositionLabel("bl")).toBe("Bottom Left");
  });

  it("returns correct label for bottom-center", () => {
    expect(getAnchorPositionLabel("bc")).toBe("Bottom Center");
  });

  it("returns correct label for bottom-right", () => {
    expect(getAnchorPositionLabel("br")).toBe("Bottom Right");
  });

  it("returns all labels matching preset definitions", () => {
    ANCHOR_POSITION_PRESETS.forEach((preset) => {
      const label = getAnchorPositionLabel(preset.position);
      expect(label).toBe(preset.label);
    });
  });

  it("returns position code for unknown position (fallback)", () => {
    // TypeScript would normally prevent this, but we test the fallback behavior
    const unknownPosition = "xx" as Parameters<typeof getAnchorPositionLabel>[0];
    const label = getAnchorPositionLabel(unknownPosition);

    expect(label).toBe("xx");
  });
});

// ============================================================================
// Integration Tests
// ============================================================================

describe("Preset Integration", () => {
  it("anchor position functions provide complete coverage", () => {
    const positions = getAnchorPositions();

    // Every position should have a label
    positions.forEach((position) => {
      const label = getAnchorPositionLabel(position);
      expect(label).not.toBe(position); // Label should be human-readable, not the code
      expect(label.length).toBeGreaterThan(2);
    });
  });
});
