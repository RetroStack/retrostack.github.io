/**
 * Drawing Tools Unit Tests
 *
 * Tests for pure drawing functions used in the Character ROM Editor.
 */

import {
  setPixels,
  getBrushPixels,
  applyBrush,
  getLinePixels,
  drawLine,
  snapToAngle,
  getRectangleOutlinePixels,
  getRectangleFilledPixels,
  drawRectangle,
  constrainToSquare,
  getEllipseOutlinePixels,
  getEllipseFilledPixels,
  drawEllipse,
  floodFill,
  getPreviewPixels,
  normalizeSelectionBounds,
  getSelectionRect,
  copySelection,
  pasteSelection,
  clearSelection,
  moveSelection,
  fillSelectionArea,
  invertSelection,
  getSelectionOutlinePixels,
  Point,
  BrushSize,
  SelectionBounds,
} from "../drawing";
import { Character } from "../types";

/**
 * Create a blank character with given dimensions
 */
function createBlankCharacter(width: number, height: number): Character {
  return {
    pixels: Array(height)
      .fill(null)
      .map(() => Array(width).fill(false)),
  };
}

/**
 * Create a character from ASCII art where '#' is on, '.' is off
 */
function charFromArt(art: string): Character {
  const lines = art
    .trim()
    .split("\n")
    .map((line) => line.trim());
  return {
    pixels: lines.map((line) => line.split("").map((c) => c === "#")),
  };
}

/**
 * Count set pixels in character
 */
function countPixels(char: Character): number {
  return char.pixels.flat().filter(Boolean).length;
}

describe("setPixels", () => {
  it("should set multiple pixels at once", () => {
    const char = createBlankCharacter(8, 8);
    const points: Point[] = [
      { row: 0, col: 0 },
      { row: 1, col: 1 },
      { row: 2, col: 2 },
    ];

    const result = setPixels(char, points, true);

    expect(result.pixels[0][0]).toBe(true);
    expect(result.pixels[1][1]).toBe(true);
    expect(result.pixels[2][2]).toBe(true);
    expect(countPixels(result)).toBe(3);
  });

  it("should ignore out-of-bounds pixels", () => {
    const char = createBlankCharacter(4, 4);
    const points: Point[] = [
      { row: -1, col: 0 },
      { row: 0, col: -1 },
      { row: 4, col: 0 },
      { row: 0, col: 4 },
      { row: 1, col: 1 }, // valid
    ];

    const result = setPixels(char, points, true);

    expect(countPixels(result)).toBe(1);
    expect(result.pixels[1][1]).toBe(true);
  });

  it("should not mutate original character", () => {
    const char = createBlankCharacter(4, 4);
    const points: Point[] = [{ row: 0, col: 0 }];

    setPixels(char, points, true);

    expect(char.pixels[0][0]).toBe(false);
  });

  it("should set pixels to false (erase)", () => {
    const char = charFromArt(`
      ####
      ####
      ####
      ####
    `);
    const points: Point[] = [
      { row: 1, col: 1 },
      { row: 2, col: 2 },
    ];

    const result = setPixels(char, points, false);

    expect(result.pixels[1][1]).toBe(false);
    expect(result.pixels[2][2]).toBe(false);
    expect(countPixels(result)).toBe(14);
  });
});

describe("getBrushPixels", () => {
  it("should return single pixel for size 1", () => {
    const pixels = getBrushPixels(5, 5, 1);

    expect(pixels).toEqual([{ row: 5, col: 5 }]);
  });

  it("should return 4 pixels for size 2", () => {
    const pixels = getBrushPixels(5, 5, 2);

    expect(pixels).toHaveLength(4);
    expect(pixels).toContainEqual({ row: 4, col: 4 });
    expect(pixels).toContainEqual({ row: 4, col: 5 });
    expect(pixels).toContainEqual({ row: 5, col: 4 });
    expect(pixels).toContainEqual({ row: 5, col: 5 });
  });

  it("should return 9 pixels for size 3", () => {
    const pixels = getBrushPixels(5, 5, 3);

    expect(pixels).toHaveLength(9);
  });

  it("should return 16 pixels for size 4", () => {
    const pixels = getBrushPixels(5, 5, 4);

    expect(pixels).toHaveLength(16);
  });
});

describe("applyBrush", () => {
  it("should apply size 1 brush (single pixel)", () => {
    const char = createBlankCharacter(8, 8);

    const result = applyBrush(char, 4, 4, 1, true);

    expect(result.pixels[4][4]).toBe(true);
    expect(countPixels(result)).toBe(1);
  });

  it("should apply size 2 brush", () => {
    const char = createBlankCharacter(8, 8);

    const result = applyBrush(char, 4, 4, 2, true);

    expect(countPixels(result)).toBe(4);
  });

  it("should clip brush at character boundaries", () => {
    const char = createBlankCharacter(8, 8);

    // Apply at corner - some pixels should be clipped
    const result = applyBrush(char, 0, 0, 3, true);

    // Center at (0,0) with size 3, offset=1, so pixels at (-1 to 1, -1 to 1)
    // Only (0,0), (0,1), (1,0), (1,1) are in bounds
    expect(countPixels(result)).toBe(4);
  });

  it("should erase with false value", () => {
    const char = charFromArt(`
      ########
      ########
      ########
      ########
      ########
      ########
      ########
      ########
    `);

    const result = applyBrush(char, 4, 4, 2, false);

    expect(countPixels(result)).toBe(64 - 4);
  });
});

describe("getLinePixels", () => {
  it("should return single pixel for same start/end", () => {
    const pixels = getLinePixels(3, 3, 3, 3);

    expect(pixels).toEqual([{ row: 3, col: 3 }]);
  });

  it("should draw horizontal line", () => {
    const pixels = getLinePixels(0, 0, 0, 4);

    expect(pixels).toHaveLength(5);
    expect(pixels).toContainEqual({ row: 0, col: 0 });
    expect(pixels).toContainEqual({ row: 0, col: 1 });
    expect(pixels).toContainEqual({ row: 0, col: 2 });
    expect(pixels).toContainEqual({ row: 0, col: 3 });
    expect(pixels).toContainEqual({ row: 0, col: 4 });
  });

  it("should draw vertical line", () => {
    const pixels = getLinePixels(0, 0, 4, 0);

    expect(pixels).toHaveLength(5);
    expect(pixels).toContainEqual({ row: 0, col: 0 });
    expect(pixels).toContainEqual({ row: 1, col: 0 });
    expect(pixels).toContainEqual({ row: 2, col: 0 });
    expect(pixels).toContainEqual({ row: 3, col: 0 });
    expect(pixels).toContainEqual({ row: 4, col: 0 });
  });

  it("should draw diagonal line", () => {
    const pixels = getLinePixels(0, 0, 3, 3);

    expect(pixels).toHaveLength(4);
    expect(pixels).toContainEqual({ row: 0, col: 0 });
    expect(pixels).toContainEqual({ row: 1, col: 1 });
    expect(pixels).toContainEqual({ row: 2, col: 2 });
    expect(pixels).toContainEqual({ row: 3, col: 3 });
  });

  it("should draw line in reverse direction", () => {
    const pixels = getLinePixels(4, 4, 0, 0);

    expect(pixels).toHaveLength(5);
  });
});

describe("drawLine", () => {
  it("should draw a line on character", () => {
    const char = createBlankCharacter(8, 8);

    const result = drawLine(char, 0, 0, 7, 7, true, 1);

    expect(result.pixels[0][0]).toBe(true);
    expect(result.pixels[7][7]).toBe(true);
    expect(countPixels(result)).toBe(8);
  });

  it("should draw thicker line with brush size > 1", () => {
    const char = createBlankCharacter(8, 8);

    const result = drawLine(char, 0, 4, 7, 4, true, 2);

    // Horizontal line with brush size 2
    expect(countPixels(result)).toBeGreaterThan(8);
  });

  it("should erase line with false value", () => {
    const char = charFromArt(`
      ########
      ########
      ########
      ########
      ########
      ########
      ########
      ########
    `);

    const result = drawLine(char, 0, 0, 0, 7, false, 1);

    expect(result.pixels[0][0]).toBe(false);
    expect(result.pixels[0][7]).toBe(false);
  });
});

describe("snapToAngle", () => {
  it("should snap horizontal line to 0 degrees", () => {
    const result = snapToAngle(0, 0, 0, 5);

    expect(result.row).toBe(0);
    expect(result.col).toBe(5);
  });

  it("should snap vertical line to 90 degrees", () => {
    const result = snapToAngle(0, 0, 5, 0);

    expect(result.row).toBe(5);
    expect(result.col).toBe(0);
  });

  it("should snap to 45 degrees", () => {
    const result = snapToAngle(0, 0, 5, 6);

    expect(result.row).toBe(result.col); // 45 degree diagonal
  });

  it("should snap to nearest 45-degree angle", () => {
    // Roughly 30 degrees - should snap to either 0 or 45
    const result = snapToAngle(0, 0, 3, 6);

    // Should be close to horizontal or 45 degrees
    const angle = Math.atan2(result.row, result.col) * (180 / Math.PI);
    const nearestMultiple = Math.round(angle / 45) * 45;
    expect(Math.abs(angle - nearestMultiple)).toBeLessThan(5);
  });
});

describe("getRectangleOutlinePixels", () => {
  it("should draw rectangle outline", () => {
    const pixels = getRectangleOutlinePixels(0, 0, 3, 3);

    // 4x4 rectangle outline = 4*4 - 2*2 = 12 pixels
    expect(pixels.length).toBe(12);
  });

  it("should handle single pixel rectangle", () => {
    const pixels = getRectangleOutlinePixels(2, 2, 2, 2);

    expect(pixels).toHaveLength(1);
    expect(pixels[0]).toEqual({ row: 2, col: 2 });
  });

  it("should handle horizontal line (height = 1)", () => {
    const pixels = getRectangleOutlinePixels(0, 0, 0, 3);

    expect(pixels).toHaveLength(4);
  });

  it("should handle reversed coordinates", () => {
    const pixels1 = getRectangleOutlinePixels(0, 0, 3, 3);
    const pixels2 = getRectangleOutlinePixels(3, 3, 0, 0);

    expect(pixels1.length).toBe(pixels2.length);
  });
});

describe("getRectangleFilledPixels", () => {
  it("should fill rectangle", () => {
    const pixels = getRectangleFilledPixels(0, 0, 3, 3);

    // 4x4 rectangle = 16 pixels
    expect(pixels).toHaveLength(16);
  });

  it("should handle single pixel rectangle", () => {
    const pixels = getRectangleFilledPixels(2, 2, 2, 2);

    expect(pixels).toHaveLength(1);
  });
});

describe("drawRectangle", () => {
  it("should draw outlined rectangle", () => {
    const char = createBlankCharacter(8, 8);

    const result = drawRectangle(char, 1, 1, 4, 4, true, "outline");

    // Check corners are set
    expect(result.pixels[1][1]).toBe(true);
    expect(result.pixels[1][4]).toBe(true);
    expect(result.pixels[4][1]).toBe(true);
    expect(result.pixels[4][4]).toBe(true);

    // Check center is not set (outline only)
    expect(result.pixels[2][2]).toBe(false);
    expect(result.pixels[3][3]).toBe(false);
  });

  it("should draw filled rectangle", () => {
    const char = createBlankCharacter(8, 8);

    const result = drawRectangle(char, 1, 1, 4, 4, true, "filled");

    // Check center is set (filled)
    expect(result.pixels[2][2]).toBe(true);
    expect(result.pixels[3][3]).toBe(true);
    expect(countPixels(result)).toBe(16);
  });
});

describe("constrainToSquare", () => {
  it("should constrain to square from top-left", () => {
    const result = constrainToSquare(0, 0, 5, 3);

    // Should use smaller dimension (3) for both
    expect(Math.abs(result.row - 0)).toBe(Math.abs(result.col - 0));
  });

  it("should preserve direction", () => {
    const result = constrainToSquare(5, 5, 2, 1);

    // End point should be smaller than start
    expect(result.row).toBeLessThanOrEqual(5);
    expect(result.col).toBeLessThanOrEqual(5);
  });
});

describe("getEllipseOutlinePixels", () => {
  it("should draw circle outline when width equals height", () => {
    const pixels = getEllipseOutlinePixels(2, 2, 6, 6);

    expect(pixels.length).toBeGreaterThan(0);

    // All pixels should be within the bounding box
    for (const { row, col } of pixels) {
      expect(row).toBeGreaterThanOrEqual(2);
      expect(row).toBeLessThanOrEqual(6);
      expect(col).toBeGreaterThanOrEqual(2);
      expect(col).toBeLessThanOrEqual(6);
    }
  });

  it("should handle single pixel ellipse", () => {
    const pixels = getEllipseOutlinePixels(3, 3, 3, 3);

    expect(pixels).toHaveLength(1);
  });
});

describe("getEllipseFilledPixels", () => {
  it("should fill ellipse", () => {
    const pixels = getEllipseFilledPixels(2, 2, 6, 6);

    expect(pixels.length).toBeGreaterThan(0);

    // Filled should have more pixels than outline
    const outlinePixels = getEllipseOutlinePixels(2, 2, 6, 6);
    expect(pixels.length).toBeGreaterThan(outlinePixels.length);
  });
});

describe("drawEllipse", () => {
  it("should draw ellipse on character", () => {
    const char = createBlankCharacter(8, 8);

    const result = drawEllipse(char, 1, 1, 6, 6, true, "outline");

    expect(countPixels(result)).toBeGreaterThan(0);
  });

  it("should draw filled ellipse", () => {
    const char = createBlankCharacter(8, 8);

    const result = drawEllipse(char, 1, 1, 6, 6, true, "filled");

    const outlineResult = drawEllipse(char, 1, 1, 6, 6, true, "outline");
    expect(countPixels(result)).toBeGreaterThanOrEqual(countPixels(outlineResult));
  });
});

describe("floodFill", () => {
  it("should fill connected region", () => {
    const char = charFromArt(`
      ........
      .######.
      .#....#.
      .#....#.
      .#....#.
      .######.
      ........
      ........
    `);

    // Fill inside the rectangle
    const result = floodFill(char, 3, 3, true);

    expect(result.pixels[3][3]).toBe(true);
    expect(result.pixels[2][3]).toBe(true);
    expect(result.pixels[4][3]).toBe(true);
  });

  it("should not fill across boundaries", () => {
    const char = charFromArt(`
      ........
      .######.
      .#....#.
      .#....#.
      .#....#.
      .######.
      ........
      ........
    `);

    // Fill inside
    const result = floodFill(char, 3, 3, true);

    // Outside should remain unfilled
    expect(result.pixels[0][0]).toBe(false);
    expect(result.pixels[7][7]).toBe(false);
  });

  it("should fill entire area if no boundaries", () => {
    const char = createBlankCharacter(4, 4);

    const result = floodFill(char, 0, 0, true);

    expect(countPixels(result)).toBe(16);
  });

  it("should not change already-filled pixels with same value", () => {
    const char = charFromArt(`
      ####
      ####
      ####
      ####
    `);

    const result = floodFill(char, 2, 2, true);

    expect(countPixels(result)).toBe(16);
  });

  it("should erase connected region", () => {
    const char = charFromArt(`
      ####
      ####
      ####
      ####
    `);

    const result = floodFill(char, 2, 2, false);

    expect(countPixels(result)).toBe(0);
  });

  it("should handle boundary cases", () => {
    const char = createBlankCharacter(4, 4);

    // Fill at corner
    const result = floodFill(char, 0, 0, true);

    expect(countPixels(result)).toBe(16);
  });
});

describe("getPreviewPixels", () => {
  it("should return line preview for line tool", () => {
    const pixels = getPreviewPixels("line", 0, 0, 4, 4, {
      brushSize: 1 as BrushSize,
      fillMode: "outline",
      snapAngle: false,
      constrainSquare: false,
    });

    expect(pixels.length).toBeGreaterThan(0);
  });

  it("should return rectangle preview for rectangle tool", () => {
    const pixels = getPreviewPixels("rectangle", 0, 0, 4, 4, {
      brushSize: 1 as BrushSize,
      fillMode: "outline",
      snapAngle: false,
      constrainSquare: false,
    });

    expect(pixels.length).toBeGreaterThan(0);
  });

  it("should return ellipse preview for ellipse tool", () => {
    const pixels = getPreviewPixels("ellipse", 0, 0, 4, 4, {
      brushSize: 1 as BrushSize,
      fillMode: "outline",
      snapAngle: false,
      constrainSquare: false,
    });

    expect(pixels.length).toBeGreaterThan(0);
  });

  it("should return end position for pencil tool", () => {
    const pixels = getPreviewPixels("pencil", 0, 0, 4, 4, {
      brushSize: 1 as BrushSize,
      fillMode: "outline",
      snapAngle: false,
      constrainSquare: false,
    });

    // Pencil shows cursor position at end point
    expect(pixels).toEqual([{ row: 4, col: 4 }]);
  });

  it("should return brush pixels for brush tool", () => {
    const pixels = getPreviewPixels("brush", 0, 0, 4, 4, {
      brushSize: 2 as BrushSize,
      fillMode: "outline",
      snapAngle: false,
      constrainSquare: false,
    });

    // Brush shows 2x2 area at end point
    expect(pixels).toHaveLength(4);
  });

  it("should apply snap angle for line tool", () => {
    const withoutSnap = getPreviewPixels("line", 0, 0, 5, 3, {
      brushSize: 1 as BrushSize,
      fillMode: "outline",
      snapAngle: false,
      constrainSquare: false,
    });

    const withSnap = getPreviewPixels("line", 0, 0, 5, 3, {
      brushSize: 1 as BrushSize,
      fillMode: "outline",
      snapAngle: true,
      constrainSquare: false,
    });

    // With snap enabled, the line should be different
    expect(withSnap).not.toEqual(withoutSnap);
  });

  it("should apply square constraint for rectangle", () => {
    const withoutConstraint = getPreviewPixels("rectangle", 0, 0, 5, 3, {
      brushSize: 1 as BrushSize,
      fillMode: "outline",
      snapAngle: false,
      constrainSquare: false,
    });

    const withConstraint = getPreviewPixels("rectangle", 0, 0, 5, 3, {
      brushSize: 1 as BrushSize,
      fillMode: "outline",
      snapAngle: false,
      constrainSquare: true,
    });

    // With constraint enabled, should be square (fewer pixels if width != height)
    expect(withConstraint).not.toEqual(withoutConstraint);
  });
});

// ============================================================================
// Selection Tests
// ============================================================================

describe("normalizeSelectionBounds", () => {
  it("should normalize bounds when start > end", () => {
    const bounds: SelectionBounds = {
      startRow: 5,
      startCol: 5,
      endRow: 2,
      endCol: 2,
    };

    const result = normalizeSelectionBounds(bounds);

    expect(result.startRow).toBe(2);
    expect(result.startCol).toBe(2);
    expect(result.endRow).toBe(5);
    expect(result.endCol).toBe(5);
  });

  it("should not change bounds when start < end", () => {
    const bounds: SelectionBounds = {
      startRow: 1,
      startCol: 1,
      endRow: 4,
      endCol: 4,
    };

    const result = normalizeSelectionBounds(bounds);

    expect(result).toEqual(bounds);
  });

  it("should handle mixed directions", () => {
    const bounds: SelectionBounds = {
      startRow: 5,
      startCol: 1,
      endRow: 2,
      endCol: 4,
    };

    const result = normalizeSelectionBounds(bounds);

    expect(result.startRow).toBe(2);
    expect(result.startCol).toBe(1);
    expect(result.endRow).toBe(5);
    expect(result.endCol).toBe(4);
  });
});

describe("getSelectionRect", () => {
  it("should return correct dimensions", () => {
    const bounds: SelectionBounds = {
      startRow: 1,
      startCol: 2,
      endRow: 4,
      endCol: 6,
    };

    const rect = getSelectionRect(bounds);

    expect(rect.minRow).toBe(1);
    expect(rect.minCol).toBe(2);
    expect(rect.maxRow).toBe(4);
    expect(rect.maxCol).toBe(6);
    expect(rect.width).toBe(5); // 6 - 2 + 1
    expect(rect.height).toBe(4); // 4 - 1 + 1
  });

  it("should handle single pixel selection", () => {
    const bounds: SelectionBounds = {
      startRow: 3,
      startCol: 3,
      endRow: 3,
      endCol: 3,
    };

    const rect = getSelectionRect(bounds);

    expect(rect.width).toBe(1);
    expect(rect.height).toBe(1);
  });
});

describe("copySelection", () => {
  it("should copy pixels within selection bounds", () => {
    const char = charFromArt(`
      ........
      .####...
      .#..#...
      .#..#...
      .####...
      ........
      ........
      ........
    `);

    const bounds: SelectionBounds = {
      startRow: 1,
      startCol: 1,
      endRow: 4,
      endCol: 4,
    };

    const result = copySelection(char, bounds);

    expect(result.width).toBe(4);
    expect(result.height).toBe(4);
    expect(result.pixels[0][0]).toBe(true); // Top-left of selection
    expect(result.pixels[1][1]).toBe(false); // Inside the rectangle
    expect(result.pixels[3][3]).toBe(true); // Bottom-right
  });

  it("should handle out-of-bounds selection gracefully", () => {
    const char = createBlankCharacter(4, 4);

    const bounds: SelectionBounds = {
      startRow: 2,
      startCol: 2,
      endRow: 6,
      endCol: 6,
    };

    const result = copySelection(char, bounds);

    // Should still create the selection data, with false for out-of-bounds
    expect(result.width).toBe(5);
    expect(result.height).toBe(5);
    expect(result.pixels[0][0]).toBe(false);
  });
});

describe("pasteSelection", () => {
  it("should paste selection data at target position", () => {
    const char = createBlankCharacter(8, 8);

    const selection = {
      pixels: [
        [true, true],
        [true, true],
      ],
      width: 2,
      height: 2,
    };

    const result = pasteSelection(char, selection, 3, 3);

    expect(result.pixels[3][3]).toBe(true);
    expect(result.pixels[3][4]).toBe(true);
    expect(result.pixels[4][3]).toBe(true);
    expect(result.pixels[4][4]).toBe(true);
    expect(countPixels(result)).toBe(4);
  });

  it("should clip paste at character boundaries", () => {
    const char = createBlankCharacter(4, 4);

    const selection = {
      pixels: [
        [true, true, true],
        [true, true, true],
        [true, true, true],
      ],
      width: 3,
      height: 3,
    };

    // Paste at corner - some pixels should be clipped
    const result = pasteSelection(char, selection, 2, 2);

    // Only 2x2 should fit
    expect(countPixels(result)).toBe(4);
  });

  it("should not mutate original character", () => {
    const char = createBlankCharacter(4, 4);
    const selection = {
      pixels: [[true]],
      width: 1,
      height: 1,
    };

    pasteSelection(char, selection, 0, 0);

    expect(char.pixels[0][0]).toBe(false);
  });
});

describe("clearSelection", () => {
  it("should clear pixels within selection bounds", () => {
    const char = charFromArt(`
      ########
      ########
      ########
      ########
      ########
      ########
      ########
      ########
    `);

    const bounds: SelectionBounds = {
      startRow: 2,
      startCol: 2,
      endRow: 5,
      endCol: 5,
    };

    const result = clearSelection(char, bounds);

    // 4x4 selection cleared
    expect(countPixels(result)).toBe(64 - 16);
    expect(result.pixels[2][2]).toBe(false);
    expect(result.pixels[5][5]).toBe(false);
  });

  it("should not affect pixels outside selection", () => {
    const char = charFromArt(`
      ########
      ########
      ########
      ########
      ########
      ########
      ########
      ########
    `);

    const bounds: SelectionBounds = {
      startRow: 2,
      startCol: 2,
      endRow: 3,
      endCol: 3,
    };

    const result = clearSelection(char, bounds);

    // Pixels outside should remain
    expect(result.pixels[0][0]).toBe(true);
    expect(result.pixels[7][7]).toBe(true);
    expect(result.pixels[1][1]).toBe(true);
  });
});

describe("moveSelection", () => {
  it("should move pixels from source to destination", () => {
    const char = charFromArt(`
      ##......
      ##......
      ........
      ........
      ........
      ........
      ........
      ........
    `);

    const bounds: SelectionBounds = {
      startRow: 0,
      startCol: 0,
      endRow: 1,
      endCol: 1,
    };

    const result = moveSelection(char, bounds, 3, 3);

    // Source should be cleared
    expect(result.pixels[0][0]).toBe(false);
    expect(result.pixels[1][1]).toBe(false);

    // Destination should have pixels
    expect(result.pixels[3][3]).toBe(true);
    expect(result.pixels[4][4]).toBe(true);

    // Total pixel count should remain the same
    expect(countPixels(result)).toBe(4);
  });

  it("should handle negative delta (move up/left)", () => {
    const char = charFromArt(`
      ........
      ........
      ........
      ...##...
      ...##...
      ........
      ........
      ........
    `);

    const bounds: SelectionBounds = {
      startRow: 3,
      startCol: 3,
      endRow: 4,
      endCol: 4,
    };

    const result = moveSelection(char, bounds, -2, -2);

    expect(result.pixels[1][1]).toBe(true);
    expect(result.pixels[2][2]).toBe(true);
    expect(result.pixels[3][3]).toBe(false);
  });
});

describe("fillSelectionArea", () => {
  it("should fill selection with true", () => {
    const char = createBlankCharacter(8, 8);

    const bounds: SelectionBounds = {
      startRow: 1,
      startCol: 1,
      endRow: 3,
      endCol: 3,
    };

    const result = fillSelectionArea(char, bounds, true);

    expect(countPixels(result)).toBe(9); // 3x3
  });

  it("should fill selection with false (erase)", () => {
    const char = charFromArt(`
      ########
      ########
      ########
      ########
      ########
      ########
      ########
      ########
    `);

    const bounds: SelectionBounds = {
      startRow: 2,
      startCol: 2,
      endRow: 4,
      endCol: 4,
    };

    const result = fillSelectionArea(char, bounds, false);

    expect(countPixels(result)).toBe(64 - 9);
  });
});

describe("invertSelection", () => {
  it("should invert pixels within selection", () => {
    const char = charFromArt(`
      ........
      .##.....
      .##.....
      ........
      ........
      ........
      ........
      ........
    `);

    const bounds: SelectionBounds = {
      startRow: 1,
      startCol: 1,
      endRow: 2,
      endCol: 2,
    };

    const result = invertSelection(char, bounds);

    // Originally true pixels should be false
    expect(result.pixels[1][1]).toBe(false);
    expect(result.pixels[1][2]).toBe(false);
    expect(result.pixels[2][1]).toBe(false);
    expect(result.pixels[2][2]).toBe(false);
  });

  it("should not affect pixels outside selection", () => {
    const char = charFromArt(`
      ##......
      ##......
      ........
      ........
      ........
      ........
      ........
      ........
    `);

    const bounds: SelectionBounds = {
      startRow: 4,
      startCol: 4,
      endRow: 5,
      endCol: 5,
    };

    const result = invertSelection(char, bounds);

    // Pixels outside should remain unchanged
    expect(result.pixels[0][0]).toBe(true);
    expect(result.pixels[1][1]).toBe(true);
  });
});

describe("getSelectionOutlinePixels", () => {
  it("should return outline pixels for selection", () => {
    const bounds: SelectionBounds = {
      startRow: 1,
      startCol: 1,
      endRow: 4,
      endCol: 4,
    };

    const pixels = getSelectionOutlinePixels(bounds);

    // 4x4 rectangle outline = 4*4 - 2*2 = 12 pixels
    expect(pixels).toHaveLength(12);

    // Check corners are included
    expect(pixels).toContainEqual({ row: 1, col: 1 });
    expect(pixels).toContainEqual({ row: 1, col: 4 });
    expect(pixels).toContainEqual({ row: 4, col: 1 });
    expect(pixels).toContainEqual({ row: 4, col: 4 });
  });

  it("should handle single pixel selection", () => {
    const bounds: SelectionBounds = {
      startRow: 3,
      startCol: 3,
      endRow: 3,
      endCol: 3,
    };

    const pixels = getSelectionOutlinePixels(bounds);

    expect(pixels).toHaveLength(1);
    expect(pixels[0]).toEqual({ row: 3, col: 3 });
  });

  it("should handle horizontal line selection", () => {
    const bounds: SelectionBounds = {
      startRow: 2,
      startCol: 1,
      endRow: 2,
      endCol: 5,
    };

    const pixels = getSelectionOutlinePixels(bounds);

    // All pixels should be on row 2 (may have duplicates for degenerate outline)
    for (const p of pixels) {
      expect(p.row).toBe(2);
    }
    // Should include all columns 1-5
    const uniqueCols = new Set(pixels.map((p) => p.col));
    expect(uniqueCols).toEqual(new Set([1, 2, 3, 4, 5]));
  });

  it("should handle vertical line selection", () => {
    const bounds: SelectionBounds = {
      startRow: 1,
      startCol: 3,
      endRow: 5,
      endCol: 3,
    };

    const pixels = getSelectionOutlinePixels(bounds);

    // All pixels should be on col 3 (may have duplicates for degenerate outline)
    for (const p of pixels) {
      expect(p.col).toBe(3);
    }
    // Should include all rows 1-5
    const uniqueRows = new Set(pixels.map((p) => p.row));
    expect(uniqueRows).toEqual(new Set([1, 2, 3, 4, 5]));
  });

  it("should normalize reversed bounds", () => {
    const bounds1: SelectionBounds = {
      startRow: 1,
      startCol: 1,
      endRow: 3,
      endCol: 3,
    };

    const bounds2: SelectionBounds = {
      startRow: 3,
      startCol: 3,
      endRow: 1,
      endCol: 1,
    };

    const pixels1 = getSelectionOutlinePixels(bounds1);
    const pixels2 = getSelectionOutlinePixels(bounds2);

    expect(pixels1).toHaveLength(pixels2.length);
  });
});
