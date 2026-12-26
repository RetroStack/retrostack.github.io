/**
 * Turning a row into something a musician reads.
 *
 * Rows are the tool's one unit of time, but nobody counts in rows — every DAW
 * and tracker shows bar and beat, and a beginner following a tutorial needs the
 * same numbers the tutorial uses.
 */

import type { SongTempo } from "@/tools/chiptune/lib/types";

export interface BarBeat {
  /** One-based, as every music tool counts them. */
  bar: number;
  beat: number;
  /** Rows into the beat, zero-based — this one is a subdivision, not a count. */
  row: number;
}

export function rowsPerBarOf(tempo: SongTempo): number {
  return Math.max(1, tempo.rowsPerBeat * tempo.beatsPerBar);
}

/** Split an absolute row into bar, beat and row-within-beat. */
export function barBeatOf(absoluteRow: number, tempo: SongTempo): BarBeat {
  const rowsPerBeat = Math.max(1, tempo.rowsPerBeat);
  const perBar = rowsPerBarOf(tempo);
  const row = Math.max(0, Math.floor(absoluteRow));

  return {
    bar: Math.floor(row / perBar) + 1,
    beat: Math.floor((row % perBar) / rowsPerBeat) + 1,
    row: row % rowsPerBeat,
  };
}

/** `bar:beat:row`, zero-padded so the readout does not jitter as it counts. */
export function formatBarBeat(absoluteRow: number, tempo: SongTempo): string {
  const { bar, beat, row } = barBeatOf(absoluteRow, tempo);
  return `${String(bar).padStart(3, "0")}:${beat}:${String(row).padStart(2, "0")}`;
}

/** Seconds per row at this tempo, ignoring swing. */
export function secondsPerRow(tempo: SongTempo): number {
  return 60 / Math.max(1, tempo.bpm * Math.max(1, tempo.rowsPerBeat));
}

/** How long a span of rows lasts, for duration readouts. */
export function rowsToSeconds(rows: number, tempo: SongTempo): number {
  return Math.max(0, rows) * secondsPerRow(tempo);
}

/** A swing as a song may have it: 0 is straight, 1 delays every second row by half a row. */
function swingOf(swing: number): number {
  return Number.isFinite(swing) ? Math.max(0, Math.min(1, swing)) : 0;
}

/**
 * How far a place in a pair of rows is moved by swing, in rows: nothing at
 * the start of the pair, the whole delay at its second row, nothing again at
 * its end. Rows are counted from the start of the song, and pair up from 0.
 */
function swingDelay(row: number, swing: number): number {
  const into = row - Math.floor(row / 2) * 2;
  return (into <= 1 ? into : 2 - into) * (swing / 2);
}

/**
 * Where a row falls, in ticks, with the song's swing.
 *
 * Swing delays every second row by its share of half a row: the first row of
 * a pair is that much longer and the second that much shorter, so a pair is
 * as long as two rows and a song is as long as it was. The place is worked
 * out from the row alone, which is what lets a render be cut into chunks
 * anywhere. With no swing it is the row times the ticks in one, to the bit.
 */
export function rowToTick(row: number, ticksPerRow: number, swing: number): number {
  const share = swingOf(swing);
  if (share === 0) return row * ticksPerRow;
  return row * ticksPerRow + swingDelay(row, share) * ticksPerRow;
}

/** The row a tick falls in, with the song's swing: `rowToTick` the other way round. */
export function tickToRow(tick: number, ticksPerRow: number, swing: number): number {
  if (!(ticksPerRow > 0)) return 0;
  const rows = tick / ticksPerRow;
  const share = swingOf(swing);
  if (share === 0) return rows;
  const pair = Math.floor(rows / 2) * 2;
  const into = rows - pair;
  // The first row of the pair lasts this long, and the second what is left of two.
  const first = 1 + share / 2;
  return pair + (into <= first ? into / first : 1 + (into - first) / (2 - first));
}
