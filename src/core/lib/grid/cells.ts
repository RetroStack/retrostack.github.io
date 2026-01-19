/**
 * Grid Cell Operations
 *
 * Cell-level operations for 2D boolean grids:
 * - Toggle and set individual cells
 * - Multi-grid cell state comparison
 * - Batch operations across multiple grids
 */

import type { BooleanGrid, CellState } from "./types";

/**
 * Toggle a single cell
 */
export function toggleCell(
  grid: BooleanGrid,
  row: number,
  col: number
): BooleanGrid {
  const newCells = grid.cells.map((r, ri) =>
    ri === row ? r.map((c, ci) => (ci === col ? !c : c)) : [...r]
  );
  return { cells: newCells };
}

/**
 * Set a single cell to a specific value
 */
export function setCell(
  grid: BooleanGrid,
  row: number,
  col: number,
  value: boolean
): BooleanGrid {
  const newCells = grid.cells.map((r, ri) =>
    ri === row ? r.map((c, ci) => (ci === col ? value : c)) : [...r]
  );
  return { cells: newCells };
}

/**
 * Check if a cell position differs across multiple grids
 * Returns: 'same-on' | 'same-off' | 'mixed'
 */
export function getCellState(
  grids: BooleanGrid[],
  indices: Set<number>,
  row: number,
  col: number
): CellState {
  const selected = Array.from(indices).map((i) => grids[i]);
  if (selected.length === 0) return "same-off";

  const firstValue = selected[0]?.cells[row]?.[col] || false;

  for (let i = 1; i < selected.length; i++) {
    const value = selected[i]?.cells[row]?.[col] || false;
    if (value !== firstValue) {
      return "mixed";
    }
  }

  return firstValue ? "same-on" : "same-off";
}

/**
 * Apply a transform to multiple grids at specified indices
 */
export function batchTransform(
  grids: BooleanGrid[],
  indices: Set<number>,
  transform: (grid: BooleanGrid) => BooleanGrid
): BooleanGrid[] {
  return grids.map((grid, index) =>
    indices.has(index) ? transform(grid) : grid
  );
}

/**
 * Toggle a cell across multiple grids
 * Uses consistent logic: if mixed or off, turn on; if all on, turn off
 */
export function batchToggleCell(
  grids: BooleanGrid[],
  indices: Set<number>,
  row: number,
  col: number
): BooleanGrid[] {
  const state = getCellState(grids, indices, row, col);
  const newValue = state !== "same-on"; // If mixed or off, turn on; if on, turn off

  return grids.map((grid, index) => {
    if (!indices.has(index)) return grid;
    return setCell(grid, row, col, newValue);
  });
}
