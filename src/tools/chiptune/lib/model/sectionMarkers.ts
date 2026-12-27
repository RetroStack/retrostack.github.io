/**
 * Section markers: the names over the arrangement's ruler.
 *
 * A marker belongs to a bar, since that is where a section starts, and a bar
 * holds one: two on a bar would be drawn one over the other. The reducers
 * that add, change and remove a marker are in `reducers.ts`; what a name and
 * a place may be is here, for the ruler and the agent's tool alike.
 *
 * @module tools/chiptune/lib/model/sectionMarkers
 */

import { rowsPerBarOf } from "@/tools/chiptune/lib/model/position";
import type { SectionMarker, Song } from "@/tools/chiptune/lib/types";

/** The longest a section's name may be: it is drawn in the ruler, over its bar. */
export const SECTION_NAME_MAX_LENGTH = 40;

/** What a marker is called until it is named. */
export const DEFAULT_SECTION_NAME = "Section";

/** The colours markers are given in turn: the ones the templates' sections have. */
export const SECTION_COLORS = ["#00f5ff", "#9d4edd", "#ff2a6d", "#ffb800"] as const;

/** The name without the space around it and no longer than a name may be, or null where nothing is left. */
export function sectionNameFrom(typed: string): string | null {
  const name = typed.trim().slice(0, SECTION_NAME_MAX_LENGTH).trim();
  return name === "" ? null : name;
}

/** The first row of the bar a row is in; never before the song starts. */
export function barStartOf(song: Song, row: number): number {
  const rowsPerBar = rowsPerBarOf(song.tempo);
  return Math.max(0, Math.floor(row / rowsPerBar) * rowsPerBar);
}

/** The marker that starts on the bar a row is in, or null. `except` leaves one marker out: the one being moved. */
export function sectionOnBar(song: Song, row: number, except?: string): SectionMarker | null {
  const start = barStartOf(song, row);
  return song.sections.find((section) => section.id !== except && barStartOf(song, section.startRow) === start) ?? null;
}

/** What is said when a marker is put on a bar that has one. */
export const sectionTaken = (bar: number, name: string) => `Bar ${bar} already has the section "${name}".`;

/** The bar a row is in, counted from 1 as the ruler counts. */
export function barNumberOf(song: Song, row: number): number {
  return Math.floor(barStartOf(song, row) / rowsPerBarOf(song.tempo)) + 1;
}
