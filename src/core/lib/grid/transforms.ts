/**
 * Grid Transform Operations
 *
 * Pure functions for 2D boolean grid manipulation:
 * - Rotate, flip, shift, resize
 * - Invert, center
 * - Factory functions for empty/filled grids
 */

import type {
  BooleanGrid,
  AnchorPoint,
  BoundingBox,
  ShiftDirection,
  RotationDirection,
} from "./types";

/**
 * Get grid dimensions
 */
export function getGridDimensions(grid: BooleanGrid): {
  width: number;
  height: number;
} {
  const height = grid.cells.length;
  const width = grid.cells[0]?.length || 0;
  return { width, height };
}

/**
 * Create an empty grid with given dimensions
 */
export function createEmptyGrid(width: number, height: number): BooleanGrid {
  const cells: boolean[][] = [];
  for (let row = 0; row < height; row++) {
    cells.push(new Array(width).fill(false));
  }
  return { cells };
}

/**
 * Create a filled grid with given dimensions
 */
export function createFilledGrid(width: number, height: number): BooleanGrid {
  const cells: boolean[][] = [];
  for (let row = 0; row < height; row++) {
    cells.push(new Array(width).fill(true));
  }
  return { cells };
}

/**
 * Rotate a grid by 90 degrees, keeping the grid's original dimensions.
 *
 * A true 90 degree rotation of a WxH grid is HxW. Every character in a set
 * shares one size, so the result is centred back into the original dimensions
 * and anything that no longer fits is clipped. For square grids that is
 * lossless and this is an ordinary rotation.
 *
 * The previous implementation indexed the source with the destination's own
 * width and height, which for a non-square grid read from the wrong axis. An
 * 8x16 character lost half its rows outright, and rotating right then left did
 * not return the original. Use rotationClipsContent to tell the user before
 * anything is discarded.
 */
export function rotateGrid(
  grid: BooleanGrid,
  direction: RotationDirection
): BooleanGrid {
  const { width, height } = getGridDimensions(grid);

  // The honest rotation first: dimensions swap.
  const rotatedHeight = width;
  const rotatedWidth = height;
  const rotated: boolean[][] = Array.from({ length: rotatedHeight }, () =>
    new Array<boolean>(rotatedWidth).fill(false)
  );

  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const value = grid.cells[row]?.[col] ?? false;
      if (direction === "right") {
        rotated[col][height - 1 - row] = value;
      } else {
        rotated[width - 1 - col][row] = value;
      }
    }
  }

  // Then centre it back into the original dimensions.
  const offsetRow = Math.floor((height - rotatedHeight) / 2);
  const offsetCol = Math.floor((width - rotatedWidth) / 2);

  const newCells: boolean[][] = [];
  for (let row = 0; row < height; row++) {
    const newRow: boolean[] = [];
    for (let col = 0; col < width; col++) {
      const sourceRow = row - offsetRow;
      const sourceCol = col - offsetCol;
      newRow.push(rotated[sourceRow]?.[sourceCol] ?? false);
    }
    newCells.push(newRow);
  }

  return { cells: newCells };
}

/**
 * Whether rotating this grid would discard any set pixel.
 *
 * Always false for square grids. For non-square grids it is true only when a
 * set pixel would fall outside the retained area, so an 8x16 character whose
 * content sits in the middle rotates without a warning.
 */
export function rotationClipsContent(
  grid: BooleanGrid,
  direction: RotationDirection
): boolean {
  const { width, height } = getGridDimensions(grid);
  if (width === height) {
    return false;
  }

  const offsetRow = Math.floor((height - width) / 2);
  const offsetCol = Math.floor((width - height) / 2);

  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      if (!(grid.cells[row]?.[col] ?? false)) {
        continue;
      }

      // Where this pixel lands after rotation, before centring.
      const rotatedRow = direction === "right" ? col : width - 1 - col;
      const rotatedCol = direction === "right" ? height - 1 - row : row;

      const finalRow = rotatedRow + offsetRow;
      const finalCol = rotatedCol + offsetCol;

      if (finalRow < 0 || finalRow >= height || finalCol < 0 || finalCol >= width) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Shift grid cells in a direction
 */
export function shiftGrid(
  grid: BooleanGrid,
  direction: ShiftDirection,
  wrap: boolean = true
): BooleanGrid {
  const { width, height } = getGridDimensions(grid);
  const newCells: boolean[][] = [];

  for (let row = 0; row < height; row++) {
    const newRow: boolean[] = [];
    for (let col = 0; col < width; col++) {
      let sourceRow = row;
      let sourceCol = col;

      switch (direction) {
        case "up":
          sourceRow = row + 1;
          if (sourceRow >= height) {
            sourceRow = wrap ? 0 : height - 1;
            if (!wrap) {
              newRow.push(false);
              continue;
            }
          }
          break;
        case "down":
          sourceRow = row - 1;
          if (sourceRow < 0) {
            sourceRow = wrap ? height - 1 : 0;
            if (!wrap) {
              newRow.push(false);
              continue;
            }
          }
          break;
        case "left":
          sourceCol = col + 1;
          if (sourceCol >= width) {
            sourceCol = wrap ? 0 : width - 1;
            if (!wrap) {
              newRow.push(false);
              continue;
            }
          }
          break;
        case "right":
          sourceCol = col - 1;
          if (sourceCol < 0) {
            sourceCol = wrap ? width - 1 : 0;
            if (!wrap) {
              newRow.push(false);
              continue;
            }
          }
          break;
      }

      newRow.push(grid.cells[sourceRow]?.[sourceCol] || false);
    }
    newCells.push(newRow);
  }

  return { cells: newCells };
}

/**
 * Resize grid maintaining content relative to anchor point
 * Supports all 9 anchor positions in a 3x3 grid
 */
export function resizeGrid(
  grid: BooleanGrid,
  newWidth: number,
  newHeight: number,
  anchor: AnchorPoint
): BooleanGrid {
  const { width: oldWidth, height: oldHeight } = getGridDimensions(grid);

  // Calculate offsets based on anchor (3x3 grid)
  let offsetX = 0;
  let offsetY = 0;

  // Horizontal offset
  if (anchor.endsWith("l")) {
    // Left-aligned: tl, ml, bl
    offsetX = 0;
  } else if (anchor.endsWith("c")) {
    // Center-aligned: tc, mc, bc
    offsetX = Math.floor((newWidth - oldWidth) / 2);
  } else if (anchor.endsWith("r")) {
    // Right-aligned: tr, mr, br
    offsetX = newWidth - oldWidth;
  }

  // Vertical offset
  if (anchor.startsWith("t")) {
    // Top-aligned: tl, tc, tr
    offsetY = 0;
  } else if (anchor.startsWith("m")) {
    // Middle-aligned: ml, mc, mr
    offsetY = Math.floor((newHeight - oldHeight) / 2);
  } else if (anchor.startsWith("b")) {
    // Bottom-aligned: bl, bc, br
    offsetY = newHeight - oldHeight;
  }

  const newCells: boolean[][] = [];

  for (let row = 0; row < newHeight; row++) {
    const newRow: boolean[] = [];
    for (let col = 0; col < newWidth; col++) {
      const oldRow = row - offsetY;
      const oldCol = col - offsetX;

      if (
        oldRow >= 0 &&
        oldRow < oldHeight &&
        oldCol >= 0 &&
        oldCol < oldWidth
      ) {
        newRow.push(grid.cells[oldRow][oldCol]);
      } else {
        newRow.push(false);
      }
    }
    newCells.push(newRow);
  }

  return { cells: newCells };
}

/**
 * Invert all cells in grid
 */
export function invertGrid(grid: BooleanGrid): BooleanGrid {
  return {
    cells: grid.cells.map((row) => row.map((cell) => !cell)),
  };
}

/**
 * Flip grid horizontally (mirror)
 */
export function flipHorizontal(grid: BooleanGrid): BooleanGrid {
  return {
    cells: grid.cells.map((row) => [...row].reverse()),
  };
}

/**
 * Flip grid vertically
 */
export function flipVertical(grid: BooleanGrid): BooleanGrid {
  return {
    cells: [...grid.cells].reverse().map((row) => [...row]),
  };
}

/**
 * Get the bounding box of foreground cells in a grid
 * Returns null if the grid is empty (no foreground cells)
 */
export function getBoundingBox(grid: BooleanGrid): BoundingBox | null {
  const { width, height } = getGridDimensions(grid);

  let minRow = height;
  let maxRow = -1;
  let minCol = width;
  let maxCol = -1;

  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      if (grid.cells[row][col]) {
        minRow = Math.min(minRow, row);
        maxRow = Math.max(maxRow, row);
        minCol = Math.min(minCol, col);
        maxCol = Math.max(maxCol, col);
      }
    }
  }

  // No foreground cells found
  if (maxRow === -1) {
    return null;
  }

  return { minRow, maxRow, minCol, maxCol };
}

/**
 * Center grid content within its dimensions
 * Calculates bounding box of foreground cells and shifts to center
 */
export function centerGrid(grid: BooleanGrid): BooleanGrid {
  const { width, height } = getGridDimensions(grid);

  const bbox = getBoundingBox(grid);

  // Empty grid, return unchanged
  if (!bbox) {
    return grid;
  }

  // Calculate content dimensions
  const contentWidth = bbox.maxCol - bbox.minCol + 1;
  const contentHeight = bbox.maxRow - bbox.minRow + 1;

  // Calculate target position (centered)
  const targetCol = Math.floor((width - contentWidth) / 2);
  const targetRow = Math.floor((height - contentHeight) / 2);

  // Calculate shift offset
  const shiftX = targetCol - bbox.minCol;
  const shiftY = targetRow - bbox.minRow;

  // No shift needed if already centered
  if (shiftX === 0 && shiftY === 0) {
    return grid;
  }

  // Create new cell array with shifted content
  const newCells: boolean[][] = [];

  for (let row = 0; row < height; row++) {
    const newRow: boolean[] = [];
    for (let col = 0; col < width; col++) {
      // Find source cell (reverse the shift)
      const srcRow = row - shiftY;
      const srcCol = col - shiftX;

      if (srcRow >= 0 && srcRow < height && srcCol >= 0 && srcCol < width) {
        newRow.push(grid.cells[srcRow][srcCol]);
      } else {
        newRow.push(false);
      }
    }
    newCells.push(newRow);
  }

  return { cells: newCells };
}
