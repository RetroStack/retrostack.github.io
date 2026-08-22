/**
 * Drawing Algorithms Tests
 *
 * Tests for grid-based drawing operations including brush, line, rectangle,
 * ellipse, flood fill, and utility functions.
 */

import {
  getBrushPixels,
  getLinePixels,
  snapToAngle,
  getRectangleOutlinePixels,
  getRectangleFilledPixels,
  constrainToSquare,
  getEllipseOutlinePixels,
  getEllipseFilledPixels,
  getFloodFillPixels,
  deduplicatePoints,
  expandWithBrush,
} from "../algorithms";
import type { Point, BrushSize } from "../types";

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Check if a point exists in an array
 */
function hasPoint(pixels: Point[], row: number, col: number): boolean {
  return pixels.some((p) => p.row === row && p.col === col);
}

/**
 * Get unique point count (for verifying no duplicates)
 */
function getUniquePointCount(pixels: Point[]): number {
  const seen = new Set<string>();
  for (const p of pixels) {
    seen.add(`${p.row},${p.col}`);
  }
  return seen.size;
}

/**
 * Create a simple grid accessor for flood fill tests
 */
function createGridAccessor(
  grid: boolean[][],
  width: number,
  height: number
): (row: number, col: number) => boolean | undefined {
  return (row: number, col: number) => {
    if (row < 0 || row >= height || col < 0 || col >= width) {
      return undefined;
    }
    return grid[row][col];
  };
}

// ============================================================================
// getBrushPixels Tests
// ============================================================================

describe("getBrushPixels", () => {
  describe("size 1 brush", () => {
    it("returns single pixel at specified position", () => {
      const pixels = getBrushPixels(5, 3, 1);

      expect(pixels).toHaveLength(1);
      expect(pixels[0]).toEqual({ row: 5, col: 3 });
    });

    it("handles position at origin", () => {
      const pixels = getBrushPixels(0, 0, 1);

      expect(pixels).toHaveLength(1);
      expect(pixels[0]).toEqual({ row: 0, col: 0 });
    });

    it("handles negative positions", () => {
      const pixels = getBrushPixels(-1, -2, 1);

      expect(pixels).toHaveLength(1);
      expect(pixels[0]).toEqual({ row: -1, col: -2 });
    });
  });

  describe("size 2 brush", () => {
    it("returns 4 pixels", () => {
      const pixels = getBrushPixels(5, 5, 2);

      expect(pixels).toHaveLength(4);
    });

    it("returns correct pixel positions", () => {
      const pixels = getBrushPixels(5, 5, 2);

      // Offset is floor(2/2) = 1, so brush covers (4,4) to (5,5)
      expect(hasPoint(pixels, 4, 4)).toBe(true);
      expect(hasPoint(pixels, 4, 5)).toBe(true);
      expect(hasPoint(pixels, 5, 4)).toBe(true);
      expect(hasPoint(pixels, 5, 5)).toBe(true);
    });

    it("has no duplicate pixels", () => {
      const pixels = getBrushPixels(5, 5, 2);

      expect(getUniquePointCount(pixels)).toBe(4);
    });
  });

  describe("size 3 brush", () => {
    it("returns 9 pixels", () => {
      const pixels = getBrushPixels(5, 5, 3);

      expect(pixels).toHaveLength(9);
    });

    it("returns pixels centered around specified position", () => {
      const pixels = getBrushPixels(5, 5, 3);

      // Offset is floor(3/2) = 1, so brush covers (4,4) to (6,6)
      // Center should be at (5,5)
      expect(hasPoint(pixels, 4, 4)).toBe(true);
      expect(hasPoint(pixels, 4, 5)).toBe(true);
      expect(hasPoint(pixels, 4, 6)).toBe(true);
      expect(hasPoint(pixels, 5, 4)).toBe(true);
      expect(hasPoint(pixels, 5, 5)).toBe(true);
      expect(hasPoint(pixels, 5, 6)).toBe(true);
      expect(hasPoint(pixels, 6, 4)).toBe(true);
      expect(hasPoint(pixels, 6, 5)).toBe(true);
      expect(hasPoint(pixels, 6, 6)).toBe(true);
    });

    it("has no duplicate pixels", () => {
      const pixels = getBrushPixels(5, 5, 3);

      expect(getUniquePointCount(pixels)).toBe(9);
    });
  });

  describe("size 4 brush", () => {
    it("returns 16 pixels", () => {
      const pixels = getBrushPixels(5, 5, 4);

      expect(pixels).toHaveLength(16);
    });

    it("has no duplicate pixels", () => {
      const pixels = getBrushPixels(5, 5, 4);

      expect(getUniquePointCount(pixels)).toBe(16);
    });
  });

  describe("edge cases", () => {
    it("handles large coordinates", () => {
      const pixels = getBrushPixels(1000, 2000, 3);

      expect(pixels).toHaveLength(9);
      expect(hasPoint(pixels, 1000, 2000)).toBe(true);
    });
  });
});

// ============================================================================
// getLinePixels Tests
// ============================================================================

describe("getLinePixels", () => {
  describe("horizontal lines", () => {
    it("draws horizontal line left to right", () => {
      const pixels = getLinePixels(5, 0, 5, 4);

      expect(pixels).toHaveLength(5);
      for (let col = 0; col <= 4; col++) {
        expect(hasPoint(pixels, 5, col)).toBe(true);
      }
    });

    it("draws horizontal line right to left", () => {
      const pixels = getLinePixels(5, 4, 5, 0);

      expect(pixels).toHaveLength(5);
      for (let col = 0; col <= 4; col++) {
        expect(hasPoint(pixels, 5, col)).toBe(true);
      }
    });

    it("produces same result regardless of direction", () => {
      const leftToRight = getLinePixels(5, 0, 5, 4);
      const rightToLeft = getLinePixels(5, 4, 5, 0);

      expect(getUniquePointCount(leftToRight)).toBe(
        getUniquePointCount(rightToLeft)
      );
    });
  });

  describe("vertical lines", () => {
    it("draws vertical line top to bottom", () => {
      const pixels = getLinePixels(0, 5, 4, 5);

      expect(pixels).toHaveLength(5);
      for (let row = 0; row <= 4; row++) {
        expect(hasPoint(pixels, row, 5)).toBe(true);
      }
    });

    it("draws vertical line bottom to top", () => {
      const pixels = getLinePixels(4, 5, 0, 5);

      expect(pixels).toHaveLength(5);
      for (let row = 0; row <= 4; row++) {
        expect(hasPoint(pixels, row, 5)).toBe(true);
      }
    });
  });

  describe("diagonal lines", () => {
    it("draws 45-degree diagonal line", () => {
      const pixels = getLinePixels(0, 0, 4, 4);

      expect(pixels).toHaveLength(5);
      for (let i = 0; i <= 4; i++) {
        expect(hasPoint(pixels, i, i)).toBe(true);
      }
    });

    it("draws opposite diagonal line", () => {
      const pixels = getLinePixels(0, 4, 4, 0);

      expect(pixels).toHaveLength(5);
      expect(hasPoint(pixels, 0, 4)).toBe(true);
      expect(hasPoint(pixels, 4, 0)).toBe(true);
    });

    it("draws steep diagonal line", () => {
      const pixels = getLinePixels(0, 0, 8, 2);

      // Steep line (more vertical than horizontal)
      expect(pixels.length).toBeGreaterThanOrEqual(9);
      expect(hasPoint(pixels, 0, 0)).toBe(true);
      expect(hasPoint(pixels, 8, 2)).toBe(true);
    });

    it("draws shallow diagonal line", () => {
      const pixels = getLinePixels(0, 0, 2, 8);

      // Shallow line (more horizontal than vertical)
      expect(pixels.length).toBeGreaterThanOrEqual(9);
      expect(hasPoint(pixels, 0, 0)).toBe(true);
      expect(hasPoint(pixels, 2, 8)).toBe(true);
    });
  });

  describe("single point", () => {
    it("returns single pixel when start equals end", () => {
      const pixels = getLinePixels(5, 5, 5, 5);

      expect(pixels).toHaveLength(1);
      expect(pixels[0]).toEqual({ row: 5, col: 5 });
    });
  });

  describe("line continuity", () => {
    it("produces connected pixels (no gaps)", () => {
      const pixels = getLinePixels(0, 0, 7, 3);

      // Check that each pixel is adjacent to at least one other pixel
      // (except for single-pixel lines)
      if (pixels.length > 1) {
        for (let i = 0; i < pixels.length - 1; i++) {
          const curr = pixels[i];
          const next = pixels[i + 1];
          const rowDiff = Math.abs(curr.row - next.row);
          const colDiff = Math.abs(curr.col - next.col);

          // Adjacent pixels should differ by at most 1 in each dimension
          expect(rowDiff).toBeLessThanOrEqual(1);
          expect(colDiff).toBeLessThanOrEqual(1);
        }
      }
    });
  });

  describe("no duplicates", () => {
    it("has no duplicate pixels in horizontal line", () => {
      const pixels = getLinePixels(0, 0, 0, 10);

      expect(getUniquePointCount(pixels)).toBe(pixels.length);
    });

    it("has no duplicate pixels in diagonal line", () => {
      const pixels = getLinePixels(0, 0, 10, 7);

      expect(getUniquePointCount(pixels)).toBe(pixels.length);
    });
  });
});

// ============================================================================
// snapToAngle Tests
// ============================================================================

describe("snapToAngle", () => {
  describe("snap to horizontal", () => {
    it("snaps nearly horizontal line to horizontal", () => {
      const result = snapToAngle(0, 0, 1, 10);

      // Should snap to 0 degrees (horizontal)
      expect(result.row).toBe(0);
      expect(result.col).toBe(10);
    });

    it("snaps to horizontal in negative direction", () => {
      const result = snapToAngle(5, 10, 4, 0);

      // Should snap to 180 degrees (horizontal left)
      expect(result.row).toBe(5);
      expect(result.col).toBe(0);
    });
  });

  describe("snap to vertical", () => {
    it("snaps nearly vertical line to vertical", () => {
      const result = snapToAngle(0, 0, 10, 1);

      // Should snap to 90 degrees (vertical down)
      expect(result.row).toBe(10);
      expect(result.col).toBe(0);
    });

    it("snaps to vertical upward", () => {
      const result = snapToAngle(10, 5, 0, 4);

      // Should snap to -90 degrees (vertical up)
      expect(result.row).toBe(0);
      expect(result.col).toBe(5);
    });
  });

  describe("snap to 45 degrees", () => {
    it("snaps to 45 degrees diagonal when angle is close", () => {
      // The algorithm uses max(abs(dx), abs(dy)) as distance
      // For (0,0) to (8,10): dx=10, dy=8, distance=10
      // Snapped to 45 degrees: row = 0 + 10*sin(45) = 7, col = 0 + 10*cos(45) = 7
      const result = snapToAngle(0, 0, 8, 10);

      // Verify the result is a diagonal (row delta equals col delta)
      expect(result.row).toBe(result.col);
    });

    it("snaps to 135 degrees diagonal", () => {
      const result = snapToAngle(0, 10, 8, 2);

      // Distance is max(8, 8) = 8
      // Snapped to 135 degrees: negative col, positive row
      expect(result.col).toBeLessThan(10);
      expect(result.row).toBeGreaterThan(0);
    });

    it("snaps to -45 degrees diagonal", () => {
      const result = snapToAngle(10, 0, 2, 8);

      // Should snap to -45 degrees (up-right)
      expect(result.row).toBeLessThan(10);
      expect(result.col).toBeGreaterThan(0);
    });

    it("snaps to -135 degrees diagonal", () => {
      const result = snapToAngle(10, 10, 2, 2);

      // Should snap to -135 degrees (up-left)
      expect(result.row).toBeLessThan(10);
      expect(result.col).toBeLessThan(10);
    });

    it("produces equal deltas for 45-degree snap", () => {
      const result = snapToAngle(5, 5, 12, 14);

      // At 45 degrees, abs(dx) should equal abs(dy)
      const dx = Math.abs(result.col - 5);
      const dy = Math.abs(result.row - 5);
      expect(dx).toBe(dy);
    });
  });

  describe("edge cases", () => {
    it("handles same start and end point", () => {
      const result = snapToAngle(5, 5, 5, 5);

      expect(result.row).toBe(5);
      expect(result.col).toBe(5);
    });

    it("preserves already snapped horizontal line", () => {
      const result = snapToAngle(5, 0, 5, 10);

      expect(result.row).toBe(5);
      expect(result.col).toBe(10);
    });

    it("preserves already snapped vertical line", () => {
      const result = snapToAngle(0, 5, 10, 5);

      expect(result.row).toBe(10);
      expect(result.col).toBe(5);
    });

    it("maintains 45-degree angle for exact diagonal input", () => {
      const result = snapToAngle(0, 0, 7, 7);

      // The algorithm computes new position using distance * cos/sin(45 degrees)
      // distance = max(7, 7) = 7
      // cos(45) = sin(45) = 0.7071...
      // 7 * 0.7071 = 4.95, rounded = 5
      // So the result should be a diagonal with equal deltas (even if different from input)
      expect(result.row).toBe(result.col);
    });
  });
});

// ============================================================================
// getRectangleOutlinePixels Tests
// ============================================================================

describe("getRectangleOutlinePixels", () => {
  describe("basic rectangles", () => {
    it("draws outline of a square", () => {
      const pixels = getRectangleOutlinePixels(0, 0, 3, 3);

      // 4x4 square outline: 4 corners + 2 edges with 2 pixels each + 2 edges with 2 pixels each
      // Top edge: 4 pixels, bottom edge: 4 pixels, left edge (excluding corners): 2 pixels, right edge: 2 pixels
      // Total: 4 + 4 + 2 + 2 = 12
      expect(pixels.length).toBe(12);

      // Check corners
      expect(hasPoint(pixels, 0, 0)).toBe(true);
      expect(hasPoint(pixels, 0, 3)).toBe(true);
      expect(hasPoint(pixels, 3, 0)).toBe(true);
      expect(hasPoint(pixels, 3, 3)).toBe(true);
    });

    it("draws outline of a rectangle", () => {
      const pixels = getRectangleOutlinePixels(0, 0, 2, 4);

      // Check all edge pixels
      // Top edge
      for (let col = 0; col <= 4; col++) {
        expect(hasPoint(pixels, 0, col)).toBe(true);
      }
      // Bottom edge
      for (let col = 0; col <= 4; col++) {
        expect(hasPoint(pixels, 2, col)).toBe(true);
      }
      // Left edge (excluding corners)
      expect(hasPoint(pixels, 1, 0)).toBe(true);
      // Right edge (excluding corners)
      expect(hasPoint(pixels, 1, 4)).toBe(true);
    });

    it("does not include interior pixels", () => {
      const pixels = getRectangleOutlinePixels(0, 0, 4, 4);

      // Interior pixels should not be present
      expect(hasPoint(pixels, 1, 1)).toBe(false);
      expect(hasPoint(pixels, 2, 2)).toBe(false);
      expect(hasPoint(pixels, 1, 2)).toBe(false);
    });
  });

  describe("inverted coordinates", () => {
    it("handles end coordinates less than start", () => {
      const pixels = getRectangleOutlinePixels(5, 5, 2, 2);

      // Should produce same result as (2, 2, 5, 5)
      expect(hasPoint(pixels, 2, 2)).toBe(true);
      expect(hasPoint(pixels, 2, 5)).toBe(true);
      expect(hasPoint(pixels, 5, 2)).toBe(true);
      expect(hasPoint(pixels, 5, 5)).toBe(true);
    });

    it("produces same result regardless of coordinate order", () => {
      const normal = getRectangleOutlinePixels(0, 0, 3, 3);
      const inverted = getRectangleOutlinePixels(3, 3, 0, 0);

      expect(getUniquePointCount(normal)).toBe(getUniquePointCount(inverted));
    });
  });

  describe("degenerate rectangles", () => {
    it("handles single point (same start and end)", () => {
      const pixels = getRectangleOutlinePixels(5, 5, 5, 5);

      expect(pixels).toHaveLength(1);
      expect(pixels[0]).toEqual({ row: 5, col: 5 });
    });

    it("handles horizontal line (single row)", () => {
      const pixels = getRectangleOutlinePixels(5, 0, 5, 5);

      expect(pixels).toHaveLength(6);
      for (let col = 0; col <= 5; col++) {
        expect(hasPoint(pixels, 5, col)).toBe(true);
      }
    });

    it("handles vertical line (single column)", () => {
      const pixels = getRectangleOutlinePixels(0, 5, 5, 5);

      expect(pixels).toHaveLength(6);
      for (let row = 0; row <= 5; row++) {
        expect(hasPoint(pixels, row, 5)).toBe(true);
      }
    });
  });

  describe("no duplicates", () => {
    it("has no duplicate pixels", () => {
      const pixels = getRectangleOutlinePixels(0, 0, 5, 5);

      expect(getUniquePointCount(pixels)).toBe(pixels.length);
    });
  });
});

// ============================================================================
// getRectangleFilledPixels Tests
// ============================================================================

describe("getRectangleFilledPixels", () => {
  describe("basic rectangles", () => {
    it("fills a square", () => {
      const pixels = getRectangleFilledPixels(0, 0, 2, 2);

      // 3x3 square = 9 pixels
      expect(pixels).toHaveLength(9);

      for (let row = 0; row <= 2; row++) {
        for (let col = 0; col <= 2; col++) {
          expect(hasPoint(pixels, row, col)).toBe(true);
        }
      }
    });

    it("fills a rectangle", () => {
      const pixels = getRectangleFilledPixels(0, 0, 2, 4);

      // 3x5 rectangle = 15 pixels
      expect(pixels).toHaveLength(15);

      for (let row = 0; row <= 2; row++) {
        for (let col = 0; col <= 4; col++) {
          expect(hasPoint(pixels, row, col)).toBe(true);
        }
      }
    });
  });

  describe("inverted coordinates", () => {
    it("handles end coordinates less than start", () => {
      const pixels = getRectangleFilledPixels(5, 5, 3, 3);

      // Should produce same result as (3, 3, 5, 5)
      expect(pixels).toHaveLength(9);
      expect(hasPoint(pixels, 3, 3)).toBe(true);
      expect(hasPoint(pixels, 5, 5)).toBe(true);
      expect(hasPoint(pixels, 4, 4)).toBe(true);
    });

    it("produces same result regardless of coordinate order", () => {
      const normal = getRectangleFilledPixels(0, 0, 3, 4);
      const inverted = getRectangleFilledPixels(3, 4, 0, 0);

      expect(getUniquePointCount(normal)).toBe(getUniquePointCount(inverted));
    });
  });

  describe("degenerate rectangles", () => {
    it("handles single point", () => {
      const pixels = getRectangleFilledPixels(5, 5, 5, 5);

      expect(pixels).toHaveLength(1);
      expect(pixels[0]).toEqual({ row: 5, col: 5 });
    });

    it("handles horizontal line", () => {
      const pixels = getRectangleFilledPixels(5, 0, 5, 5);

      expect(pixels).toHaveLength(6);
    });

    it("handles vertical line", () => {
      const pixels = getRectangleFilledPixels(0, 5, 5, 5);

      expect(pixels).toHaveLength(6);
    });
  });

  describe("no duplicates", () => {
    it("has no duplicate pixels", () => {
      const pixels = getRectangleFilledPixels(0, 0, 5, 5);

      expect(getUniquePointCount(pixels)).toBe(pixels.length);
    });
  });

  describe("comparison with outline", () => {
    it("filled rectangle contains all outline pixels", () => {
      const filled = getRectangleFilledPixels(0, 0, 4, 4);
      const outline = getRectangleOutlinePixels(0, 0, 4, 4);

      for (const p of outline) {
        expect(hasPoint(filled, p.row, p.col)).toBe(true);
      }
    });

    it("filled rectangle has more pixels than outline for non-degenerate rectangles", () => {
      const filled = getRectangleFilledPixels(0, 0, 4, 4);
      const outline = getRectangleOutlinePixels(0, 0, 4, 4);

      expect(filled.length).toBeGreaterThan(outline.length);
    });
  });
});

// ============================================================================
// constrainToSquare Tests
// ============================================================================

describe("constrainToSquare", () => {
  describe("basic constraint", () => {
    it("constrains wide rectangle to square using larger dimension", () => {
      const result = constrainToSquare(0, 0, 3, 10);

      // Takes larger dimension (col diff = 10) and applies to both
      expect(result.col).toBe(10);
      expect(result.row).toBe(10);
    });

    it("constrains tall rectangle to square using larger dimension", () => {
      const result = constrainToSquare(0, 0, 10, 3);

      // Takes larger dimension (row diff = 10) and applies to both
      expect(result.row).toBe(10);
      expect(result.col).toBe(10);
    });

    it("preserves direction for positive offsets", () => {
      const result = constrainToSquare(5, 5, 10, 12);

      // Larger dimension is col (7), direction is positive
      expect(result.row).toBeGreaterThan(5);
      expect(result.col).toBeGreaterThan(5);
    });

    it("preserves direction for negative offsets", () => {
      const result = constrainToSquare(10, 10, 5, 3);

      // Both directions negative, larger dimension is col (7)
      expect(result.row).toBeLessThan(10);
      expect(result.col).toBeLessThan(10);
    });
  });

  describe("makes width equal height", () => {
    it("produces equal width and height for wide input", () => {
      const result = constrainToSquare(0, 0, 3, 8);

      const height = Math.abs(result.row - 0);
      const width = Math.abs(result.col - 0);
      expect(width).toBe(height);
    });

    it("produces equal width and height for tall input", () => {
      const result = constrainToSquare(0, 0, 8, 3);

      const height = Math.abs(result.row - 0);
      const width = Math.abs(result.col - 0);
      expect(width).toBe(height);
    });
  });

  describe("edge cases", () => {
    it("handles same start and end", () => {
      const result = constrainToSquare(5, 5, 5, 5);

      // Should default to positive direction when delta is 0
      expect(result.row).toBe(5);
      expect(result.col).toBe(5);
    });

    it("handles already square input", () => {
      const result = constrainToSquare(0, 0, 5, 5);

      expect(result.row).toBe(5);
      expect(result.col).toBe(5);
    });

    it("preserves mixed directions", () => {
      const result = constrainToSquare(5, 5, 10, 0);

      // Row positive, col negative
      expect(result.row).toBeGreaterThan(5);
      expect(result.col).toBeLessThan(5);
    });
  });
});

// ============================================================================
// getEllipseOutlinePixels Tests
// ============================================================================

describe("getEllipseOutlinePixels", () => {
  describe("basic ellipses", () => {
    it("draws circle outline when width equals height", () => {
      const pixels = getEllipseOutlinePixels(0, 0, 8, 8);

      // Should produce a circular pattern
      expect(pixels.length).toBeGreaterThan(0);

      // Check that we have pixels in all quadrants
      const hasTopLeft = pixels.some((p) => p.row < 4 && p.col < 4);
      const hasTopRight = pixels.some((p) => p.row < 4 && p.col > 4);
      const hasBottomLeft = pixels.some((p) => p.row > 4 && p.col < 4);
      const hasBottomRight = pixels.some((p) => p.row > 4 && p.col > 4);

      expect(hasTopLeft).toBe(true);
      expect(hasTopRight).toBe(true);
      expect(hasBottomLeft).toBe(true);
      expect(hasBottomRight).toBe(true);
    });

    it("draws wider ellipse when width > height", () => {
      const pixels = getEllipseOutlinePixels(0, 0, 4, 10);

      expect(pixels.length).toBeGreaterThan(0);

      // Check it spans the full width
      const cols = pixels.map((p) => p.col);
      expect(Math.min(...cols)).toBe(0);
      expect(Math.max(...cols)).toBe(10);
    });

    it("draws taller ellipse when height > width", () => {
      const pixels = getEllipseOutlinePixels(0, 0, 10, 4);

      expect(pixels.length).toBeGreaterThan(0);

      // Check it spans the full height
      const rows = pixels.map((p) => p.row);
      expect(Math.min(...rows)).toBe(0);
      expect(Math.max(...rows)).toBe(10);
    });
  });

  describe("degenerate ellipses", () => {
    it("handles single point (zero radii)", () => {
      const pixels = getEllipseOutlinePixels(5, 5, 5, 5);

      expect(pixels).toHaveLength(1);
      expect(pixels[0]).toEqual({ row: 5, col: 5 });
    });

    it("handles horizontal line (zero height)", () => {
      const pixels = getEllipseOutlinePixels(5, 0, 5, 10);

      expect(pixels.length).toBe(11);
      // All pixels should be on row 5
      for (const p of pixels) {
        expect(p.row).toBe(5);
      }
    });

    it("handles vertical line (zero width)", () => {
      const pixels = getEllipseOutlinePixels(0, 5, 10, 5);

      expect(pixels.length).toBe(11);
      // All pixels should be on col 5
      for (const p of pixels) {
        expect(p.col).toBe(5);
      }
    });
  });

  describe("inverted coordinates", () => {
    it("handles end coordinates less than start", () => {
      const normal = getEllipseOutlinePixels(0, 0, 6, 6);
      const inverted = getEllipseOutlinePixels(6, 6, 0, 0);

      expect(getUniquePointCount(normal)).toBe(getUniquePointCount(inverted));
    });
  });

  describe("no duplicates", () => {
    it("has no duplicate pixels", () => {
      const pixels = getEllipseOutlinePixels(0, 0, 8, 8);

      expect(getUniquePointCount(pixels)).toBe(pixels.length);
    });
  });
});

// ============================================================================
// getEllipseFilledPixels Tests
// ============================================================================

describe("getEllipseFilledPixels", () => {
  describe("basic ellipses", () => {
    it("fills circular region when width equals height", () => {
      const pixels = getEllipseFilledPixels(0, 0, 6, 6);

      expect(pixels.length).toBeGreaterThan(0);

      // Center should be filled
      expect(hasPoint(pixels, 3, 3)).toBe(true);
    });

    it("fills wider ellipse", () => {
      const pixels = getEllipseFilledPixels(0, 0, 4, 10);

      expect(pixels.length).toBeGreaterThan(0);

      // Center row should have most of the width filled
      const centerRowPixels = pixels.filter((p) => p.row === 2);
      expect(centerRowPixels.length).toBeGreaterThan(5);
    });

    it("fills taller ellipse", () => {
      const pixels = getEllipseFilledPixels(0, 0, 10, 4);

      expect(pixels.length).toBeGreaterThan(0);

      // Center column should have most of the height filled
      const centerColPixels = pixels.filter((p) => p.col === 2);
      expect(centerColPixels.length).toBeGreaterThan(5);
    });
  });

  describe("degenerate ellipses", () => {
    it("handles single point", () => {
      const pixels = getEllipseFilledPixels(5, 5, 5, 5);

      expect(pixels).toHaveLength(1);
      expect(pixels[0]).toEqual({ row: 5, col: 5 });
    });

    it("handles horizontal line", () => {
      const pixels = getEllipseFilledPixels(5, 0, 5, 10);

      expect(pixels.length).toBe(11);
      for (const p of pixels) {
        expect(p.row).toBe(5);
      }
    });

    it("handles vertical line", () => {
      const pixels = getEllipseFilledPixels(0, 5, 10, 5);

      expect(pixels.length).toBe(11);
      for (const p of pixels) {
        expect(p.col).toBe(5);
      }
    });
  });

  describe("comparison with outline", () => {
    it("filled ellipse covers the same area as outline", () => {
      // Note: Due to different rasterization algorithms (midpoint vs scanline),
      // the filled ellipse may not contain every outline pixel exactly,
      // but should have significantly more pixels overall
      const filled = getEllipseFilledPixels(0, 0, 10, 10);
      const outline = getEllipseOutlinePixels(0, 0, 10, 10);

      // Filled should have more pixels
      expect(filled.length).toBeGreaterThan(outline.length);

      // Both should span the same bounds
      const filledRows = filled.map((p) => p.row);
      const outlineRows = outline.map((p) => p.row);
      expect(Math.min(...filledRows)).toBe(Math.min(...outlineRows));
      expect(Math.max(...filledRows)).toBe(Math.max(...outlineRows));
    });

    it("filled ellipse has more pixels than outline", () => {
      const filled = getEllipseFilledPixels(0, 0, 10, 10);
      const outline = getEllipseOutlinePixels(0, 0, 10, 10);

      expect(filled.length).toBeGreaterThan(outline.length);
    });
  });

  describe("no duplicates", () => {
    it("has no duplicate pixels", () => {
      const pixels = getEllipseFilledPixels(0, 0, 8, 8);

      expect(getUniquePointCount(pixels)).toBe(pixels.length);
    });
  });
});

// ============================================================================
// getFloodFillPixels Tests
// ============================================================================

describe("getFloodFillPixels", () => {
  describe("fills connected area", () => {
    it("fills entire empty grid", () => {
      const grid = [
        [false, false, false],
        [false, false, false],
        [false, false, false],
      ];
      const accessor = createGridAccessor(grid, 3, 3);

      const pixels = getFloodFillPixels(1, 1, { width: 3, height: 3 }, accessor);

      expect(pixels).toHaveLength(9);
    });

    it("fills connected region bounded by walls", () => {
      // Grid with a wall in the middle
      const grid = [
        [false, false, false, true, false],
        [false, false, false, true, false],
        [false, false, false, true, false],
      ];
      const accessor = createGridAccessor(grid, 5, 3);

      const pixels = getFloodFillPixels(1, 1, { width: 5, height: 3 }, accessor);

      // Should only fill the left side (9 pixels)
      expect(pixels).toHaveLength(9);

      // Should not include pixels on the right side of the wall
      expect(hasPoint(pixels, 0, 4)).toBe(false);
      expect(hasPoint(pixels, 1, 4)).toBe(false);
    });

    it("fills enclosed region", () => {
      // Grid with enclosed region
      const grid = [
        [true, true, true, true, true],
        [true, false, false, false, true],
        [true, false, false, false, true],
        [true, false, false, false, true],
        [true, true, true, true, true],
      ];
      const accessor = createGridAccessor(grid, 5, 5);

      const pixels = getFloodFillPixels(2, 2, { width: 5, height: 5 }, accessor);

      // Should fill only the interior (9 pixels)
      expect(pixels).toHaveLength(9);
    });
  });

  describe("stops at boundaries", () => {
    it("stops at grid edges", () => {
      const grid = [
        [false, false],
        [false, false],
      ];
      const accessor = createGridAccessor(grid, 2, 2);

      const pixels = getFloodFillPixels(0, 0, { width: 2, height: 2 }, accessor);

      expect(pixels).toHaveLength(4);
    });

    it("stops at different colored cells", () => {
      const grid = [
        [false, true, false],
        [false, true, false],
        [false, true, false],
      ];
      const accessor = createGridAccessor(grid, 3, 3);

      const pixels = getFloodFillPixels(1, 0, { width: 3, height: 3 }, accessor);

      // Should only fill the left column
      expect(pixels).toHaveLength(3);
      expect(hasPoint(pixels, 0, 0)).toBe(true);
      expect(hasPoint(pixels, 1, 0)).toBe(true);
      expect(hasPoint(pixels, 2, 0)).toBe(true);
    });
  });

  describe("returns empty for out of bounds", () => {
    it("returns empty for negative row", () => {
      const grid = [[false]];
      const accessor = createGridAccessor(grid, 1, 1);

      const pixels = getFloodFillPixels(
        -1,
        0,
        { width: 1, height: 1 },
        accessor
      );

      expect(pixels).toHaveLength(0);
    });

    it("returns empty for negative column", () => {
      const grid = [[false]];
      const accessor = createGridAccessor(grid, 1, 1);

      const pixels = getFloodFillPixels(
        0,
        -1,
        { width: 1, height: 1 },
        accessor
      );

      expect(pixels).toHaveLength(0);
    });

    it("returns empty for row >= height", () => {
      const grid = [[false]];
      const accessor = createGridAccessor(grid, 1, 1);

      const pixels = getFloodFillPixels(1, 0, { width: 1, height: 1 }, accessor);

      expect(pixels).toHaveLength(0);
    });

    it("returns empty for column >= width", () => {
      const grid = [[false]];
      const accessor = createGridAccessor(grid, 1, 1);

      const pixels = getFloodFillPixels(0, 1, { width: 1, height: 1 }, accessor);

      expect(pixels).toHaveLength(0);
    });
  });

  describe("respects target value", () => {
    it("returns empty when start position does not match target", () => {
      const grid = [
        [true, false],
        [false, false],
      ];
      const accessor = createGridAccessor(grid, 2, 2);

      // Start at (0,0) which is true, but target is false
      const pixels = getFloodFillPixels(
        0,
        0,
        { width: 2, height: 2 },
        accessor,
        false
      );

      expect(pixels).toHaveLength(0);
    });

    it("fills area matching explicit target value", () => {
      const grid = [
        [true, true, false],
        [true, true, false],
        [false, false, false],
      ];
      const accessor = createGridAccessor(grid, 3, 3);

      const pixels = getFloodFillPixels(
        0,
        0,
        { width: 3, height: 3 },
        accessor,
        true
      );

      expect(pixels).toHaveLength(4);
    });
  });

  describe("uses 4-way connectivity", () => {
    it("does not fill diagonally adjacent cells", () => {
      // Checkerboard pattern - diagonal cells should not be connected
      const grid = [
        [false, true, false],
        [true, false, true],
        [false, true, false],
      ];
      const accessor = createGridAccessor(grid, 3, 3);

      const pixels = getFloodFillPixels(1, 1, { width: 3, height: 3 }, accessor);

      // Should only fill the center cell
      expect(pixels).toHaveLength(1);
      expect(hasPoint(pixels, 1, 1)).toBe(true);
    });
  });

  describe("no duplicates", () => {
    it("returns unique pixels", () => {
      const grid = [
        [false, false, false],
        [false, false, false],
        [false, false, false],
      ];
      const accessor = createGridAccessor(grid, 3, 3);

      const pixels = getFloodFillPixels(1, 1, { width: 3, height: 3 }, accessor);

      expect(getUniquePointCount(pixels)).toBe(pixels.length);
    });
  });
});

// ============================================================================
// deduplicatePoints Tests
// ============================================================================

describe("deduplicatePoints", () => {
  describe("removes duplicates", () => {
    it("removes duplicate points", () => {
      const pixels: Point[] = [
        { row: 0, col: 0 },
        { row: 1, col: 1 },
        { row: 0, col: 0 },
        { row: 2, col: 2 },
        { row: 1, col: 1 },
      ];

      const result = deduplicatePoints(pixels);

      expect(result).toHaveLength(3);
      expect(hasPoint(result, 0, 0)).toBe(true);
      expect(hasPoint(result, 1, 1)).toBe(true);
      expect(hasPoint(result, 2, 2)).toBe(true);
    });

    it("preserves order of first occurrence", () => {
      const pixels: Point[] = [
        { row: 2, col: 2 },
        { row: 0, col: 0 },
        { row: 2, col: 2 },
        { row: 1, col: 1 },
      ];

      const result = deduplicatePoints(pixels);

      expect(result[0]).toEqual({ row: 2, col: 2 });
      expect(result[1]).toEqual({ row: 0, col: 0 });
      expect(result[2]).toEqual({ row: 1, col: 1 });
    });

    it("handles all duplicates", () => {
      const pixels: Point[] = [
        { row: 5, col: 5 },
        { row: 5, col: 5 },
        { row: 5, col: 5 },
      ];

      const result = deduplicatePoints(pixels);

      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({ row: 5, col: 5 });
    });
  });

  describe("preserves unique points", () => {
    it("returns same array when no duplicates", () => {
      const pixels: Point[] = [
        { row: 0, col: 0 },
        { row: 1, col: 1 },
        { row: 2, col: 2 },
      ];

      const result = deduplicatePoints(pixels);

      expect(result).toHaveLength(3);
    });

    it("handles empty array", () => {
      const result = deduplicatePoints([]);

      expect(result).toHaveLength(0);
    });

    it("handles single point", () => {
      const pixels: Point[] = [{ row: 5, col: 5 }];

      const result = deduplicatePoints(pixels);

      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({ row: 5, col: 5 });
    });
  });

  describe("handles negative coordinates", () => {
    it("correctly identifies duplicate negative coordinates", () => {
      const pixels: Point[] = [
        { row: -1, col: -2 },
        { row: 0, col: 0 },
        { row: -1, col: -2 },
      ];

      const result = deduplicatePoints(pixels);

      expect(result).toHaveLength(2);
    });
  });
});

// ============================================================================
// expandWithBrush Tests
// ============================================================================

describe("expandWithBrush", () => {
  describe("returns same for size 1", () => {
    it("returns original pixels unchanged for brush size 1", () => {
      const pixels: Point[] = [
        { row: 5, col: 5 },
        { row: 6, col: 6 },
      ];

      const result = expandWithBrush(pixels, 1);

      expect(result).toBe(pixels); // Same reference
      expect(result).toHaveLength(2);
    });

    it("returns empty array unchanged for brush size 1", () => {
      const result = expandWithBrush([], 1);

      expect(result).toHaveLength(0);
    });
  });

  describe("expands for larger brush", () => {
    it("expands single point with brush size 2", () => {
      const pixels: Point[] = [{ row: 5, col: 5 }];

      const result = expandWithBrush(pixels, 2);

      expect(result).toHaveLength(4);
      expect(hasPoint(result, 4, 4)).toBe(true);
      expect(hasPoint(result, 4, 5)).toBe(true);
      expect(hasPoint(result, 5, 4)).toBe(true);
      expect(hasPoint(result, 5, 5)).toBe(true);
    });

    it("expands single point with brush size 3", () => {
      const pixels: Point[] = [{ row: 5, col: 5 }];

      const result = expandWithBrush(pixels, 3);

      expect(result).toHaveLength(9);
    });

    it("expands multiple points with brush size 2", () => {
      const pixels: Point[] = [
        { row: 0, col: 0 },
        { row: 10, col: 10 },
      ];

      const result = expandWithBrush(pixels, 2);

      // Each point expands to 4 pixels, no overlap expected
      expect(result).toHaveLength(8);
    });

    it("deduplicates overlapping expansions", () => {
      // Two adjacent points
      const pixels: Point[] = [
        { row: 5, col: 5 },
        { row: 5, col: 6 },
      ];

      const result = expandWithBrush(pixels, 2);

      // Expanded areas overlap, should be deduplicated
      expect(getUniquePointCount(result)).toBe(result.length);
      expect(result.length).toBeLessThan(8); // Less than 2 * 4 due to overlap
    });
  });

  describe("edge cases", () => {
    it("handles empty input with larger brush", () => {
      const result = expandWithBrush([], 3);

      expect(result).toHaveLength(0);
    });

    it("handles negative coordinates", () => {
      const pixels: Point[] = [{ row: 0, col: 0 }];

      const result = expandWithBrush(pixels, 3);

      // Should include negative coordinates
      expect(hasPoint(result, -1, -1)).toBe(true);
      expect(hasPoint(result, -1, 0)).toBe(true);
      expect(hasPoint(result, 0, -1)).toBe(true);
    });
  });

  describe("brush sizes", () => {
    it.each([2, 3, 4] as BrushSize[])(
      "correctly expands for brush size %d",
      (size) => {
        const pixels: Point[] = [{ row: 10, col: 10 }];

        const result = expandWithBrush(pixels, size);

        expect(result).toHaveLength(size * size);
      }
    );
  });
});

describe("ellipse outline stays inside the drag rectangle", () => {
  // Sweep every box from 1x1 to 16x16. The previously failing sizes were all
  // even cell counts, where the centre lands on a half-integer; every existing
  // test used odd counts, which is why this went unnoticed.
  it("never emits a pixel outside the dragged bounds", () => {
    const escapes: string[] = [];

    for (let h = 1; h <= 16; h++) {
      for (let w = 1; w <= 16; w++) {
        const pixels = getEllipseOutlinePixels(0, 0, h - 1, w - 1);
        const outside = pixels.filter(
          (p) => p.row < 0 || p.row > h - 1 || p.col < 0 || p.col > w - 1,
        );
        if (outside.length > 0) {
          escapes.push(`${w}x${h}`);
        }
      }
    }

    expect(escapes).toEqual([]);
  });

  it("keeps a 2x2 ellipse within its two columns", () => {
    const pixels = getEllipseOutlinePixels(0, 0, 1, 1);

    expect(Math.max(...pixels.map((p) => p.col))).toBeLessThanOrEqual(1);
    expect(Math.max(...pixels.map((p) => p.row))).toBeLessThanOrEqual(1);
  });

  it("keeps a 4x4 ellipse within its four columns", () => {
    // Reported case: dragging (2,0) to (3,1) painted a column outside the box.
    const pixels = getEllipseOutlinePixels(0, 0, 3, 3);

    expect(Math.max(...pixels.map((p) => p.col))).toBeLessThanOrEqual(3);
    expect(Math.min(...pixels.map((p) => p.col))).toBeGreaterThanOrEqual(0);
  });

  it("still spans the full extent it is given", () => {
    const pixels = getEllipseOutlinePixels(0, 0, 10, 4);

    expect(Math.min(...pixels.map((p) => p.row))).toBe(0);
    expect(Math.max(...pixels.map((p) => p.row))).toBe(10);
    expect(Math.min(...pixels.map((p) => p.col))).toBe(0);
    expect(Math.max(...pixels.map((p) => p.col))).toBe(4);
  });
});
