/**
 * Character ROM Editor - Drawing Tools
 *
 * Pure functions for drawing operations:
 * - Brush (single pixel and sized brushes)
 * - Line (Bresenham's algorithm)
 * - Rectangle (outlined and filled)
 * - Ellipse (outlined and filled)
 * - Flood fill (4-way connectivity)
 */

import { Character } from "./types";

/**
 * Drawing tool types
 */
export type DrawingTool =
  | "pencil"
  | "brush"
  | "line"
  | "rectangle"
  | "ellipse"
  | "fill"
  | "select";

/**
 * Brush size options (NxN pixels)
 */
export type BrushSize = 1 | 2 | 3 | 4;

/**
 * Shape fill mode
 */
export type ShapeFillMode = "outline" | "filled";

/**
 * Point coordinates
 */
export interface Point {
  row: number;
  col: number;
}

/**
 * Set multiple pixels at once
 */
export function setPixels(
  character: Character,
  pixels: Point[],
  value: boolean
): Character {
  const newPixels = character.pixels.map((row) => [...row]);
  const height = newPixels.length;
  const width = newPixels[0]?.length || 0;

  for (const { row, col } of pixels) {
    if (row >= 0 && row < height && col >= 0 && col < width) {
      newPixels[row][col] = value;
    }
  }

  return { pixels: newPixels };
}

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

/**
 * Apply brush stroke at position
 */
export function applyBrush(
  character: Character,
  row: number,
  col: number,
  size: BrushSize,
  value: boolean
): Character {
  const pixels = getBrushPixels(row, col, size);
  return setPixels(character, pixels, value);
}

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
 * Draw a line between two points
 */
export function drawLine(
  character: Character,
  startRow: number,
  startCol: number,
  endRow: number,
  endCol: number,
  value: boolean,
  brushSize: BrushSize = 1
): Character {
  const linePixels = getLinePixels(startRow, startCol, endRow, endCol);

  // Apply brush at each point along the line
  let result = character;
  for (const { row, col } of linePixels) {
    const brushPixels = getBrushPixels(row, col, brushSize);
    result = setPixels(result, brushPixels, value);
  }

  return result;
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
 * Draw a rectangle
 */
export function drawRectangle(
  character: Character,
  startRow: number,
  startCol: number,
  endRow: number,
  endCol: number,
  value: boolean,
  fillMode: ShapeFillMode = "outline",
  brushSize: BrushSize = 1
): Character {
  if (fillMode === "filled") {
    const pixels = getRectangleFilledPixels(startRow, startCol, endRow, endCol);
    return setPixels(character, pixels, value);
  }

  // For outline, apply brush size to each outline pixel
  const outlinePixels = getRectangleOutlinePixels(startRow, startCol, endRow, endCol);

  if (brushSize === 1) {
    return setPixels(character, outlinePixels, value);
  }

  // Expand outline with brush
  let result = character;
  for (const { row, col } of outlinePixels) {
    const brushPixels = getBrushPixels(row, col, brushSize);
    result = setPixels(result, brushPixels, value);
  }

  return result;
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

  // Helper to add all 4 symmetric points
  const addSymmetricPoints = (px: number, py: number) => {
    pixels.push({ row: Math.round(cy + py), col: Math.round(cx + px) });
    pixels.push({ row: Math.round(cy + py), col: Math.round(cx - px) });
    pixels.push({ row: Math.round(cy - py), col: Math.round(cx + px) });
    pixels.push({ row: Math.round(cy - py), col: Math.round(cx - px) });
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

/**
 * Draw an ellipse
 */
export function drawEllipse(
  character: Character,
  startRow: number,
  startCol: number,
  endRow: number,
  endCol: number,
  value: boolean,
  fillMode: ShapeFillMode = "outline",
  brushSize: BrushSize = 1
): Character {
  if (fillMode === "filled") {
    const pixels = getEllipseFilledPixels(startRow, startCol, endRow, endCol);
    return setPixels(character, pixels, value);
  }

  // For outline, apply brush size to each outline pixel
  const outlinePixels = getEllipseOutlinePixels(startRow, startCol, endRow, endCol);

  if (brushSize === 1) {
    return setPixels(character, outlinePixels, value);
  }

  // Expand outline with brush
  let result = character;
  for (const { row, col } of outlinePixels) {
    const brushPixels = getBrushPixels(row, col, brushSize);
    result = setPixels(result, brushPixels, value);
  }

  return result;
}

/**
 * Flood fill using 4-way connectivity
 */
export function floodFill(
  character: Character,
  startRow: number,
  startCol: number,
  fillValue: boolean
): Character {
  const height = character.pixels.length;
  const width = character.pixels[0]?.length || 0;

  // Bounds check
  if (startRow < 0 || startRow >= height || startCol < 0 || startCol >= width) {
    return character;
  }

  const targetValue = character.pixels[startRow][startCol];

  // No-op if already the fill value
  if (targetValue === fillValue) {
    return character;
  }

  // Copy pixels for modification
  const newPixels = character.pixels.map((row) => [...row]);

  // BFS flood fill
  const queue: Point[] = [{ row: startRow, col: startCol }];
  const visited = new Set<string>();
  visited.add(`${startRow},${startCol}`);

  while (queue.length > 0) {
    const { row, col } = queue.shift()!;

    // Check if this pixel matches the target
    if (newPixels[row][col] !== targetValue) {
      continue;
    }

    // Fill this pixel
    newPixels[row][col] = fillValue;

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

  return { pixels: newPixels };
}

/**
 * Get preview pixels for a drawing operation (for showing preview while dragging)
 */
export function getPreviewPixels(
  tool: DrawingTool,
  startRow: number,
  startCol: number,
  endRow: number,
  endCol: number,
  options: {
    brushSize?: BrushSize;
    fillMode?: ShapeFillMode;
    snapAngle?: boolean;
    constrainSquare?: boolean;
  } = {}
): Point[] {
  const { brushSize = 1, fillMode = "outline", snapAngle, constrainSquare } = options;

  let finalEndRow = endRow;
  let finalEndCol = endCol;

  // Apply constraints
  if (tool === "line" && snapAngle) {
    const snapped = snapToAngle(startRow, startCol, endRow, endCol);
    finalEndRow = snapped.row;
    finalEndCol = snapped.col;
  }

  if ((tool === "rectangle" || tool === "ellipse") && constrainSquare) {
    const constrained = constrainToSquare(startRow, startCol, endRow, endCol);
    finalEndRow = constrained.row;
    finalEndCol = constrained.col;
  }

  switch (tool) {
    case "pencil":
      return [{ row: endRow, col: endCol }];

    case "brush":
      return getBrushPixels(endRow, endCol, brushSize);

    case "line": {
      const linePixels = getLinePixels(startRow, startCol, finalEndRow, finalEndCol);
      if (brushSize === 1) {
        return linePixels;
      }
      // Expand line with brush
      const allPixels: Point[] = [];
      for (const { row, col } of linePixels) {
        allPixels.push(...getBrushPixels(row, col, brushSize));
      }
      // Remove duplicates
      const seen = new Set<string>();
      return allPixels.filter((p) => {
        const key = `${p.row},${p.col}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    }

    case "rectangle": {
      if (fillMode === "filled") {
        return getRectangleFilledPixels(startRow, startCol, finalEndRow, finalEndCol);
      }
      const rectPixels = getRectangleOutlinePixels(startRow, startCol, finalEndRow, finalEndCol);
      if (brushSize === 1) {
        return rectPixels;
      }
      // Expand outline with brush
      const allRectPixels: Point[] = [];
      for (const { row, col } of rectPixels) {
        allRectPixels.push(...getBrushPixels(row, col, brushSize));
      }
      // Remove duplicates
      const seenRect = new Set<string>();
      return allRectPixels.filter((p) => {
        const key = `${p.row},${p.col}`;
        if (seenRect.has(key)) return false;
        seenRect.add(key);
        return true;
      });
    }

    case "ellipse": {
      if (fillMode === "filled") {
        return getEllipseFilledPixels(startRow, startCol, finalEndRow, finalEndCol);
      }
      const ellipsePixels = getEllipseOutlinePixels(startRow, startCol, finalEndRow, finalEndCol);
      if (brushSize === 1) {
        return ellipsePixels;
      }
      // Expand outline with brush
      const allEllipsePixels: Point[] = [];
      for (const { row, col } of ellipsePixels) {
        allEllipsePixels.push(...getBrushPixels(row, col, brushSize));
      }
      // Remove duplicates
      const seenEllipse = new Set<string>();
      return allEllipsePixels.filter((p) => {
        const key = `${p.row},${p.col}`;
        if (seenEllipse.has(key)) return false;
        seenEllipse.add(key);
        return true;
      });
    }

    case "fill":
      // Fill doesn't have a preview (it's instant)
      return [{ row: endRow, col: endCol }];

    default:
      return [];
  }
}

// ============================================================================
// Selection Operations
// ============================================================================

/**
 * Selection rectangle bounds
 */
export interface SelectionBounds {
  startRow: number;
  startCol: number;
  endRow: number;
  endCol: number;
}

/**
 * Selection data containing pixels and their positions
 */
export interface SelectionData {
  /** The pixels within the selection (relative to selection bounds) */
  pixels: boolean[][];
  /** Width of the selection */
  width: number;
  /** Height of the selection */
  height: number;
}

/**
 * Normalize selection bounds (ensure start <= end)
 */
export function normalizeSelectionBounds(bounds: SelectionBounds): SelectionBounds {
  return {
    startRow: Math.min(bounds.startRow, bounds.endRow),
    startCol: Math.min(bounds.startCol, bounds.endCol),
    endRow: Math.max(bounds.startRow, bounds.endRow),
    endCol: Math.max(bounds.startCol, bounds.endCol),
  };
}

/**
 * Get selection bounds as normalized rectangle
 */
export function getSelectionRect(bounds: SelectionBounds): {
  minRow: number;
  minCol: number;
  maxRow: number;
  maxCol: number;
  width: number;
  height: number;
} {
  const normalized = normalizeSelectionBounds(bounds);
  return {
    minRow: normalized.startRow,
    minCol: normalized.startCol,
    maxRow: normalized.endRow,
    maxCol: normalized.endCol,
    width: normalized.endCol - normalized.startCol + 1,
    height: normalized.endRow - normalized.startRow + 1,
  };
}

/**
 * Copy pixels from a character within selection bounds
 */
export function copySelection(
  character: Character,
  bounds: SelectionBounds
): SelectionData {
  const rect = getSelectionRect(bounds);
  const pixels: boolean[][] = [];

  for (let row = rect.minRow; row <= rect.maxRow; row++) {
    const rowPixels: boolean[] = [];
    for (let col = rect.minCol; col <= rect.maxCol; col++) {
      const value = character.pixels[row]?.[col] ?? false;
      rowPixels.push(value);
    }
    pixels.push(rowPixels);
  }

  return {
    pixels,
    width: rect.width,
    height: rect.height,
  };
}

/**
 * Paste selection data onto a character at given position
 */
export function pasteSelection(
  character: Character,
  selection: SelectionData,
  targetRow: number,
  targetCol: number
): Character {
  const newPixels = character.pixels.map((row) => [...row]);
  const charHeight = newPixels.length;
  const charWidth = newPixels[0]?.length || 0;

  for (let row = 0; row < selection.height; row++) {
    for (let col = 0; col < selection.width; col++) {
      const destRow = targetRow + row;
      const destCol = targetCol + col;

      if (destRow >= 0 && destRow < charHeight && destCol >= 0 && destCol < charWidth) {
        newPixels[destRow][destCol] = selection.pixels[row][col];
      }
    }
  }

  return { pixels: newPixels };
}

/**
 * Clear pixels within selection bounds (set to false)
 */
export function clearSelection(
  character: Character,
  bounds: SelectionBounds
): Character {
  const rect = getSelectionRect(bounds);
  const newPixels = character.pixels.map((row) => [...row]);

  for (let row = rect.minRow; row <= rect.maxRow; row++) {
    for (let col = rect.minCol; col <= rect.maxCol; col++) {
      if (row >= 0 && row < newPixels.length && col >= 0 && col < (newPixels[0]?.length || 0)) {
        newPixels[row][col] = false;
      }
    }
  }

  return { pixels: newPixels };
}

/**
 * Move selection: copy pixels from source, clear source, paste at destination
 */
export function moveSelection(
  character: Character,
  bounds: SelectionBounds,
  deltaRow: number,
  deltaCol: number
): Character {
  const rect = getSelectionRect(bounds);

  // Copy the selection
  const selection = copySelection(character, bounds);

  // Clear the source area
  let result = clearSelection(character, bounds);

  // Paste at the new position
  result = pasteSelection(result, selection, rect.minRow + deltaRow, rect.minCol + deltaCol);

  return result;
}

/**
 * Fill selection area with a value
 */
export function fillSelectionArea(
  character: Character,
  bounds: SelectionBounds,
  value: boolean
): Character {
  const rect = getSelectionRect(bounds);
  const newPixels = character.pixels.map((row) => [...row]);

  for (let row = rect.minRow; row <= rect.maxRow; row++) {
    for (let col = rect.minCol; col <= rect.maxCol; col++) {
      if (row >= 0 && row < newPixels.length && col >= 0 && col < (newPixels[0]?.length || 0)) {
        newPixels[row][col] = value;
      }
    }
  }

  return { pixels: newPixels };
}

/**
 * Invert pixels within selection
 */
export function invertSelection(
  character: Character,
  bounds: SelectionBounds
): Character {
  const rect = getSelectionRect(bounds);
  const newPixels = character.pixels.map((row) => [...row]);

  for (let row = rect.minRow; row <= rect.maxRow; row++) {
    for (let col = rect.minCol; col <= rect.maxCol; col++) {
      if (row >= 0 && row < newPixels.length && col >= 0 && col < (newPixels[0]?.length || 0)) {
        newPixels[row][col] = !newPixels[row][col];
      }
    }
  }

  return { pixels: newPixels };
}

/**
 * Get pixels for selection marquee outline (marching ants effect)
 */
export function getSelectionOutlinePixels(bounds: SelectionBounds): Point[] {
  const rect = getSelectionRect(bounds);
  const pixels: Point[] = [];

  // Top edge
  for (let col = rect.minCol; col <= rect.maxCol; col++) {
    pixels.push({ row: rect.minRow, col });
  }

  // Right edge (excluding top corner)
  for (let row = rect.minRow + 1; row <= rect.maxRow; row++) {
    pixels.push({ row, col: rect.maxCol });
  }

  // Bottom edge (excluding right corner)
  for (let col = rect.maxCol - 1; col >= rect.minCol; col--) {
    pixels.push({ row: rect.maxRow, col });
  }

  // Left edge (excluding both corners)
  for (let row = rect.maxRow - 1; row > rect.minRow; row--) {
    pixels.push({ row, col: rect.minCol });
  }

  return pixels;
}
