/**
 * Character ROM Editor - Transform Operations
 *
 * Provides pixel manipulation operations:
 * - Rotate left/right
 * - Shift up/down/left/right with wrap
 * - Resize with anchor point
 * - Invert, flip, mirror
 *
 * These functions wrap the core grid utilities for Character-specific operations.
 */

import { Character, AnchorPoint, createEmptyCharacter } from "./types";
import type { BooleanGrid, BoundingBox } from "@/core/lib/grid/types";
import {
  rotateGrid,
  shiftGrid,
  resizeGrid,
  invertGrid,
  flipHorizontal as coreFlipHorizontal,
  flipVertical as coreFlipVertical,
  getBoundingBox as coreGetBoundingBox,
  centerGrid,
} from "@/core/lib/grid/transforms";
import { scaleGrid } from "@/core/lib/grid/scaling";
import {
  toggleCell,
  setCell,
  getCellState as coreGetCellState,
  batchTransform as coreBatchTransform,
  batchToggleCell as coreBatchToggleCell,
} from "@/core/lib/grid/cells";

// Re-export types from core for backwards compatibility
import type { ScaleAlgorithm as CoreScaleAlgorithm } from "@/core/lib/grid/types";
export type ScaleAlgorithm = CoreScaleAlgorithm;

// ============================================================================
// Conversion Utilities
// ============================================================================

/**
 * Convert Character to BooleanGrid
 */
function characterToGrid(character: Character): BooleanGrid {
  return { cells: character.pixels };
}

/**
 * Convert BooleanGrid to Character
 */
function gridToCharacter(grid: BooleanGrid): Character {
  return { pixels: grid.cells };
}

/**
 * Convert array of Characters to array of BooleanGrids
 */
function charactersToGrids(characters: Character[]): BooleanGrid[] {
  return characters.map(characterToGrid);
}

/**
 * Convert array of BooleanGrids to array of Characters
 */
function gridsToCharacters(grids: BooleanGrid[]): Character[] {
  return grids.map(gridToCharacter);
}

// ============================================================================
// Transform Operations (Wrappers)
// ============================================================================

/**
 * Rotate character 90 degrees
 * Note: For non-square characters, maintains original dimensions by fitting rotated content
 */
export function rotateCharacter(
  character: Character,
  direction: "left" | "right"
): Character {
  return gridToCharacter(rotateGrid(characterToGrid(character), direction));
}

/**
 * Shift character pixels in a direction
 */
export function shiftCharacter(
  character: Character,
  direction: "up" | "down" | "left" | "right",
  wrap: boolean = true
): Character {
  return gridToCharacter(
    shiftGrid(characterToGrid(character), direction, wrap)
  );
}

/**
 * Resize character maintaining content relative to anchor point
 * Supports all 9 anchor positions in a 3x3 grid
 */
export function resizeCharacter(
  character: Character,
  newWidth: number,
  newHeight: number,
  anchor: AnchorPoint
): Character {
  return gridToCharacter(
    resizeGrid(characterToGrid(character), newWidth, newHeight, anchor)
  );
}

/**
 * Characters at a set's size: one of another size is cropped or padded from its
 * top left. What is added to a set has the set's size, since Save writes that
 * many rows and columns of each character and no more.
 */
export function fitCharacters(characters: readonly Character[], width: number, height: number): Character[] {
  return characters.map((character) =>
    character.pixels.length === height && character.pixels.every((row) => row.length === width) ? character : resizeCharacter(character, width, height, "tl"),
  );
}

/**
 * Invert all pixels in character
 */
export function invertCharacter(character: Character): Character {
  return gridToCharacter(invertGrid(characterToGrid(character)));
}

/**
 * Flip character horizontally (mirror)
 */
export function flipHorizontal(character: Character): Character {
  return gridToCharacter(coreFlipHorizontal(characterToGrid(character)));
}

/**
 * Flip character vertically
 */
export function flipVertical(character: Character): Character {
  return gridToCharacter(coreFlipVertical(characterToGrid(character)));
}

/**
 * Clear all pixels in character
 */
export function clearCharacter(width: number, height: number): Character {
  return createEmptyCharacter(width, height);
}

/**
 * Fill all pixels in character
 */
export function fillCharacter(width: number, height: number): Character {
  const pixels: boolean[][] = [];
  for (let row = 0; row < height; row++) {
    pixels.push(new Array(width).fill(true));
  }
  return { pixels };
}

// ============================================================================
// Cell Operations (Wrappers)
// ============================================================================

/**
 * Toggle a single pixel
 */
export function togglePixel(
  character: Character,
  row: number,
  col: number
): Character {
  return gridToCharacter(toggleCell(characterToGrid(character), row, col));
}

/**
 * Set a single pixel to a specific value
 */
export function setPixel(
  character: Character,
  row: number,
  col: number,
  value: boolean
): Character {
  return gridToCharacter(
    setCell(characterToGrid(character), row, col, value)
  );
}

/**
 * Apply a transform to multiple characters
 */
export function batchTransform(
  characters: Character[],
  indices: Set<number>,
  transform: (char: Character) => Character
): Character[] {
  // Create a grid transform that wraps the character transform
  const gridTransform = (grid: BooleanGrid): BooleanGrid => {
    return characterToGrid(transform(gridToCharacter(grid)));
  };
  return gridsToCharacters(
    coreBatchTransform(charactersToGrids(characters), indices, gridTransform)
  );
}

/**
 * Check if a pixel position differs across multiple characters
 * Returns: 'same-on' | 'same-off' | 'mixed'
 */
export function getPixelState(
  characters: Character[],
  indices: Set<number>,
  row: number,
  col: number
): "same-on" | "same-off" | "mixed" {
  return coreGetCellState(charactersToGrids(characters), indices, row, col);
}

/**
 * Toggle a pixel across multiple characters
 */
export function batchTogglePixel(
  characters: Character[],
  indices: Set<number>,
  row: number,
  col: number
): Character[] {
  return gridsToCharacters(
    coreBatchToggleCell(charactersToGrids(characters), indices, row, col)
  );
}

// ============================================================================
// Bounding Box and Centering
// ============================================================================

// Re-export BoundingBox type from core for backwards compatibility
export type { BoundingBox } from "@/core/lib/grid/types";

/**
 * Get the bounding box of foreground pixels in a character
 * Returns null if the character is empty (no foreground pixels)
 */
export function getBoundingBox(character: Character): BoundingBox | null {
  return coreGetBoundingBox(characterToGrid(character));
}

/**
 * Center character content within its dimensions
 * Calculates bounding box of foreground pixels and shifts to center
 */
export function centerCharacter(character: Character): Character {
  return gridToCharacter(centerGrid(characterToGrid(character)));
}

// ============================================================================
// Scaling Operations
// ============================================================================

/**
 * Scale character with configurable algorithm and anchor positioning
 * Clips content to fit within original character dimensions
 */
export function scaleCharacter(
  character: Character,
  scale: number,
  anchor: AnchorPoint,
  algorithm: ScaleAlgorithm
): Character {
  if (scale === 1) {
    return character;
  }
  return gridToCharacter(
    scaleGrid(characterToGrid(character), scale, anchor, algorithm)
  );
}
