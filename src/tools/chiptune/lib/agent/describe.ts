/**
 * Songs as an agent reads them: what the library cards and the song pages
 * show, as JSON.
 *
 * @module tools/chiptune/lib/agent/describe
 */

import { formatChips, formatDuration, toSongListItem, type SongListItem } from "@/tools/chiptune/lib/library/listItem";
import { toSerializedSong } from "@/tools/chiptune/lib/storage/interfaces";
import type { Song } from "@/tools/chiptune/lib/types";

/** A library card. */
export function describeSongItem(item: SongListItem) {
  return {
    id: item.id,
    name: item.name,
    author: item.author ?? null,
    description: item.description ?? null,
    chips: formatChips(item.chipsKey),
    tracks: item.trackCount,
    bars: item.bars,
    bpm: item.bpm,
    duration: formatDuration(item.durationSeconds),
    tags: item.tags ?? [],
    pinned: item.isPinned === true,
    builtIn: item.isBuiltIn === true,
    updatedAt: new Date(item.updatedAt).toISOString(),
  };
}

/** A song that is not (yet) in the library, as the shared and import pages show it. */
export function describeSong(song: Song) {
  const card = describeSongItem(toSongListItem(toSerializedSong(song)));
  const { name, author, description, chips, tracks, bars, bpm, duration } = card;
  return { name, author, description, chips, tracks, bars, bpm, duration };
}
