/**
 * A note's velocity, as the pattern's toolbar shows and sets it.
 *
 * @module tools/chiptune/lib/model/velocity
 */

import type { Note } from "@/tools/chiptune/lib/types";

/** A velocity as a whole number of percent: "50%". */
export function formatVelocity(velocity: number): string {
  return `${Math.round(velocity * 100)}%`;
}

/**
 * The velocity of the selected notes: the one they share, or the loudest of
 * them where they differ. Null where none of the pattern's notes is selected.
 */
export function selectionVelocity(notes: readonly Note[], selected: ReadonlySet<string>): { velocity: number; mixed: boolean } | null {
  const velocities = notes.filter((note) => selected.has(note.id)).map((note) => note.velocity);
  if (velocities.length === 0) return null;
  return { velocity: Math.max(...velocities), mixed: velocities.some((velocity) => velocity !== velocities[0]) };
}
