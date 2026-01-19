/**
 * Drawing Types
 *
 * Generic type definitions for grid-based drawing operations.
 * These types are tool-agnostic and can be used in any grid-based editor.
 *
 * @module core/lib/drawing/types
 */

/**
 * Point coordinates on a grid
 */
export interface Point {
  row: number;
  col: number;
}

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
 * Grid accessor function for flood fill operations.
 * Returns the value at the given position, or undefined if out of bounds.
 */
export type GridAccessor<T> = (row: number, col: number) => T | undefined;

/**
 * Grid dimensions
 */
export interface GridDimensions {
  width: number;
  height: number;
}
