/**
 * A song's details, as they are stored: what the library's Edit Metadata and
 * the agent's `chiptune_update_song` both hold an edit to.
 *
 * @module tools/chiptune/lib/library/songDetails
 */

import { songNameFrom } from "@/tools/chiptune/lib/model/songName";
import type { SongMetadata } from "@/tools/chiptune/lib/types";

/** The details of a song that its library card and the search read. */
export type SongDetails = Pick<SongMetadata, "name" | "description" | "author" | "tags">;

/** The details as somebody gave them: any of the four, each as typed. */
export interface TypedSongDetails {
  name?: string;
  description?: string;
  author?: string;
  tags?: readonly string[];
}

const text = (typed: string) => typed.trim() || undefined;

/**
 * What to lay over a song's details: only what was given, without the space
 * around it. An emptied description or author is named with no value, so the
 * song is left with none, and a tag is kept once however it is written.
 * Null where a name was given with nothing in it: a song needs one.
 */
export function songDetailsFrom(typed: TypedSongDetails): Partial<SongDetails> | null {
  const details: Partial<SongDetails> = {};
  if (typed.name !== undefined) {
    const name = songNameFrom(typed.name);
    if (name === null) return null;
    details.name = name;
  }
  if (typed.description !== undefined) details.description = text(typed.description);
  if (typed.author !== undefined) details.author = text(typed.author);
  if (typed.tags !== undefined) {
    const tags: string[] = [];
    for (const tag of typed.tags.map((given) => given.trim())) {
      if (tag !== "" && !tags.some((kept) => kept.toLowerCase() === tag.toLowerCase())) tags.push(tag);
    }
    details.tags = tags;
  }
  return details;
}
