/**
 * A track's name, as somebody typed it.
 *
 * The rail's rename box and the agent's `chiptune_edit_track` both take a
 * name, and both hold it to this.
 *
 * @module tools/chiptune/lib/model/trackName
 */

import type { Track } from "@/tools/chiptune/lib/types";

/** The longest a track's name may be, and a pattern's and an instrument's. */
export const TRACK_NAME_MAX_LENGTH = 80;

/** The name without the space around it and no longer than a name may be, or null where nothing is left. */
export function trackNameFrom(typed: string): string | null {
  const name = typed.trim().slice(0, TRACK_NAME_MAX_LENGTH).trim();
  return name === "" ? null : name;
}

/** What the Delete Track question says: what goes with the track, and that it can be taken back. */
export function deleteTrackMessage(track: Pick<Track, "name" | "clips">): string {
  const clips = track.clips.length;
  if (clips === 0) return `"${track.name}" is removed from the song. Undo brings it back.`;
  return `"${track.name}" and its ${clips === 1 ? "clip" : `${clips} clips`} are removed from the song. Undo brings them back.`;
}
