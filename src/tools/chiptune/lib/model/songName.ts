/**
 * A song's name, as somebody typed it: held to what a track's name is.
 *
 * @module tools/chiptune/lib/model/songName
 */

import { TRACK_NAME_MAX_LENGTH, trackNameFrom } from "@/tools/chiptune/lib/model/trackName";

/** As long as the New Song page lets a name be. */
export const SONG_NAME_MAX_LENGTH = TRACK_NAME_MAX_LENGTH;

/** The name without the space around it and no longer than a name may be, or null where nothing is left. */
export const songNameFrom: (typed: string) => string | null = trackNameFrom;
