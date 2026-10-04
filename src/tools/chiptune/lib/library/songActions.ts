/**
 * Adding a song to the library, the ways the pages around the editor do it.
 *
 * The new-song, import and shared pages each saved a song and opened it in
 * the editor; the save is here so their buttons and the agent's tools add a
 * song the same way, and the page or the tool decides where to go next.
 *
 * @module tools/chiptune/lib/library/songActions
 */

import type { SongTemplate } from "@/tools/chiptune/lib/content/templates";
import { asImportedSong } from "@/tools/chiptune/lib/export/songFile";
import { setTempo } from "@/tools/chiptune/lib/model/reducers";
import { toSerializedSong, type IChiptuneStorage } from "@/tools/chiptune/lib/storage/interfaces";
import { chiptuneStorage } from "@/tools/chiptune/lib/storage/storage";
import type { Song } from "@/tools/chiptune/lib/types";

/** Build a song from a template, at the tempo asked for, and save it. Returns its id. */
export async function createSongFromTemplate(
  template: SongTemplate,
  name: string,
  bpm: number,
  storage: IChiptuneStorage = chiptuneStorage,
): Promise<string> {
  const built = template.build(name.trim() || "Untitled Song");
  const song = bpm === built.tempo.bpm ? built : setTempo(built, bpm).song;
  await storage.initialize();
  return storage.save(toSerializedSong(song));
}

/** Save a song that came from outside, a file or a link, as a new song of the user's own. Returns its id. */
export async function saveImportedSong(song: Song, storage: IChiptuneStorage = chiptuneStorage): Promise<string> {
  await storage.initialize();
  return storage.save(toSerializedSong(asImportedSong(song)));
}
