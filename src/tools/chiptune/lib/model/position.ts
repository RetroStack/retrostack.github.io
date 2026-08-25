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

/** The first row of a bar, one-based to match what the readout shows. */
export function rowOfBar(bar: number, tempo: SongTempo): number {
  return Math.max(0, bar - 1) * rowsPerBarOf(tempo);
}

/** Seconds per row at this tempo, ignoring swing. */
export function secondsPerRow(tempo: SongTempo): number {
  return 60 / Math.max(1, tempo.bpm * Math.max(1, tempo.rowsPerBeat));
}

/** How long a span of rows lasts, for duration readouts. */
export function rowsToSeconds(rows: number, tempo: SongTempo): number {
  return Math.max(0, rows) * secondsPerRow(tempo);
}
