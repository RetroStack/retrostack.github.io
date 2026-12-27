/**
 * Chiptune Studio - songs in the file store
 *
 * A song is a file of type Song. It is written under the song's own id, so
 * whatever names the id (a link, a snapshot, an unsaved session) finds the
 * file. A new song goes into the Songs folder; one that is saved again goes
 * back to wherever its file is now.
 *
 * The library is every Song in the file store, whichever folder it is in.
 *
 * @module tools/chiptune/lib/storage/vfsSongs
 */

import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { resolveExtension } from "@/core/vfs/lib/fileTypes";
import { freeFileName, joinPath, parentOf } from "@/core/vfs/lib/path";
import type { VfsNode } from "@/core/vfs/lib/types";
import type { SerializedSong } from "@/tools/chiptune/lib/storage/interfaces";
import { CHIPTUNE_SONGS_FOLDER, CHIPTUNE_SONG_TOOL_ID, CHIPTUNE_SONG_TYPE_ID } from "@/tools/chiptune/lib/storage/keys";
import { fileNameFor, metaFor, nameOf, payloadFor, songOf, type SongFileMeta } from "@/tools/chiptune/lib/storage/vfsMapping";
import type { Song, SongMetadata } from "@/tools/chiptune/lib/types";

export type VfsSongStore = ReturnType<typeof createVfsSongStore>;

export function createVfsSongStore(fs: FileSystem) {
  /** A name in `folder` that no file but `id`'s own holds. */
  const freeName = (folder: string, wanted: string, id: string): string =>
    freeFileName(wanted, resolveExtension(wanted), (candidate) => {
      const holder = fs.stat(joinPath(folder, candidate));
      return holder !== null && holder.id !== id;
    });

  /** The pin and the tags, which a write neither sets on a new file nor changes on one that is there. */
  async function applyUserFields(node: VfsNode, { isPinned = false, tags = [] }: SongMetadata): Promise<void> {
    const sameTags = tags.length === node.tags.length && tags.every((tag, index) => tag === node.tags[index]);
    if (isPinned === node.isPinned && sameTags) return;
    await fs.setUserMeta(node.path, { isPinned, tags });
  }

  return {
    async save(song: Song): Promise<void> {
      const id = song.metadata.id;
      const existing = fs.statById(id);
      const wanted = fileNameFor(song);

      if (existing?.kind === "file") {
        // Renamed in the editor or the library: the file follows. Otherwise its name is left as it is.
        const stored = songOf(await fs.readFileById(existing.id));
        const { meta } = await fs.readMeta(existing.id);
        const sameName = stored !== null && nameOf(existing, meta as SongFileMeta, stored.metadata.name) === song.metadata.name;
        const name = sameName ? existing.name : freeName(parentOf(existing.path) ?? "/", wanted, existing.id);
        const at = name === existing.name ? existing : await fs.rename(existing.path, name);
        const written = await fs.writeFile(at.path, payloadFor(song), { toolId: CHIPTUNE_SONG_TOOL_ID, meta: metaFor(name) });
        await applyUserFields(written, song.metadata);
        return;
      }

      const name = freeName(CHIPTUNE_SONGS_FOLDER, wanted, id);
      const written = await fs.writeFile(joinPath(CHIPTUNE_SONGS_FOLDER, name), payloadFor(song), {
        id,
        createOnly: true,
        createParents: true,
        typeId: CHIPTUNE_SONG_TYPE_ID,
        toolId: CHIPTUNE_SONG_TOOL_ID,
        meta: metaFor(name),
      });
      await applyUserFields(written, song.metadata);
    },

    /** The song a file holds, or null: for an id no file has, a folder, and a file that holds no song. */
    async load(id: string): Promise<SerializedSong | null> {
      if (fs.statById(id)?.kind !== "file") return null;
      return songOf(await fs.readFileById(id));
    },

    async remove(id: string): Promise<void> {
      const node = fs.statById(id);
      if (node) await fs.remove(node.path);
    },

    /** Pin or unpin, without writing the song again. The new state, or null for an id no file has. */
    async togglePinned(id: string): Promise<boolean | null> {
      const node = fs.statById(id);
      if (!node) return null;
      await fs.setUserMeta(node.path, { isPinned: !node.isPinned });
      return !node.isPinned;
    },

    /** Every song, wherever its file is: one read for all of them. A file of the type that holds no song is left out. */
    async all(): Promise<SerializedSong[]> {
      const files = await fs.readFilesMany(fs.search({ typeIds: [CHIPTUNE_SONG_TYPE_ID] }).nodes.map((node) => node.id));
      return [...files.values()].map(songOf).filter((song): song is SerializedSong => song !== null);
    },
  };
}
