/**
 * Drawing Algorithms
 *
 * Pure functions for grid-based drawing operations.
 * All functions return Point[] arrays that can be applied to any grid data structure.
 *
 * Algorithms included:
 * - Brush (single pixel and sized brushes)
 * - Line (Bresenham's algorithm)
 * - Rectangle (outlined and filled)
 * - Ellipse (midpoint algorithm, outlined and filled)
 * - Flood fill (4-way connectivity)
 * - Shape constraints (snap to angle, constrain to square)
 *
 * @module core/lib/drawing/algorithms
 */

import type { Point, BrushSize, GridAccessor, GridDimensions } from "./types";

// ============================================================================
// Brush Operations
// ============================================================================

/**
 * Get pixels covered by a brush of given size centered at position
 */
export function getBrushPixels(
  row: number,
  col: number,
  size: BrushSize
): Point[] {
  const pixels: Point[] = [];
  const offset = Math.floor(size / 2);

  for (let dr = 0; dr < size; dr++) {
    for (let dc = 0; dc < size; dc++) {
      pixels.push({
        row: row - offset + dr,
        col: col - offset + dc,
      });
    }
  }

  return pixels;
}

// ============================================================================
// Line Drawing (Bresenham's Algorithm)
// ============================================================================

/**
 * Get all pixels on a line using Bresenham's algorithm
 */
export function getLinePixels(
  startRow: number,
  startCol: number,
  endRow: number,
  endCol: number
): Point[] {
  const pixels: Point[] = [];

  let x0 = startCol;
  let y0 = startRow;
  const x1 = endCol;
  const y1 = endRow;

  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;

  while (true) {
    pixels.push({ row: y0, col: x0 });

    if (x0 === x1 && y0 === y1) break;

    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      x0 += sx;
    }
    if (e2 < dx) {
      err += dx;
      y0 += sy;
    }
  }

  return pixels;
}

/**
 * Snap angle to 45-degree increments
 */
export function snapToAngle(
  startRow: number,
  startCol: number,
  endRow: number,
  endCol: number
): Point {
  const dx = endCol - startCol;
  const dy = endRow - startRow;

  // Calculate angle and snap to nearest 45 degrees
  const angle = Math.atan2(dy, dx);
  const snappedAngle = Math.round(angle / (Math.PI / 4)) * (Math.PI / 4);

  // Calculate distance
  const distance = Math.max(Math.abs(dx), Math.abs(dy));

  // Calculate new end point
  const newCol = Math.round(startCol + distance * Math.cos(snappedAngle));
  const newRow = Math.round(startRow + distance * Math.sin(snappedAngle));

  return { row: newRow, col: newCol };
}

// ============================================================================
// Rectangle Drawing
// ============================================================================

/**
 * Get pixels for a rectangle outline
 */
export function getRectangleOutlinePixels(
  startRow: number,
  startCol: number,
  endRow: number,
  endCol: number
): Point[] {
  const pixels: Point[] = [];

  const minRow = Math.min(startRow, endRow);
  const maxRow = Math.max(startRow, endRow);
  const minCol = Math.min(startCol, endCol);
  const maxCol = Math.max(startCol, endCol);

  // Top and bottom edges
  for (let col = minCol; col <= maxCol; col++) {
    pixels.push({ row: minRow, col });
    if (maxRow !== minRow) {
      pixels.push({ row: maxRow, col });
    }
  }

  // Left and right edges (excluding corners)
  for (let row = minRow + 1; row < maxRow; row++) {
    pixels.push({ row, col: minCol });
    if (maxCol !== minCol) {
      pixels.push({ row, col: maxCol });
    }
  }

  return pixels;
}

/**
 * Get pixels for a filled rectangle
 */
export function getRectangleFilledPixels(
  startRow: number,
  startCol: number,
  endRow: number,
  endCol: number
): Point[] {
  const pixels: Point[] = [];

  const minRow = Math.min(startRow, endRow);
  const maxRow = Math.max(startRow, endRow);
  const minCol = Math.min(startCol, endCol);
  const maxCol = Math.max(startCol, endCol);

  for (let row = minRow; row <= maxRow; row++) {
    for (let col = minCol; col <= maxCol; col++) {
      pixels.push({ row, col });
    }
  }

  return pixels;
}

/**
 * Constrain to square (for Shift key modifier)
 */
export function constrainToSquare(
  startRow: number,
  startCol: number,
  endRow: number,
  endCol: number
): Point {
  const dx = endCol - startCol;
  const dy = endRow - startRow;
  const size = Math.max(Math.abs(dx), Math.abs(dy));

  return {
    row: startRow + size * Math.sign(dy || 1),
    col: startCol + size * Math.sign(dx || 1),
  };
}

// ============================================================================
// Ellipse Drawing (Midpoint Algorithm)
// ============================================================================

/**
 * Get pixels for an ellipse outline using midpoint algorithm
 */
export function getEllipseOutlinePixels(
  startRow: number,
  startCol: number,
  endRow: number,
  endCol: number
): Point[] {
  const pixels: Point[] = [];

  const minRow = Math.min(startRow, endRow);
  const maxRow = Math.max(startRow, endRow);
  const minCol = Math.min(startCol, endCol);
  const maxCol = Math.max(startCol, endCol);

  // Center of ellipse
  const cx = (minCol + maxCol) / 2;
  const cy = (minRow + maxRow) / 2;

  // Radii
  const rx = (maxCol - minCol) / 2;
  const ry = (maxRow - minRow) / 2;

  if (rx <= 0 || ry <= 0) {
    // Degenerate ellipse - just a line or point
    if (rx <= 0 && ry <= 0) {
      pixels.push({ row: Math.round(cy), col: Math.round(cx) });
    } else if (rx <= 0) {
      for (let row = minRow; row <= maxRow; row++) {
        pixels.push({ row, col: Math.round(cx) });
      }
    } else {
      for (let col = minCol; col <= maxCol; col++) {
        pixels.push({ row: Math.round(cy), col });
      }
    }
    return pixels;
  }

  // Midpoint ellipse algorithm
  const rxSq = rx * rx;
  const rySq = ry * ry;

  // Helper to add all 4 symmetric points.
  //
  // Points are clamped to the drag rectangle rather than pushed unconditionally.
  // Two things drive the plotter outside it: region 2 increments x with no
  // `x <= rx` bound, and its loop calls this helper once more after y has been
  // decremented to -1. Combined with Math.round on the half-integer centre that
  // even-sized boxes produce, the right-hand edge could land a full column
  // outside the box the user dragged. Enforcing the bound where points are
  // emitted keeps the invariant regardless of how the arithmetic drifts.
  const addSymmetricPoints = (px: number, py: number) => {
    const candidates = [
      { row: Math.round(cy + py), col: Math.round(cx + px) },
      { row: Math.round(cy + py), col: Math.round(cx - px) },
      { row: Math.round(cy - py), col: Math.round(cx + px) },
      { row: Math.round(cy - py), col: Math.round(cx - px) },
    ];

    for (const point of candidates) {
      if (
        point.row >= minRow &&
        point.row <= maxRow &&
        point.col >= minCol &&
        point.col <= maxCol
      ) {
        pixels.push(point);
      }
    }
  };

  // Region 1
  let x = 0;
  let y = ry;
  let d1 = rySq - rxSq * ry + 0.25 * rxSq;

  addSymmetricPoints(x, y);

  while (rySq * x < rxSq * y) {
    if (d1 < 0) {
      d1 += rySq * (2 * x + 3);
    } else {
      d1 += rySq * (2 * x + 3) + rxSq * (-2 * y + 2);
      y--;
    }
    x++;
    addSymmetricPoints(x, y);
  }

  // Region 2
  let d2 =
    rySq * (x + 0.5) * (x + 0.5) + rxSq * (y - 1) * (y - 1) - rxSq * rySq;

  while (y >= 0) {
    if (d2 < 0) {
      d2 += rySq * (2 * x + 2) + rxSq * (-2 * y + 3);
      x++;
    } else {
      d2 += rxSq * (-2 * y + 3);
    }
    y--;
    addSymmetricPoints(x, y);
  }

  // Remove duplicates
  const seen = new Set<string>();
  return pixels.filter((p) => {
    const key = `${p.row},${p.col}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Get pixels for a filled ellipse
 */
export function getEllipseFilledPixels(
  startRow: number,
  startCol: number,
  endRow: number,
  endCol: number
): Point[] {
  const pixels: Point[] = [];

  const minRow = Math.min(startRow, endRow);
  const maxRow = Math.max(startRow, endRow);
  const minCol = Math.min(startCol, endCol);
  const maxCol = Math.max(startCol, endCol);

  // Center of ellipse
  const cx = (minCol + maxCol) / 2;
  const cy = (minRow + maxRow) / 2;

  // Radii
  const rx = (maxCol - minCol) / 2;
  const ry = (maxRow - minRow) / 2;

  if (rx <= 0 || ry <= 0) {
    // Degenerate ellipse
    if (rx <= 0 && ry <= 0) {
      pixels.push({ row: Math.round(cy), col: Math.round(cx) });
    } else if (rx <= 0) {
      for (let row = minRow; row <= maxRow; row++) {
        pixels.push({ row, col: Math.round(cx) });
      }
    } else {
      for (let col = minCol; col <= maxCol; col++) {
        pixels.push({ row: Math.round(cy), col });
      }
    }
    return pixels;
  }

  // Fill by scanning each row
  for (let row = minRow; row <= maxRow; row++) {
    const dy = row - cy;
    const dyNorm = dy / ry;

    if (Math.abs(dyNorm) <= 1) {
      // Calculate x extent at this y
      const xExtent = rx * Math.sqrt(1 - dyNorm * dyNorm);
      const colStart = Math.round(cx - xExtent);
      const colEnd = Math.round(cx + xExtent);

      for (let col = colStart; col <= colEnd; col++) {
        pixels.push({ row, col });
      }
    }
  }

  return pixels;
}

// ============================================================================
// Flood Fill (4-way connectivity)
// ============================================================================

/**
 * Get pixels to fill using 4-way flood fill algorithm.
 * Returns all pixels that should be filled.
 *
 * @param startRow - Starting row position
 * @param startCol - Starting column position
 * @param dimensions - Grid dimensions (width and height)
 * @param getPixel - Function to get the current value at a position
 * @param targetValue - The value to replace (if undefined, uses the value at start position)
 * @returns Array of points to fill
 */
export function getFloodFillPixels<T>(
  startRow: number,
  startCol: number,
  dimensions: GridDimensions,
  getPixel: GridAccessor<T>,
  targetValue?: T
): Point[] {
  const { width, height } = dimensions;

  // Bounds check
  if (startRow < 0 || startRow >= height || startCol < 0 || startCol >= width) {
    return [];
  }

  const startValue = getPixel(startRow, startCol);
  const target = targetValue !== undefined ? targetValue : startValue;

  // If start position doesn't match target, nothing to fill
  if (startValue !== target) {
    return [];
  }

  const pixels: Point[] = [];

  // BFS flood fill
  const queue: Point[] = [{ row: startRow, col: startCol }];
  const visited = new Set<string>();
  visited.add(`${startRow},${startCol}`);

  while (queue.length > 0) {
    const { row, col } = queue.shift()!;

    // Check if this pixel matches the target
    if (getPixel(row, col) !== target) {
      continue;
    }

    // Add this pixel to fill
    pixels.push({ row, col });

    // Add neighbors (4-way connectivity)
    const neighbors: Point[] = [
      { row: row - 1, col }, // up
      { row: row + 1, col }, // down
      { row, col: col - 1 }, // left
      { row, col: col + 1 }, // right
    ];

    for (const neighbor of neighbors) {
      const key = `${neighbor.row},${neighbor.col}`;

      if (
        neighbor.row >= 0 &&
        neighbor.row < height &&
        neighbor.col >= 0 &&
        neighbor.col < width &&
        !visited.has(key)
      ) {
        visited.add(key);
        queue.push(neighbor);
      }
    }
  }

  return pixels;
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Remove duplicate points from an array
 */
export function deduplicatePoints(pixels: Point[]): Point[] {
  const seen = new Set<string>();
  return pixels.filter((p) => {
    const key = `${p.row},${p.col}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Expand points with a brush of given size
 */
export function expandWithBrush(pixels: Point[], brushSize: BrushSize): Point[] {
  if (brushSize === 1) {
    return pixels;
  }

  const allPixels: Point[] = [];
  for (const { row, col } of pixels) {
    allPixels.push(...getBrushPixels(row, col, brushSize));
  }

  return deduplicatePoints(allPixels);
}
