/**
 * Putting the example songs in the library on a first visit.
 *
 * An empty library is a bad first impression for a tool nobody knows how to
 * use: there is nothing to press play on, and nothing to take apart to see how
 * a song is put together.
 */

import type { IKeyValueStorage } from "@/core/lib/storage/interfaces";
import { BUILTIN_SONGS_VERSION, builtinSongs } from "@/tools/chiptune/lib/content/builtinSongs";
import { toSerializedSong, type IChiptuneStorage } from "@/tools/chiptune/lib/storage/interfaces";
import { CHIPTUNE_STORAGE_KEY_BUILTIN_VERSION } from "@/tools/chiptune/lib/storage/keys";

export interface SeedResult {
  /** How many built-ins were written this time. */
  written: number;
  /** True when the library was already up to date. */
  skipped: boolean;
}

function readVersion(kv: IKeyValueStorage): number {
  const raw = kv.getItem(CHIPTUNE_STORAGE_KEY_BUILTIN_VERSION);
  const parsed = raw === null ? Number.NaN : Number.parseInt(raw, 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Write the built-in songs, once per version.
 *
 * A user's own copy of a built-in is never touched: duplicating one gives it a
 * new id, so re-seeding overwrites only records that are still marked built-in.
 * A built-in the user deleted comes back — they are examples, not documents, and
 * an accidental delete should not be permanent.
 */
export async function seedBuiltinSongs(storage: IChiptuneStorage, kv: IKeyValueStorage): Promise<SeedResult> {
  if (readVersion(kv) >= BUILTIN_SONGS_VERSION) return { written: 0, skipped: true };

  let written = 0;
  const now = Date.now();

  for (const song of builtinSongs()) {
    const existing = await storage.getById(song.metadata.id);
    // Someone has taken this id over — leave it alone rather than overwrite work.
    if (existing && existing.metadata.isBuiltIn !== true) continue;

    await storage.save(
      toSerializedSong({
        ...song,
        metadata: {
          ...song.metadata,
          createdAt: existing?.metadata.createdAt ?? now,
          updatedAt: now,
          // Pinning survives re-seeding, since it is the user's own choice.
          isPinned: existing?.metadata.isPinned,
        },
      }),
    );
    written += 1;
  }

  kv.setItem(CHIPTUNE_STORAGE_KEY_BUILTIN_VERSION, String(BUILTIN_SONGS_VERSION));
  return { written, skipped: false };
}
