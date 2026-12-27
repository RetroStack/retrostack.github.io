/**
 * Adding a song to the library, the ways the pages around the editor do it.
 *
 * The new-song, import and shared pages each saved a song and opened it in
 * the editor; the save is here so their buttons and the agent's tools add a
 * song the same way, and the page or the tool decides where to go next.
 * Duplicate is here too, for the library's card, the editor's toolbar and the
 * tool both pages give an agent.
 *
 * @module tools/chiptune/lib/library/songActions
 */

import type { SongTemplate } from "@/tools/chiptune/lib/content/templates";
import { asImportedSong } from "@/tools/chiptune/lib/export/songFile";
import { setTempo } from "@/tools/chiptune/lib/model/reducers";
import { toSerializedSong, type IChiptuneStorage, type SerializedSong } from "@/tools/chiptune/lib/storage/interfaces";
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

/** What a copy of a song is called until it is given a name of its own. */
export const copyName = (name: string) => `${name} (Copy)`;

/** What duplicating needs of a library: the hook's result and the store both fit. */
interface SongCopies {
  getById(id: string): Promise<SerializedSong | null>;
  saveAs(song: SerializedSong, name: string): Promise<string>;
}

/**
 * Save a copy of the song handed in, under the name given or the song's own
 * with "(Copy)". The song is saved as it is handed over, so the editor's copy
 * has the changes it has not saved. Returns the copy's id.
 */
export function saveSongCopy(library: Pick<SongCopies, "saveAs">, song: SerializedSong, name?: string): Promise<string> {
  return library.saveAs(song, name ?? copyName(song.metadata.name));
}

/** Duplicate a song of the library. Returns the copy's id, or null when the song is gone. */
export async function duplicateSong(library: SongCopies, id: string, name?: string): Promise<string | null> {
  const song = await library.getById(id);
  return song ? saveSongCopy(library, song, name) : null;
}
