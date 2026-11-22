/**
 * Putting the bundled character sets into the filesystem
 *
 * The library used to reconcile built-ins by hand on every load: read every
 * stored set, compare ids, compare versions, copy the user's pin and notes onto
 * the replacement, save. `seedBuiltin` does all of that, so this is only the
 * mapping from a built-in to a seed entry.
 *
 * **Identity moves from the id to the key.** A built-in used to be recognised
 * by its `metadata.id` matching a fixed string. A node's id is generated, so
 * the built-in's id becomes its `builtinKey` - which is what it was always
 * being used as, and which now survives a rename.
 *
 * External sets are seeded the same way. They are provided content the user did
 * not make, so read-only is right for them too, and fetching them is allowed to
 * fail silently: a library missing its optional extras is usable, and a library
 * that refuses to open because a fetch failed is not.
 *
 * @module tools/character-editor/lib/storage/seedCharacterSets
 */

import type { SerializedCharacterSet } from "@/core/lib/rom/types";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { joinPath } from "@/core/vfs/lib/path";
import type { VfsSeedEntry, VfsSeedReport } from "@/core/vfs/lib/types";
import {
  getBuiltInCharacterSetById,
  getBuiltInIds,
  getBuiltInVersion,
  getExternalCharacterSetById,
  getExternalIds,
} from "@/tools/character-editor/lib/defaults";
import { CHARACTER_SETS_FOLDER } from "@/tools/character-editor/lib/storage/keys";
import {
  CHARACTER_SET_TOOL_ID,
  CHARACTER_SET_TYPE_ID,
  facetsFor,
  fileNameFor,
  metaFor,
  payloadFor,
} from "@/tools/character-editor/lib/storage/vfsMapping";

/** A version for sets that carry none, so an update can still be published. */
const UNVERSIONED = 1;

export interface SeedCharacterSetsResult extends VfsSeedReport {
  /** False when the optional external sets could not be fetched. */
  externalsLoaded: boolean;
}

/** Turn one bundled set into something the filesystem can seed. */
export function seedEntryFor(builtInId: string, set: SerializedCharacterSet): VfsSeedEntry {
  return {
    path: joinPath(CHARACTER_SETS_FOLDER, fileNameFor(set.metadata.name)),
    payload: payloadFor(set),
    options: {
      typeId: CHARACTER_SET_TYPE_ID,
      toolId: CHARACTER_SET_TOOL_ID,
      builtinKey: builtInId,
      builtinVersion: getBuiltInVersion(builtInId) ?? UNVERSIONED,
      facets: facetsFor(set),
      meta: metaFor(set),
    },
  };
}

/**
 * Seed every bundled set, and the external ones if they can be fetched.
 *
 * A second call on an unchanged release writes nothing and reports every set
 * as unchanged, so this is safe on every page load. A bundled name the user
 * has taken for a file of their own is skipped and listed in `blocked`.
 */
export async function seedCharacterSets(fs: FileSystem): Promise<SeedCharacterSetsResult> {
  const entries: VfsSeedEntry[] = [];

  for (const id of getBuiltInIds()) {
    const set = getBuiltInCharacterSetById(id);
    if (set) entries.push(seedEntryFor(id, set));
  }

  let externalsLoaded = true;
  try {
    for (const id of await getExternalIds()) {
      const set = await getExternalCharacterSetById(id);
      if (set) entries.push(seedEntryFor(id, set));
    }
  } catch {
    // Optional extras. A library without them is usable; one that refuses to
    // open because a fetch failed is not.
    externalsLoaded = false;
  }

  const report = await fs.seedBuiltins(entries);
  return { ...report, externalsLoaded };
}
