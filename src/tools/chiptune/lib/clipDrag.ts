/**
 * Where a dragged clip lands.
 *
 * Pure, so the rules that decide it — snapping, the start of the song, and the
 * fact that two clips on one track may not share a start row — are testable
 * without a pointer.
 *
 * One chip means one set of three voices, so clips on a track physically cannot
 * overlap. The model enforces that by keeping start rows unique and sorted;
 * this is where a drag is made to respect it before the model has to.
 */

import { snapRow } from "@/tools/chiptune/lib/arrangementGeometry";
import type { Clip } from "@/tools/chiptune/lib/types";

export interface ClipDragInput {
  /** Row the clip started the drag at. */
  originRow: number;
  /** Rows the pointer has travelled, unsnapped. */
  deltaRows: number;
  /** Snap division in rows; 0 disables snapping. */
  snapDivision: number;
  /** The other clips on the same track — the ones this may not land on. */
  siblings: readonly Clip[];
  /** The clip being dragged, so it does not collide with itself. */
  clipId: string;
}

/**
 * The row a drag would drop on.
 *
 * Returns the original row when the target is taken: refusing the move is
 * better than silently displacing the clip already there, which is what a
 * "nearest free row" rule would do.
 */
export function dragTargetRow(input: ClipDragInput): number {
  const wanted = Math.max(0, snapRow(input.originRow + input.deltaRows, input.snapDivision));
  if (wanted === input.originRow) return input.originRow;

  const taken = input.siblings.some((clip) => clip.id !== input.clipId && clip.startRow === wanted);
  return taken ? input.originRow : wanted;
}

/**
 * Where a new clip should start, given where the pointer went down.
 *
 * Null when that row is already occupied — the caller selects the existing clip
 * instead of stacking a second one on it.
 */
export function createTargetRow(row: number, snapDivision: number, siblings: readonly Clip[]): number | null {
  const wanted = Math.max(0, snapRow(row, snapDivision));
  return siblings.some((clip) => clip.startRow === wanted) ? null : wanted;
}

/** Which clip, if any, covers a row on a track — for hit-testing a click. */
export function clipStartingAt(row: number, siblings: readonly Clip[]): Clip | null {
  return siblings.find((clip) => clip.startRow === row) ?? null;
}

/** Snap divisions offered in the toolbar, in rows. */
export const SNAP_DIVISIONS = [0, 1, 2, 4, 8, 16] as const;

export function snapLabel(division: number, rowsPerBar: number): string {
  if (division <= 0) return "Off";
  if (division >= rowsPerBar) return "Bar";
  const perBeat = rowsPerBar / 4;
  if (division === perBeat) return "Beat";
  return `1/${division}`;
}
