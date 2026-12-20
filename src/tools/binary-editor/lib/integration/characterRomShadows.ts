/**
 * Records the binary editor used to write under `char-<set id>`.
 *
 * A character set opens here as the document `char-<set id>`, and for a time
 * saving it wrote a record of that id into the binary store. Nothing read it
 * back: opening the id always goes to the set. So each such record holds
 * edits somebody made and could not get at.
 *
 * They are turned into ordinary documents - their own id and name, no tie to
 * the set - which the library lists and the editor opens. A record is only
 * ever dropped when it holds exactly what its set holds.
 */

import type { CharacterRomAdapter } from "@/tools/binary-editor/lib/integration/characterRomAdapter";
import type { BinaryDocument, SerializedBinaryDocument } from "@/tools/binary-editor/lib/types";

/** The slice of the binary store this needs. */
export interface ShadowStorage {
  getAllSerializedDocuments(): Promise<SerializedBinaryDocument[]>;
  loadDocument(id: string): Promise<BinaryDocument | null>;
  saveDocument(doc: BinaryDocument): Promise<unknown>;
  deleteDocument(id: string): Promise<unknown>;
}

const SHADOW_PREFIX = "char-";

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((byte, index) => byte === b[index]);
}

/**
 * Recover every such record, and answer with how many became documents.
 *
 * Safe to run on every load and to stop half way: the copy has an id made
 * from the record's, so a second run writes the same document again rather
 * than another one, and the record is removed only after its copy is stored.
 * A record that cannot be dealt with now - its set unreadable, the store
 * full - is left exactly where it is for the next run.
 */
export async function recoverCharacterRomShadows(storage: ShadowStorage, adapter: CharacterRomAdapter): Promise<number> {
  const listed = await storage.getAllSerializedDocuments();
  const shadowIds = listed.map((doc) => doc.metadata.id).filter((id) => id.startsWith(SHADOW_PREFIX));

  let recovered = 0;
  for (const id of shadowIds) {
    try {
      const record = await storage.loadDocument(id);
      if (!record) continue;

      // Read before anything is decided. If this throws, nothing is known
      // about what the set holds, and the record stays.
      const current = await adapter.getAsBinaryDocument(id.slice(SHADOW_PREFIX.length));
      const hasEdits = !current || !sameBytes(current.data, record.data);

      if (hasEdits) {
        const newId = `recovered-${id}`;
        const name = `${record.name} (binary edits)`;
        await storage.saveDocument({
          ...record,
          id: newId,
          name,
          metadata: {
            ...record.metadata,
            id: newId,
            name,
            origin: "created",
            linkedCharacterSetId: undefined,
            characterEditorId: undefined,
            isBuiltIn: false,
          },
        });
      }
      await storage.deleteDocument(id);
      if (hasEdits) recovered += 1;
    } catch {
      // Left for the next run. The record is intact, and listed until then.
    }
  }
  return recovered;
}
