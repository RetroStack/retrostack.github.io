/**
 * Grid Cell Operations Tests
 *
 * Tests for cell-level operations and batch transforms.
 */

import {
  toggleCell,
  setCell,
  getCellState,
  batchTransform,
  batchToggleCell,
} from "../cells";
import { invertGrid, flipHorizontal } from "../transforms";
import type { BooleanGrid } from "../types";

// ============================================================================
// Helper Functions
// ============================================================================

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
// toggleCell Tests
// ============================================================================

describe("toggleCell", () => {
  it("toggles off cell to on", () => {
    const empty = createMockGrid(4, 4, "empty");
    const result = toggleCell(empty, 1, 2);
    expect(result.cells[1][2]).toBe(true);
    expect(countOnCells(result)).toBe(1);
  });

  it("toggles on cell to off", () => {
    const filled = createMockGrid(4, 4, "filled");
    const result = toggleCell(filled, 1, 2);
    expect(result.cells[1][2]).toBe(false);
    expect(countOnCells(result)).toBe(15);
  });

  it("does not modify other cells", () => {
    const input = createMockGrid(4, 4, "checkerboard");
    const result = toggleCell(input, 0, 0);

    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        if (row === 0 && col === 0) {
          expect(result.cells[row][col]).toBe(!input.cells[row][col]);
        } else {
          expect(result.cells[row][col]).toBe(input.cells[row][col]);
        }
      }
    }
  });

  it("handles corner cells", () => {
    const empty = createMockGrid(4, 4, "empty");

    const topLeft = toggleCell(empty, 0, 0);
    expect(topLeft.cells[0][0]).toBe(true);

    const topRight = toggleCell(empty, 0, 3);
    expect(topRight.cells[0][3]).toBe(true);

    const bottomLeft = toggleCell(empty, 3, 0);
    expect(bottomLeft.cells[3][0]).toBe(true);

    const bottomRight = toggleCell(empty, 3, 3);
    expect(bottomRight.cells[3][3]).toBe(true);
  });

  it("double toggle returns to original", () => {
    const input = createMockGrid(4, 4, "diagonal");
    const doubleToggled = toggleCell(toggleCell(input, 1, 1), 1, 1);
    expect(gridsEqual(doubleToggled, input)).toBe(true);
  });

  it("handles out of bounds gracefully by not modifying", () => {
    const input = createMockGrid(4, 4, "empty");
    // These coordinates are out of bounds - the function should handle gracefully
    const result = toggleCell(input, 10, 10);
    // Since we're mapping over existing rows/cols, out of bounds won't change anything
    expect(gridsEqual(result, input)).toBe(true);
  });
});

// ============================================================================
// setCell Tests
// ============================================================================

describe("setCell", () => {
  it("sets off cell to on", () => {
    const empty = createMockGrid(4, 4, "empty");
    const result = setCell(empty, 1, 2, true);
    expect(result.cells[1][2]).toBe(true);
  });

  it("sets on cell to off", () => {
    const filled = createMockGrid(4, 4, "filled");
    const result = setCell(filled, 1, 2, false);
    expect(result.cells[1][2]).toBe(false);
  });

  it("no-op when setting same value (off to off)", () => {
    const empty = createMockGrid(4, 4, "empty");
    const result = setCell(empty, 1, 2, false);
    expect(gridsEqual(result, empty)).toBe(true);
  });

  it("no-op when setting same value (on to on)", () => {
    const filled = createMockGrid(4, 4, "filled");
    const result = setCell(filled, 1, 2, true);
    expect(gridsEqual(result, filled)).toBe(true);
  });

  it("does not modify other cells", () => {
    const input = createMockGrid(4, 4, "checkerboard");
    const result = setCell(input, 0, 0, false);

    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        if (row === 0 && col === 0) {
          expect(result.cells[row][col]).toBe(false);
        } else {
          expect(result.cells[row][col]).toBe(input.cells[row][col]);
        }
      }
    }
  });

  it("handles out of bounds gracefully", () => {
    const input = createMockGrid(4, 4, "empty");
    const result = setCell(input, 10, 10, true);
    expect(gridsEqual(result, input)).toBe(true);
  });
});

// ============================================================================
// getCellState Tests
// ============================================================================

describe("getCellState", () => {
  it("returns same-off for empty selection", () => {
    const grids = [createMockGrid(4, 4, "filled")];
    const indices = new Set<number>();

    const result = getCellState(grids, indices, 0, 0);
    expect(result).toBe("same-off");
  });

  it("returns same-on when all selected grids have cell on", () => {
    const grids = [
      createMockGrid(4, 4, "filled"),
      createMockGrid(4, 4, "filled"),
    ];
    const indices = new Set([0, 1]);

    const result = getCellState(grids, indices, 0, 0);
    expect(result).toBe("same-on");
  });

  it("returns same-off when all selected grids have cell off", () => {
    const grids = [
      createMockGrid(4, 4, "empty"),
      createMockGrid(4, 4, "empty"),
    ];
    const indices = new Set([0, 1]);

    const result = getCellState(grids, indices, 0, 0);
    expect(result).toBe("same-off");
  });

  it("returns mixed when selected grids have different cell values", () => {
    const grids = [
      createMockGrid(4, 4, "filled"),
      createMockGrid(4, 4, "empty"),
    ];
    const indices = new Set([0, 1]);

    const result = getCellState(grids, indices, 0, 0);
    expect(result).toBe("mixed");
  });

  it("only considers selected grids", () => {
    const grids = [
      createMockGrid(4, 4, "filled"),
      createMockGrid(4, 4, "empty"),
      createMockGrid(4, 4, "filled"),
    ];
    // Only select grids 0 and 2 (both filled)
    const indices = new Set([0, 2]);

    const result = getCellState(grids, indices, 0, 0);
    expect(result).toBe("same-on");
  });

  it("handles checkerboard pattern correctly", () => {
    const grids = [
      createMockGrid(4, 4, "checkerboard"),
      createMockGrid(4, 4, "checkerboard"),
    ];
    const indices = new Set([0, 1]);

    // Position (0,0) should be on in checkerboard
    expect(getCellState(grids, indices, 0, 0)).toBe("same-on");
    // Position (0,1) should be off in checkerboard
    expect(getCellState(grids, indices, 0, 1)).toBe("same-off");
  });

  it("handles single grid selection", () => {
    const grids = [createMockGrid(4, 4, "diagonal")];
    const indices = new Set([0]);

    // Diagonal has on cells at (0,0), (1,1), etc.
    expect(getCellState(grids, indices, 0, 0)).toBe("same-on");
    expect(getCellState(grids, indices, 0, 1)).toBe("same-off");
  });
});

// ============================================================================
// batchTransform Tests
// ============================================================================

describe("batchTransform", () => {
  it("transforms only selected grids", () => {
    const grids = [
      createMockGrid(4, 4, "empty"),
      createMockGrid(4, 4, "empty"),
      createMockGrid(4, 4, "empty"),
    ];
    const indices = new Set([0, 2]);

    const result = batchTransform(grids, indices, invertGrid);

    // Grids 0 and 2 should be inverted (filled)
    expect(countOnCells(result[0])).toBe(16);
    expect(countOnCells(result[2])).toBe(16);
    // Grid 1 should remain empty
    expect(countOnCells(result[1])).toBe(0);
  });

  it("leaves unselected grids unchanged", () => {
    const grids = [
      createMockGrid(4, 4, "diagonal"),
      createMockGrid(4, 4, "checkerboard"),
      createMockGrid(4, 4, "filled"),
    ];
    const indices = new Set([1]);

    const result = batchTransform(grids, indices, flipHorizontal);

    // Grid 0 should be unchanged
    expect(gridsEqual(result[0], grids[0])).toBe(true);
    // Grid 1 should be flipped
    expect(gridsEqual(result[1], grids[1])).toBe(false);
    // Grid 2 should be unchanged (flip of filled is same)
    expect(gridsEqual(result[2], grids[2])).toBe(true);
  });

  it("handles empty selection set", () => {
    const grids = [
      createMockGrid(4, 4, "empty"),
      createMockGrid(4, 4, "filled"),
    ];
    const indices = new Set<number>();

    const result = batchTransform(grids, indices, invertGrid);

    expect(gridsEqual(result[0], grids[0])).toBe(true);
    expect(gridsEqual(result[1], grids[1])).toBe(true);
  });

  it("handles all grids selected", () => {
    const grids = [
      createMockGrid(4, 4, "empty"),
      createMockGrid(4, 4, "empty"),
    ];
    const indices = new Set([0, 1]);

    const result = batchTransform(grids, indices, invertGrid);

    expect(countOnCells(result[0])).toBe(16);
    expect(countOnCells(result[1])).toBe(16);
  });

  it("works with complex transforms", () => {
    const grids = [
      createMockGrid(4, 4, "diagonal"),
      createMockGrid(4, 4, "diagonal"),
    ];
    const indices = new Set([0]);

    const result = batchTransform(grids, indices, flipHorizontal);

    expect(gridsEqual(result[0], grids[0])).toBe(false);
    expect(gridsEqual(result[1], grids[1])).toBe(true);
  });
});

// ============================================================================
// batchToggleCell Tests
// ============================================================================

describe("batchToggleCell", () => {
  it("turns on cells when state is same-off", () => {
    const grids = [
      createMockGrid(4, 4, "empty"),
      createMockGrid(4, 4, "empty"),
    ];
    const indices = new Set([0, 1]);

    const result = batchToggleCell(grids, indices, 0, 0);

    expect(result[0].cells[0][0]).toBe(true);
    expect(result[1].cells[0][0]).toBe(true);
  });

  it("turns off cells when state is same-on", () => {
    const grids = [
      createMockGrid(4, 4, "filled"),
      createMockGrid(4, 4, "filled"),
    ];
    const indices = new Set([0, 1]);

    const result = batchToggleCell(grids, indices, 0, 0);

    expect(result[0].cells[0][0]).toBe(false);
    expect(result[1].cells[0][0]).toBe(false);
  });

  it("turns on cells when state is mixed", () => {
    const grids = [
      createMockGrid(4, 4, "filled"),
      createMockGrid(4, 4, "empty"),
    ];
    const indices = new Set([0, 1]);

    const result = batchToggleCell(grids, indices, 0, 0);

    // Mixed state should turn all on
    expect(result[0].cells[0][0]).toBe(true);
    expect(result[1].cells[0][0]).toBe(true);
  });

  it("does not modify unselected grids", () => {
    const grids = [
      createMockGrid(4, 4, "empty"),
      createMockGrid(4, 4, "filled"),
      createMockGrid(4, 4, "empty"),
    ];
    const indices = new Set([0, 2]);

    const result = batchToggleCell(grids, indices, 0, 0);

    // Grid 1 should be unchanged
    expect(gridsEqual(result[1], grids[1])).toBe(true);
  });
});
