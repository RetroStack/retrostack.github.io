/**
 * Grid Transform Types
 *
 * Generic types for 2D boolean grid operations.
 * Used by any grid-based editor (character ROM, sprites, tiles, etc.)
 */

/**
 * A 2D boolean grid where true = foreground, false = background
 * Stored as [row][column] for consistency with display coordinates
 */
export interface BooleanGrid {
  cells: boolean[][];
}

/**
 * Anchor points for positioning operations (3x3 grid)
 * - t = top, m = middle, b = bottom (vertical)
 * - l = left, c = center, r = right (horizontal)
 */
export type AnchorPoint =
  | "tl"
  | "tc"
  | "tr" // top-left, top-center, top-right
  | "ml"
  | "mc"
  | "mr" // middle-left, middle-center, middle-right
  | "bl"
  | "bc"
  | "br"; // bottom-left, bottom-center, bottom-right

/**
 * Bounding box of foreground cells in a grid
 */
export interface BoundingBox {
  minRow: number;
  maxRow: number;
  minCol: number;
  maxCol: number;
}

/**
 * Scale algorithm for scaling operations
 * - nearest: Simple nearest-neighbor sampling
 * - threshold: Area-based sampling with 50% threshold
 */
export type ScaleAlgorithm = "nearest" | "threshold";

/**
 * Direction for shift operations
 */
export type ShiftDirection = "up" | "down" | "left" | "right";

/**
 * Direction for rotation operations
 */
export type RotationDirection = "left" | "right";

/**
 * Cell state when comparing across multiple grids
 */
export type CellState = "same-on" | "same-off" | "mixed";
