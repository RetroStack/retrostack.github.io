/**
 * A song as a file
 *
 * The payload is the song as a `.rsong.json` file holds it
 * (`lib/export/songFile.ts`), so the file downloads from Files as a song the
 * Import page reads, and a song file put into Files is one the library lists.
 * The rest is the file system's:
 *
 * | Song                          | File                                         |
 * |-------------------------------|----------------------------------------------|
 * | `metadata.id`                 | the node's id (`VfsWriteOptions.id`)         |
 * | the song, with its metadata   | the payload, in the song file's envelope     |
 * | `metadata.name`               | in the payload; meta keeps the file name it  |
 * |                               | was saved under                              |
 * | `metadata.isPinned`, `tags`   | the node's user-owned fields                 |
 *
 * The name and the file name are not the same: a song's name is free text,
 * and two songs may share one. A file that is renamed in Files no longer has
 * the name it was saved under, and then the file's name is the song's.
 *
 * A file this tool wrote is read as its own store's records always were. Any
 * other file of the type (an upload, a file whose type was changed) is
 * somebody else's JSON: it goes through the validator the Import page uses,
 * is never a built-in, and is no song at all where the validator says so.
 *
 * Pure, so the mapping can be read and tested without a file system.
 *
 * @module tools/chiptune/lib/storage/vfsMapping
 */

import { resolveExtension } from "@/core/vfs/lib/fileTypes";
import { stripExtension, toValidName } from "@/core/vfs/lib/path";
import type { VfsFile, VfsNode, VfsPayload } from "@/core/vfs/lib/types";
import { SONG_FILE_EXTENSION, songInFile, toSongFile } from "@/tools/chiptune/lib/export/songFile";
import { validateSong } from "@/tools/chiptune/lib/model/validate";
import { chipsKeyFor, type SerializedSong } from "@/tools/chiptune/lib/storage/interfaces";
import { CHIPTUNE_SONG_TOOL_ID } from "@/tools/chiptune/lib/storage/keys";
import type { Song, SongMetadata } from "@/tools/chiptune/lib/types";

/** What a song's file keeps beside the song. */
export interface SongFileMeta {
  /** The file name the song's name was saved under. Another name on the file means it was renamed in Files. */
  savedAs?: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** A song's metadata without the pin and the tags, which are the file's to hold. */
function withoutNodeFields(metadata: SongMetadata): Omit<SongMetadata, "isPinned" | "tags"> {
  const copy = { ...metadata };
  delete copy.isPinned;
  delete copy.tags;
  return copy;
}

/** The file name a song is saved under: its name, made into one a file can have. */
export function fileNameFor(song: Pick<Song, "metadata">): string {
  return `${toValidName(song.metadata.name, "Untitled")}.${SONG_FILE_EXTENSION}`;
}

/** The song's name: the one it was saved with, unless its file has been renamed since. */
export function nameOf(node: VfsNode, meta: SongFileMeta, savedName: unknown): string {
  if (typeof savedName === "string" && meta.savedAs === node.name) return savedName;
  return stripExtension(node.name, resolveExtension(node.name));
}

/** The payload a song is stored as: the song file, without what the node holds for it. */
export function payloadFor(song: Song): VfsPayload {
  // Only the domain model: an index field of the old store is not part of a song file.
  const file = toSongFile({
    schemaVersion: song.schemaVersion,
    metadata: withoutNodeFields(song.metadata),
    tempo: song.tempo,
    lengthBars: song.lengthBars,
    key: song.key,
    chords: song.chords,
    sections: song.sections,
    tracks: song.tracks,
    patterns: song.patterns,
    instruments: song.instruments,
    master: song.master,
  });
  // Through JSON, as it is stored: a copy the editor's later changes do not reach, with no `undefined` in it.
  return { encoding: "json", data: JSON.parse(JSON.stringify(file)) as unknown };
}

export function metaFor(savedAs: string): Record<string, unknown> {
  return { savedAs } satisfies SongFileMeta;
}

/** A timestamp a stored song carries, or the file's own where it carries none. */
const timestamp = (value: unknown, fallback: number): number => (typeof value === "number" && Number.isFinite(value) ? value : fallback);

/**
 * The song a file holds, as the library takes one, or null for a file that
 * holds none: not JSON, not a song, or a song the validator cannot read.
 */
export function songOf({ node, meta, payload }: VfsFile): SerializedSong | null {
  if (payload.encoding !== "json") return null;
  const candidate = songInFile(payload.data);
  const own = node.toolId === CHIPTUNE_SONG_TOOL_ID;
  const song = own ? (isRecord(candidate) && isRecord(candidate.metadata) ? (candidate as unknown as Song) : null) : validateSong(candidate).song;
  if (!song) return null;

  const stored = withoutNodeFields(song.metadata);
  const metadata: SongMetadata = {
    ...stored,
    id: node.id,
    name: nameOf(node, meta.meta as SongFileMeta, stored.name),
    // The validator stamps a song that has no dates with the time of the read: a file's own dates stay put.
    createdAt: own ? timestamp(stored.createdAt, node.createdAt) : node.createdAt,
    updatedAt: own ? timestamp(stored.updatedAt, node.updatedAt) : node.updatedAt,
    ...(node.isPinned && { isPinned: true }),
    ...(node.tags.length > 0 && { tags: [...node.tags] }),
    // Only this tool's own seeding makes a built-in; a file cannot declare itself one.
    isBuiltIn: own ? stored.isBuiltIn : false,
  };
  if (metadata.isBuiltIn === undefined) delete metadata.isBuiltIn;
  const whole = { ...song, metadata };
  return { ...whole, chipsKey: Array.isArray(whole.tracks) ? chipsKeyFor(whole) : "" };
}
