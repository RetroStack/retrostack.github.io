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

/**
 * Where a clip added without a pointer goes: after the track's last clip.
 *
 * A lane takes a new clip from a click on it, which says where. A menu entry
 * says only which track. A clip that repeats until the next one has no end of
 * its own, so it counts for one pass of its pattern, as it does where the song
 * is sized. Rounded up to the snap, and always past the last clip's start, so
 * the row is free.
 */
export function nextClipRow(clips: readonly Clip[], patterns: Readonly<Record<string, { lengthRows: number } | undefined>>, snapDivision: number): number {
  const last = clips.reduce<Clip | null>((latest, clip) => (latest && latest.startRow >= clip.startRow ? latest : clip), null);
  if (!last) return 0;

  const step = Math.max(1, snapDivision);
  const length = Math.max(0, patterns[last.patternId]?.lengthRows ?? 0);
  const passes = last.loopMode === "once" ? Math.max(1, last.repeats) : 1;
  const row = Math.ceil((last.startRow + length * passes) / step) * step;
  return row > last.startRow ? row : row + step;
}

/** Snap divisions offered in the toolbar, in rows. */
export const SNAP_DIVISIONS = [0, 1, 2, 4, 8, 16] as const;

/**
 * What a snap division is called: the beat and the bar by the song's own
 * time, and anything else by the note it is, a beat being a quarter note.
 * Where the rows make no whole note value, the rows are given.
 *
 * It was "1/" and the number of rows, which at four rows to the beat called
 * a sixteenth "1/1" and two beats "1/8".
 */
export function snapLabel(division: number, tempo: { rowsPerBeat: number; beatsPerBar: number }): string {
  if (division <= 0) return "Off";
  if (division === tempo.rowsPerBeat) return "Beat";
  if (division === tempo.rowsPerBeat * tempo.beatsPerBar) return "Bar";
  const noteValue = (4 * tempo.rowsPerBeat) / division;
  return Number.isInteger(noteValue) ? `1/${noteValue}` : `${division} rows`;
}
