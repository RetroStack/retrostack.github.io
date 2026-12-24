/**
 * The library's storage.
 *
 * Character sets live in the virtual filesystem, so this is the adapter over
 * it. The `CharacterStorage` in `storage.ts` is the IndexedDB store an earlier
 * release saved sets in: the adoption of those reads through it for as long
 * as the old store is kept, and nothing else does.
 *
 * It has a module to itself because the binary editor loads it, lazily, to
 * list character ROMs, and should not load the old store's code with it.
 *
 * @module tools/character-editor/lib/storage/characterStorage
 */
import type { ICharacterSetStorage } from "@/tools/character-editor/lib/storage/interfaces";
import { VfsCharacterSetStorage } from "@/tools/character-editor/lib/storage/vfsCharacterSetStorage";

export const characterStorage: ICharacterSetStorage = new VfsCharacterSetStorage();
