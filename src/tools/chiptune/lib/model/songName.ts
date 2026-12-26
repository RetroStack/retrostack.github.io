/**
 * A song's name, as somebody typed it, and how long it may be.
 *
 * The New Song page, the Song Settings box, the library's dialogs and the
 * agent's tools all take a song's name, and all hold it to this.
 *
 * @module tools/chiptune/lib/model/songName
 */

/** The longest a song's name may be, wherever one is given. */
export const SONG_NAME_MAX_LENGTH = 100;

/** The name without the space around it and no longer than a name may be, or null where nothing is left. */
export function songNameFrom(typed: string): string | null {
  const name = typed.trim().slice(0, SONG_NAME_MAX_LENGTH).trim();
  return name === "" ? null : name;
}
