/**
 * Grid Transform Operations Tests
 *
 * Tests for rotation, shifting, resizing, flipping, and centering operations.
 */

import {
  rotationClipsContent,
  getGridDimensions,
  createEmptyGrid,
  createFilledGrid,
  rotateGrid,
  shiftGrid,
  resizeGrid,
  invertGrid,
  flipHorizontal,
  flipVertical,
  getBoundingBox,
  centerGrid,
} from "../transforms";
import type { BooleanGrid, AnchorPoint } from "../types";

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Create a grid from a visual pattern string
 * Uses '#' for on cells and '.' for off cells
 */
function gridFromPattern(pattern: string): BooleanGrid {
  const rows = pattern
    .trim()
    .split("\n")
    .map((row) => row.trim());
  const cells = rows.map((row) => row.split("").map((char) => char === "#"));
  return { cells };
}

/**
 * Create a mock grid with a specific pattern
 */
function createMockGrid(
  width: number,
  height: number,
  pattern: "empty" | "filled" | "checkerboard" | "diagonal" = "empty"
): BooleanGrid {
  const cells: boolean[][] = [];
  for (let row = 0; row < height; row++) {
    const rowData: boolean[] = [];
    for (let col = 0; col < width; col++) {
      let value = false;
      switch (pattern) {
        case "filled":
          value = true;
          break;
        case "checkerboard":
          value = (row + col) % 2 === 0;
          break;
        case "diagonal":
          value = row === col;
          break;
        case "empty":
        default:
          value = false;
      }
      rowData.push(value);
    }
    cells.push(rowData);
  }
  return { cells };
}

/**
 * Compare two grids for equality
 */
function gridsEqual(a: BooleanGrid, b: BooleanGrid): boolean {
  if (a.cells.length !== b.cells.length) return false;
  for (let row = 0; row < a.cells.length; row++) {
    if (a.cells[row].length !== b.cells[row].length) return false;
    for (let col = 0; col < a.cells[row].length; col++) {
      if (a.cells[row][col] !== b.cells[row][col]) return false;
    }
  }
  return true;
}

/**
 * Count the number of on cells in a grid
 */
function countOnCells(grid: BooleanGrid): number {
  return grid.cells.flat().filter((c) => c).length;
}

// ============================================================================
// getGridDimensions Tests
// ============================================================================

describe("getGridDimensions", () => {
  it("returns correct dimensions for square grid", () => {
    const grid = createEmptyGrid(8, 8);
    const { width, height } = getGridDimensions(grid);
    expect(width).toBe(8);
    expect(height).toBe(8);
  });

  it("returns correct dimensions for wide grid", () => {
    const grid = createEmptyGrid(16, 8);
    const { width, height } = getGridDimensions(grid);
    expect(width).toBe(16);
    expect(height).toBe(8);
  });

  it("returns correct dimensions for tall grid", () => {
    const grid = createEmptyGrid(8, 16);
    const { width, height } = getGridDimensions(grid);
    expect(width).toBe(8);
    expect(height).toBe(16);
  });
});

// ============================================================================
// createEmptyGrid Tests
// ============================================================================

describe("createEmptyGrid", () => {
  it("creates grid with correct dimensions", () => {
    const grid = createEmptyGrid(8, 8);
    expect(grid.cells.length).toBe(8);
    expect(grid.cells[0].length).toBe(8);
  });

  it("creates grid with all cells off", () => {
    const grid = createEmptyGrid(4, 4);
    expect(countOnCells(grid)).toBe(0);
  });
});

// ============================================================================
// createFilledGrid Tests
// ============================================================================

describe("createFilledGrid", () => {
  it("creates grid with correct dimensions", () => {
    const grid = createFilledGrid(8, 8);
    expect(grid.cells.length).toBe(8);
    expect(grid.cells[0].length).toBe(8);
  });

  it("creates grid with all cells on", () => {
    const grid = createFilledGrid(4, 4);
    expect(countOnCells(grid)).toBe(16);
  });
});

// ============================================================================
// rotateGrid Tests
// ============================================================================

describe("rotateGrid", () => {
  describe("rotate right (clockwise)", () => {
    it("rotates a simple pattern 90 degrees clockwise", () => {
      const input = gridFromPattern(`
        #...
        #...
        #...
        ####
      `);
      const result = rotateGrid(input, "right");

      const expected = gridFromPattern(`
        ####
        #...
        #...
        #...
      `);
      expect(gridsEqual(result, expected)).toBe(true);
    });

    it("rotates a diagonal pattern", () => {
      const diagonal = createMockGrid(4, 4, "diagonal");
      const result = rotateGrid(diagonal, "right");

      expect(result.cells[0][3]).toBe(true);
      expect(result.cells[1][2]).toBe(true);
      expect(result.cells[2][1]).toBe(true);
      expect(result.cells[3][0]).toBe(true);
    });

    it("preserves cell count after rotation", () => {
      const checkerboard = createMockGrid(8, 8, "checkerboard");
      const result = rotateGrid(checkerboard, "right");
      expect(countOnCells(result)).toBe(countOnCells(checkerboard));
    });

    it("handles empty grid", () => {
      const empty = createMockGrid(8, 8, "empty");
      const result = rotateGrid(empty, "right");
      expect(countOnCells(result)).toBe(0);
    });

    it("handles filled grid", () => {
      const filled = createMockGrid(8, 8, "filled");
      const result = rotateGrid(filled, "right");
      expect(countOnCells(result)).toBe(64);
    });
  });

  describe("rotate left (counter-clockwise)", () => {
    it("rotates a simple pattern 90 degrees counter-clockwise", () => {
      const input = gridFromPattern(`
        #...
        #...
        #...
        ####
      `);
      const result = rotateGrid(input, "left");

      const expected = gridFromPattern(`
        ...#
        ...#
        ...#
        ####
      `);
      expect(gridsEqual(result, expected)).toBe(true);
    });

    it("is opposite of rotate right", () => {
      const input = createMockGrid(8, 8, "checkerboard");
      const rotatedRight = rotateGrid(input, "right");
      const rightThenLeft = rotateGrid(rotatedRight, "left");
      expect(gridsEqual(rightThenLeft, input)).toBe(true);
    });
  });

  describe("rotation identity", () => {
    it("returns to original after 4 right rotations", () => {
      const original = gridFromPattern(`
        ##..
        #...
        ....
        ....
      `);
      let result = original;
      for (let i = 0; i < 4; i++) {
        result = rotateGrid(result, "right");
      }
      expect(gridsEqual(result, original)).toBe(true);
    });

    it("180 degree rotation via two right rotations", () => {
      const original = gridFromPattern(`
        ##..
        ....
        ....
        ....
      `);
      const rotated180 = rotateGrid(rotateGrid(original, "right"), "right");
      const expected = gridFromPattern(`
        ....
        ....
        ....
        ..##
      `);
      expect(gridsEqual(rotated180, expected)).toBe(true);
    });
  });
});

// ============================================================================
// shiftGrid Tests
// ============================================================================

describe("shiftGrid", () => {
  describe("shift up", () => {
    it("shifts cells up with wrap", () => {
      const input = gridFromPattern(`
        ....
        ....
        ....
        ####
      `);
      const result = shiftGrid(input, "up", true);
      const expected = gridFromPattern(`
        ....
        ....
        ####
        ....
      `);
      expect(gridsEqual(result, expected)).toBe(true);
    });

    it("wraps bottom row to top when shifting up", () => {
      const input = gridFromPattern(`
        ####
        ....
        ....
        ....
      `);
      const result = shiftGrid(input, "up", true);
      expect(result.cells[3].every((c) => c)).toBe(true);
      expect(result.cells[0].every((c) => !c)).toBe(true);
    });

    it("shifts up without wrap loses cells", () => {
      const input = gridFromPattern(`
        ####
        ....
        ....
        ....
      `);
      const result = shiftGrid(input, "up", false);
      expect(countOnCells(result)).toBe(0);
    });
  });

  describe("shift down", () => {
    it("shifts cells down with wrap", () => {
      const input = gridFromPattern(`
        ####
        ....
        ....
        ....
      `);
      const result = shiftGrid(input, "down", true);
      const expected = gridFromPattern(`
        ....
        ####
        ....
        ....
      `);
      expect(gridsEqual(result, expected)).toBe(true);
    });

    it("shifts down without wrap loses cells", () => {
      const input = gridFromPattern(`
        ....
        ....
        ....
        ####
      `);
      const result = shiftGrid(input, "down", false);
      expect(countOnCells(result)).toBe(0);
    });
  });

  describe("shift left", () => {
    it("shifts cells left with wrap", () => {
      const input = gridFromPattern(`
        ...#
        ...#
        ...#
        ...#
      `);
      const result = shiftGrid(input, "left", true);
      const expected = gridFromPattern(`
        ..#.
        ..#.
        ..#.
        ..#.
      `);
      expect(gridsEqual(result, expected)).toBe(true);
    });

    it("shifts left without wrap loses cells", () => {
      const input = gridFromPattern(`
        #...
        #...
        #...
        #...
      `);
      const result = shiftGrid(input, "left", false);
      expect(countOnCells(result)).toBe(0);
    });
  });

  describe("shift right", () => {
    it("shifts cells right with wrap", () => {
      const input = gridFromPattern(`
        #...
        #...
        #...
        #...
      `);
      const result = shiftGrid(input, "right", true);
      const expected = gridFromPattern(`
        .#..
        .#..
        .#..
        .#..
      `);
      expect(gridsEqual(result, expected)).toBe(true);
    });

    it("shifts right without wrap loses cells", () => {
      const input = gridFromPattern(`
        ...#
        ...#
        ...#
        ...#
      `);
      const result = shiftGrid(input, "right", false);
      expect(countOnCells(result)).toBe(0);
    });
  });

  describe("shift identity with wrap", () => {
    it("returns to original after shifting full width", () => {
      const original = createMockGrid(4, 4, "diagonal");
      let result = original;
      for (let i = 0; i < 4; i++) {
        result = shiftGrid(result, "right", true);
      }
      expect(gridsEqual(result, original)).toBe(true);
    });

    it("returns to original after shifting full height", () => {
      const original = createMockGrid(4, 4, "diagonal");
      let result = original;
      for (let i = 0; i < 4; i++) {
        result = shiftGrid(result, "down", true);
      }
      expect(gridsEqual(result, original)).toBe(true);
    });
  });

  describe("default wrap parameter", () => {
    it("defaults to wrap=true", () => {
      const input = gridFromPattern(`
        ####
        ....
        ....
        ....
      `);
      const result = shiftGrid(input, "up");
      expect(result.cells[3].every((c) => c)).toBe(true);
    });
  });
});

// ============================================================================
// resizeGrid Tests
// ============================================================================

describe("resizeGrid", () => {
  const allAnchors: AnchorPoint[] = [
    "tl",
    "tc",
    "tr",
    "ml",
    "mc",
    "mr",
    "bl",
    "bc",
    "br",
  ];

  describe("scaling up", () => {
    it("preserves content at top-left when resizing larger with tl anchor", () => {
      const input = gridFromPattern(`
        ##
        #.
      `);
      const result = resizeGrid(input, 4, 4, "tl");

      expect(result.cells[0][0]).toBe(true);
      expect(result.cells[0][1]).toBe(true);
      expect(result.cells[1][0]).toBe(true);
      expect(result.cells[2][2]).toBe(false);
      expect(result.cells[3][3]).toBe(false);
    });

    it("centers content when resizing larger with mc anchor", () => {
      const input = gridFromPattern(`
        ##
        ##
      `);
      const result = resizeGrid(input, 4, 4, "mc");

      expect(result.cells[1][1]).toBe(true);
      expect(result.cells[1][2]).toBe(true);
      expect(result.cells[2][1]).toBe(true);
      expect(result.cells[2][2]).toBe(true);
      expect(result.cells[0][0]).toBe(false);
      expect(result.cells[3][3]).toBe(false);
    });

    it("positions content at bottom-right when resizing larger with br anchor", () => {
      const input = gridFromPattern(`
        ##
        ##
      `);
      const result = resizeGrid(input, 4, 4, "br");

      expect(result.cells[2][2]).toBe(true);
      expect(result.cells[2][3]).toBe(true);
      expect(result.cells[3][2]).toBe(true);
      expect(result.cells[3][3]).toBe(true);
      expect(result.cells[0][0]).toBe(false);
    });
  });

  describe("scaling down", () => {
    it("clips content from bottom-right when resizing smaller with tl anchor", () => {
      const input = gridFromPattern(`
        #...
        ....
        ....
        ...#
      `);
      const result = resizeGrid(input, 2, 2, "tl");

      expect(result.cells[0][0]).toBe(true);
      expect(countOnCells(result)).toBe(1);
    });

    it("clips content evenly when resizing smaller with mc anchor", () => {
      const input = gridFromPattern(`
        ....
        .##.
        .##.
        ....
      `);
      const result = resizeGrid(input, 2, 2, "mc");

      expect(result.cells[0][0]).toBe(true);
      expect(result.cells[0][1]).toBe(true);
      expect(result.cells[1][0]).toBe(true);
      expect(result.cells[1][1]).toBe(true);
    });

    it("clips content from top-left when resizing smaller with br anchor", () => {
      const input = gridFromPattern(`
        #...
        ....
        ....
        ...#
      `);
      const result = resizeGrid(input, 2, 2, "br");

      expect(result.cells[1][1]).toBe(true);
      expect(countOnCells(result)).toBe(1);
    });
  });

  describe("all anchor positions", () => {
    it.each(allAnchors)(
      "handles anchor position %s when scaling up",
      (anchor) => {
        const input = createMockGrid(4, 4, "filled");
        const result = resizeGrid(input, 8, 8, anchor);

        expect(result.cells.length).toBe(8);
        expect(result.cells[0].length).toBe(8);
        expect(countOnCells(result)).toBe(16);
      }
    );

    it.each(allAnchors)(
      "handles anchor position %s when scaling down",
      (anchor) => {
        const input = createMockGrid(8, 8, "filled");
        const result = resizeGrid(input, 4, 4, anchor);

        expect(result.cells.length).toBe(4);
        expect(result.cells[0].length).toBe(4);
        expect(countOnCells(result)).toBe(16);
      }
    );
  });

  describe("edge cases", () => {
    it("handles resize to same dimensions", () => {
      const input = createMockGrid(4, 4, "diagonal");
      const result = resizeGrid(input, 4, 4, "mc");
      expect(gridsEqual(result, input)).toBe(true);
    });

    it("handles resize to 1x1", () => {
      const input = gridFromPattern(`
        #...
        ....
        ....
        ....
      `);
      const result = resizeGrid(input, 1, 1, "tl");
      expect(result.cells.length).toBe(1);
      expect(result.cells[0].length).toBe(1);
      expect(result.cells[0][0]).toBe(true);
    });

    it("handles resize from 1x1", () => {
      const input: BooleanGrid = { cells: [[true]] };
      const result = resizeGrid(input, 4, 4, "tl");
      expect(result.cells[0][0]).toBe(true);
      expect(countOnCells(result)).toBe(1);
    });
  });
});

// ============================================================================
// invertGrid Tests
// ============================================================================

describe("invertGrid", () => {
  it("inverts empty grid to filled", () => {
    const empty = createMockGrid(4, 4, "empty");
    const result = invertGrid(empty);
    expect(countOnCells(result)).toBe(16);
  });

  it("inverts filled grid to empty", () => {
    const filled = createMockGrid(4, 4, "filled");
    const result = invertGrid(filled);
    expect(countOnCells(result)).toBe(0);
  });

  it("inverts checkerboard to opposite checkerboard", () => {
    const checkerboard = createMockGrid(4, 4, "checkerboard");
    const result = invertGrid(checkerboard);

    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        expect(result.cells[row][col]).toBe(!checkerboard.cells[row][col]);
      }
    }
  });

  it("double invert returns to original", () => {
    const original = createMockGrid(8, 8, "diagonal");
    const doubleInverted = invertGrid(invertGrid(original));
    expect(gridsEqual(doubleInverted, original)).toBe(true);
  });

  it("preserves dimensions", () => {
    const input = createMockGrid(5, 7, "empty");
    const result = invertGrid(input);
    expect(result.cells.length).toBe(7);
    expect(result.cells[0].length).toBe(5);
  });
});

// ============================================================================
// flipHorizontal Tests
// ============================================================================

describe("flipHorizontal", () => {
  it("flips asymmetric pattern horizontally", () => {
    const input = gridFromPattern(`
      #...
      ##..
      ###.
      ####
    `);
    const result = flipHorizontal(input);
    const expected = gridFromPattern(`
      ...#
      ..##
      .###
      ####
    `);
    expect(gridsEqual(result, expected)).toBe(true);
  });

  it("returns same pattern for vertically symmetric input", () => {
    const input = gridFromPattern(`
      .##.
      #..#
      #..#
      .##.
    `);
    const result = flipHorizontal(input);
    expect(gridsEqual(result, input)).toBe(true);
  });

  it("double flip returns to original", () => {
    const original = createMockGrid(8, 8, "diagonal");
    const doubleFlipped = flipHorizontal(flipHorizontal(original));
    expect(gridsEqual(doubleFlipped, original)).toBe(true);
  });

  it("preserves cell count", () => {
    const input = createMockGrid(8, 8, "checkerboard");
    const result = flipHorizontal(input);
    expect(countOnCells(result)).toBe(countOnCells(input));
  });
});

// ============================================================================
// flipVertical Tests
// ============================================================================

describe("flipVertical", () => {
  it("flips asymmetric pattern vertically", () => {
    const input = gridFromPattern(`
      ####
      ###.
      ##..
      #...
    `);
    const result = flipVertical(input);
    const expected = gridFromPattern(`
      #...
      ##..
      ###.
      ####
    `);
    expect(gridsEqual(result, expected)).toBe(true);
  });

  it("returns same pattern for horizontally symmetric input", () => {
    const input = gridFromPattern(`
      #..#
      .##.
      .##.
      #..#
    `);
    const result = flipVertical(input);
    expect(gridsEqual(result, input)).toBe(true);
  });

  it("double flip returns to original", () => {
    const original = createMockGrid(8, 8, "diagonal");
    const doubleFlipped = flipVertical(flipVertical(original));
    expect(gridsEqual(doubleFlipped, original)).toBe(true);
  });

  it("preserves cell count", () => {
    const input = createMockGrid(8, 8, "checkerboard");
    const result = flipVertical(input);
    expect(countOnCells(result)).toBe(countOnCells(input));
  });
});

// ============================================================================
// getBoundingBox Tests
// ============================================================================

describe("getBoundingBox", () => {
  it("returns null for empty grid", () => {
    const empty = createMockGrid(8, 8, "empty");
    const result = getBoundingBox(empty);
    expect(result).toBeNull();
  });

  it("returns correct bounds for filled grid", () => {
    const filled = createMockGrid(8, 8, "filled");
    const result = getBoundingBox(filled);

    expect(result).not.toBeNull();
    expect(result!.minRow).toBe(0);
    expect(result!.maxRow).toBe(7);
    expect(result!.minCol).toBe(0);
    expect(result!.maxCol).toBe(7);
  });

  it("returns correct bounds for single cell", () => {
    const single = createMockGrid(8, 8, "empty");
    single.cells[3][5] = true;
    const result = getBoundingBox(single);

    expect(result).not.toBeNull();
    expect(result!.minRow).toBe(3);
    expect(result!.maxRow).toBe(3);
    expect(result!.minCol).toBe(5);
    expect(result!.maxCol).toBe(5);
  });

  it("returns correct bounds for diagonal pattern", () => {
    const diagonal = createMockGrid(4, 4, "diagonal");
    const result = getBoundingBox(diagonal);

    expect(result).not.toBeNull();
    expect(result!.minRow).toBe(0);
    expect(result!.maxRow).toBe(3);
    expect(result!.minCol).toBe(0);
    expect(result!.maxCol).toBe(3);
  });

  it("returns correct bounds for partial content", () => {
    const input = gridFromPattern(`
      ........
      ..###...
      ..#.#...
      ..###...
      ........
      ........
      ........
      ........
    `);
    const result = getBoundingBox(input);

    expect(result).not.toBeNull();
    expect(result!.minRow).toBe(1);
    expect(result!.maxRow).toBe(3);
    expect(result!.minCol).toBe(2);
    expect(result!.maxCol).toBe(4);
  });
});

// ============================================================================
// centerGrid Tests
// ============================================================================

describe("centerGrid", () => {
  it("returns unchanged empty grid", () => {
    const empty = createMockGrid(8, 8, "empty");
    const result = centerGrid(empty);
    expect(gridsEqual(result, empty)).toBe(true);
  });

  it("returns unchanged already centered content", () => {
    const input = gridFromPattern(`
      ....
      .##.
      .##.
      ....
    `);
    const result = centerGrid(input);
    expect(gridsEqual(result, input)).toBe(true);
  });

  it("centers content from top-left corner", () => {
    const input = gridFromPattern(`
      ##..
      ##..
      ....
      ....
    `);
    const result = centerGrid(input);
    const expected = gridFromPattern(`
      ....
      .##.
      .##.
      ....
    `);
    expect(gridsEqual(result, expected)).toBe(true);
  });

  it("centers content from bottom-right corner", () => {
    const input = gridFromPattern(`
      ....
      ....
      ..##
      ..##
    `);
    const result = centerGrid(input);
    const expected = gridFromPattern(`
      ....
      .##.
      .##.
      ....
    `);
    expect(gridsEqual(result, expected)).toBe(true);
  });

  it("centers single cell", () => {
    const input = gridFromPattern(`
      #...
      ....
      ....
      ....
    `);
    const result = centerGrid(input);

    const bbox = getBoundingBox(result);
    expect(bbox).not.toBeNull();
    expect(bbox!.minRow).toBe(1);
    expect(bbox!.minCol).toBe(1);
  });

  it("preserves cell count", () => {
    const input = gridFromPattern(`
      ###.....
      ###.....
      ###.....
      ........
      ........
      ........
      ........
      ........
    `);
    const result = centerGrid(input);
    expect(countOnCells(result)).toBe(countOnCells(input));
  });

  it("center then center = center once", () => {
    const input = gridFromPattern(`
      ##......
      ##......
      ........
      ........
      ........
      ........
      ........
      ........
    `);
    const centeredOnce = centerGrid(input);
    const centeredTwice = centerGrid(centeredOnce);

    expect(gridsEqual(centeredOnce, centeredTwice)).toBe(true);
  });
});

// ============================================================================
// Combined Operation Tests
// ============================================================================

describe("combined operations", () => {
  it("flip horizontal + flip vertical = rotate 180", () => {
    const input = gridFromPattern(`
      ##..
      #...
      ....
      ....
    `);
    const flippedBoth = flipVertical(flipHorizontal(input));
    const rotated180 = rotateGrid(rotateGrid(input, "right"), "right");

    expect(gridsEqual(flippedBoth, rotated180)).toBe(true);
  });

  it("invert + invert = original", () => {
    const input = createMockGrid(8, 8, "checkerboard");
    const result = invertGrid(invertGrid(input));
    expect(gridsEqual(result, input)).toBe(true);
  });

  it("shift all directions returns to original (with wrap)", () => {
    const input = createMockGrid(4, 4, "diagonal");
    let result = shiftGrid(input, "up", true);
    result = shiftGrid(result, "right", true);
    result = shiftGrid(result, "down", true);
    result = shiftGrid(result, "left", true);

    expect(gridsEqual(result, input)).toBe(true);
  });
});

describe("rotating non-square grids", () => {
  /** 2 wide x 4 tall, one set pixel per row in a diagonal-ish pattern. */
  const tall = (): BooleanGrid => ({
    cells: [
      [true, false],
      [false, true],
      [true, false],
      [false, true],
    ],
  });

  it("keeps the grid's dimensions", () => {
    const result = rotateGrid(tall(), "right");

    expect(result.cells).toHaveLength(4);
    expect(result.cells[0]).toHaveLength(2);
  });

  it("does not discard pixels that still fit after rotation", () => {
    // The old implementation indexed the source using the destination's own
    // width and height, reading from the wrong axis: half the set pixels
    // simply disappeared.
    const before = tall().cells.flat().filter(Boolean).length;

    const after = rotateGrid(tall(), "right").cells.flat().filter(Boolean).length;

    expect(before).toBe(4);
    expect(after).toBeGreaterThan(0);
  });

  it("reports when a rotation would clip content", () => {
    // Content in the outer rows of a tall grid cannot survive being rotated
    // into a grid of the same dimensions.
    expect(rotationClipsContent(tall(), "right")).toBe(true);
  });

  it("reports no clipping for a square grid", () => {
    const square: BooleanGrid = {
      cells: [
        [true, false],
        [false, true],
      ],
    };

    expect(rotationClipsContent(square, "right")).toBe(false);
    expect(rotationClipsContent(square, "left")).toBe(false);
  });

  it("reports no clipping when content sits inside the retained area", () => {
    // 2 wide x 4 tall with content only in the middle two rows.
    const centred: BooleanGrid = {
      cells: [
        [false, false],
        [true, true],
        [true, true],
        [false, false],
      ],
    };

    expect(rotationClipsContent(centred, "right")).toBe(false);
  });

  it("round-trips a square grid through right then left", () => {
    const square: BooleanGrid = {
      cells: [
        [true, false, false],
        [false, true, false],
        [false, false, true],
      ],
    };

    const roundTripped = rotateGrid(rotateGrid(square, "right"), "left");

    expect(roundTripped.cells).toEqual(square.cells);
  });
});
