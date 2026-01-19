/**
 * Character ROM Editor - Drawing Tools
 *
 * Character-specific drawing functions that apply generic algorithms
 * to the Character data structure.
 *
 * Pure algorithms are imported from @/core/lib/drawing/algorithms.
 */

import { Character } from "./types";
import type { BrushSize, ShapeFillMode, Point } from "@/core/lib/drawing/types";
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
  expandWithBrush,
} from "@/core/lib/drawing/algorithms";

// Re-export types and commonly used algorithm functions for convenience
export type { DrawingTool, BrushSize, ShapeFillMode, Point } from "@/core/lib/drawing/types";
export {
  getBrushPixels,
  getLinePixels,
  snapToAngle,
  getRectangleOutlinePixels,
  getRectangleFilledPixels,
  constrainToSquare,
  getEllipseOutlinePixels,
  getEllipseFilledPixels,
} from "@/core/lib/drawing/algorithms";

// ============================================================================
// Character-Specific Drawing Functions
// ============================================================================

/**
 * Set multiple pixels at once on a character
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
  const expandedPixels = expandWithBrush(linePixels, brushSize);
  return setPixels(character, expandedPixels, value);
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

  const outlinePixels = getRectangleOutlinePixels(startRow, startCol, endRow, endCol);
  const expandedPixels = expandWithBrush(outlinePixels, brushSize);
  return setPixels(character, expandedPixels, value);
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

  const outlinePixels = getEllipseOutlinePixels(startRow, startCol, endRow, endCol);
  const expandedPixels = expandWithBrush(outlinePixels, brushSize);
  return setPixels(character, expandedPixels, value);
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

  // Get the target value
  const targetValue = character.pixels[startRow]?.[startCol];

  // No-op if already the fill value
  if (targetValue === fillValue) {
    return character;
  }

  // Get pixels to fill using the generic algorithm
  const pixelsToFill = getFloodFillPixels(
    startRow,
    startCol,
    { width, height },
    (r, c) => character.pixels[r]?.[c]
  );

  if (pixelsToFill.length === 0) {
    return character;
  }

  return setPixels(character, pixelsToFill, fillValue);
}

/**
 * Get preview pixels for a drawing operation (for showing preview while dragging)
 */
export function getPreviewPixels(
  tool: import("@/core/lib/drawing/types").DrawingTool,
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
  const { brushSize = 1, fillMode = "outline", snapAngle: snapAngleOpt, constrainSquare: constrainSquareOpt } = options;

  let finalEndRow = endRow;
  let finalEndCol = endCol;

  // Apply constraints
  if (tool === "line" && snapAngleOpt) {
    const snapped = snapToAngle(startRow, startCol, endRow, endCol);
    finalEndRow = snapped.row;
    finalEndCol = snapped.col;
  }

  if ((tool === "rectangle" || tool === "ellipse") && constrainSquareOpt) {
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
      return expandWithBrush(linePixels, brushSize);
    }

    case "rectangle": {
      if (fillMode === "filled") {
        return getRectangleFilledPixels(startRow, startCol, finalEndRow, finalEndCol);
      }
      const rectPixels = getRectangleOutlinePixels(startRow, startCol, finalEndRow, finalEndCol);
      return expandWithBrush(rectPixels, brushSize);
    }

    case "ellipse": {
      if (fillMode === "filled") {
        return getEllipseFilledPixels(startRow, startCol, finalEndRow, finalEndCol);
      }
      const ellipsePixels = getEllipseOutlinePixels(startRow, startCol, finalEndRow, finalEndCol);
      return expandWithBrush(ellipsePixels, brushSize);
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
