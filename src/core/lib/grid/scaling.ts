/**
 * Grid Scaling Operations
 *
 * Scale algorithms for 2D boolean grids:
 * - Nearest neighbor: Simple pixel sampling
 * - Threshold: Area-based sampling with coverage threshold
 */

import type { BooleanGrid, AnchorPoint, ScaleAlgorithm } from "./types";
import { getGridDimensions } from "./transforms";

/**
 * Calculate coverage of foreground cells in a source rectangle
 */
function calculateCoverage(
  cells: boolean[][],
  rowStart: number,
  rowEnd: number,
  colStart: number,
  colEnd: number
): number {
  const height = cells.length;
  const width = cells[0]?.length || 0;

  let totalArea = 0;
  let foregroundArea = 0;

  // Iterate over all cells that overlap with the source rectangle
  const startRow = Math.max(0, Math.floor(rowStart));
  const endRow = Math.min(height - 1, Math.floor(rowEnd));
  const startCol = Math.max(0, Math.floor(colStart));
  const endCol = Math.min(width - 1, Math.floor(colEnd));

  for (let row = startRow; row <= endRow; row++) {
    for (let col = startCol; col <= endCol; col++) {
      // Calculate overlap area for this cell
      const cellRowStart = Math.max(row, rowStart);
      const cellRowEnd = Math.min(row + 1, rowEnd);
      const cellColStart = Math.max(col, colStart);
      const cellColEnd = Math.min(col + 1, colEnd);

      const overlapArea =
        (cellRowEnd - cellRowStart) * (cellColEnd - cellColStart);
      totalArea += overlapArea;

      if (cells[row][col]) {
        foregroundArea += overlapArea;
      }
    }
  }

  if (totalArea === 0) {
    return 0;
  }

  return foregroundArea / totalArea;
}

/**
 * Scale grid using nearest neighbor algorithm
 * Maps each output cell to the nearest source cell
 */
function scaleNearestNeighbor(
  grid: BooleanGrid,
  scale: number,
  anchor: AnchorPoint
): BooleanGrid {
  const { width: oldWidth, height: oldHeight } = getGridDimensions(grid);

  // Calculate scaled dimensions
  const scaledWidth = Math.round(oldWidth * scale);
  const scaledHeight = Math.round(oldHeight * scale);

  // Create scaled content
  const scaledCells: boolean[][] = [];

  for (let outRow = 0; outRow < scaledHeight; outRow++) {
    const row: boolean[] = [];
    for (let outCol = 0; outCol < scaledWidth; outCol++) {
      // Find source cell using inverse mapping
      const srcRow = Math.min(Math.floor(outRow / scale), oldHeight - 1);
      const srcCol = Math.min(Math.floor(outCol / scale), oldWidth - 1);

      row.push(grid.cells[srcRow]?.[srcCol] || false);
    }
    scaledCells.push(row);
  }

  // Calculate anchor offset to position within original bounds
  const deltaWidth = oldWidth - scaledWidth;
  const deltaHeight = oldHeight - scaledHeight;

  let offsetX = 0;
  let offsetY = 0;

  // Horizontal offset based on anchor
  if (anchor.endsWith("l")) {
    offsetX = 0;
  } else if (anchor.endsWith("c")) {
    offsetX = Math.floor(deltaWidth / 2);
  } else if (anchor.endsWith("r")) {
    offsetX = deltaWidth;
  }

  // Vertical offset based on anchor
  if (anchor.startsWith("t")) {
    offsetY = 0;
  } else if (anchor.startsWith("m")) {
    offsetY = Math.floor(deltaHeight / 2);
  } else if (anchor.startsWith("b")) {
    offsetY = deltaHeight;
  }

  // Create output at original dimensions with anchor positioning
  const newCells: boolean[][] = [];

  for (let row = 0; row < oldHeight; row++) {
    const newRow: boolean[] = [];
    for (let col = 0; col < oldWidth; col++) {
      const srcRow = row - offsetY;
      const srcCol = col - offsetX;

      if (
        srcRow >= 0 &&
        srcRow < scaledHeight &&
        srcCol >= 0 &&
        srcCol < scaledWidth
      ) {
        newRow.push(scaledCells[srcRow][srcCol]);
      } else {
        newRow.push(false);
      }
    }
    newCells.push(newRow);
  }

  return { cells: newCells };
}

/**
 * Scale grid using threshold-based area sampling algorithm
 * Calculates coverage percentage and turns on if >= threshold
 */
function scaleThreshold(
  grid: BooleanGrid,
  scale: number,
  anchor: AnchorPoint,
  threshold: number = 0.5
): BooleanGrid {
  const { width: oldWidth, height: oldHeight } = getGridDimensions(grid);

  // Calculate scaled dimensions
  const scaledWidth = Math.round(oldWidth * scale);
  const scaledHeight = Math.round(oldHeight * scale);

  // Create scaled content using area sampling
  const scaledCells: boolean[][] = [];

  for (let outRow = 0; outRow < scaledHeight; outRow++) {
    const row: boolean[] = [];
    for (let outCol = 0; outCol < scaledWidth; outCol++) {
      // Calculate the source rectangle this output cell covers
      const srcRowStart = outRow / scale;
      const srcRowEnd = (outRow + 1) / scale;
      const srcColStart = outCol / scale;
      const srcColEnd = (outCol + 1) / scale;

      // Calculate coverage of foreground cells
      const coverage = calculateCoverage(
        grid.cells,
        srcRowStart,
        srcRowEnd,
        srcColStart,
        srcColEnd
      );

      // Apply threshold
      row.push(coverage >= threshold);
    }
    scaledCells.push(row);
  }

  // Calculate anchor offset to position within original bounds
  const deltaWidth = oldWidth - scaledWidth;
  const deltaHeight = oldHeight - scaledHeight;

  let offsetX = 0;
  let offsetY = 0;

  // Horizontal offset based on anchor
  if (anchor.endsWith("l")) {
    offsetX = 0;
  } else if (anchor.endsWith("c")) {
    offsetX = Math.floor(deltaWidth / 2);
  } else if (anchor.endsWith("r")) {
    offsetX = deltaWidth;
  }

  // Vertical offset based on anchor
  if (anchor.startsWith("t")) {
    offsetY = 0;
  } else if (anchor.startsWith("m")) {
    offsetY = Math.floor(deltaHeight / 2);
  } else if (anchor.startsWith("b")) {
    offsetY = deltaHeight;
  }

  // Create output at original dimensions with anchor positioning
  const newCells: boolean[][] = [];

  for (let row = 0; row < oldHeight; row++) {
    const newRow: boolean[] = [];
    for (let col = 0; col < oldWidth; col++) {
      const srcRow = row - offsetY;
      const srcCol = col - offsetX;

      if (
        srcRow >= 0 &&
        srcRow < scaledHeight &&
        srcCol >= 0 &&
        srcCol < scaledWidth
      ) {
        newRow.push(scaledCells[srcRow][srcCol]);
      } else {
        newRow.push(false);
      }
    }
    newCells.push(newRow);
  }

  return { cells: newCells };
}

/**
 * Scale grid with configurable algorithm and anchor positioning
 * Clips content to fit within original grid dimensions
 */
export function scaleGrid(
  grid: BooleanGrid,
  scale: number,
  anchor: AnchorPoint,
  algorithm: ScaleAlgorithm
): BooleanGrid {
  if (scale === 1) {
    return grid;
  }

  if (algorithm === "nearest") {
    return scaleNearestNeighbor(grid, scale, anchor);
  } else {
    return scaleThreshold(grid, scale, anchor);
  }
}
