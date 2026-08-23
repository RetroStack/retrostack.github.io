/**
 * Reproducers for the Save As / Duplicate defects.
 *
 * Three pages built their "new document" by hand and then called `save()`,
 * whose return type is `Promise<void>` — so the id they navigated to was
 * `undefined` and the editor landed on "Document not found". The fix routes
 * all of them through `saveAs()`, which must therefore own the full metadata
 * reset: a duplicate of a built-in document is a plain user document, not a
 * built-in, and it keeps no link back to the character editor.
 */

import { renderHook, waitFor } from "@testing-library/react";
import { useBinaryLibrary } from "@/tools/binary-editor/hooks/useBinaryLibrary";
import type { IBinaryLibraryStorage } from "@/tools/binary-editor/hooks/useBinaryLibrary";
import type { BinaryDocument } from "@/tools/binary-editor/lib/types";

function makeStorage() {
  const saved: BinaryDocument[] = [];
  const storage: IBinaryLibraryStorage = {
    getAllSerializedDocuments: async () => [],
    loadDocument: async () => null,
    saveDocument: async (doc) => {
      saved.push(doc);
    },
    deleteDocument: async () => {},
    toggleDocumentPinned: async () => {},
    updateDocumentMetadata: async () => {},
    documentNameExists: async () => false,
    renameDocument: async () => {},
  };
  return { storage, saved };
}

/** A built-in document linked to the character editor — the worst-case source. */
const builtInSource: BinaryDocument = {
  id: "builtin-1",
  name: "Built-in ROM",
  data: new Uint8Array([1, 2, 3]),
  metadata: {
    id: "builtin-1",
    name: "Built-in ROM",
    description: "Ships with the app",
    fileName: "builtin.bin",
    fileSize: 3,
    origin: "character-editor",
    isBuiltIn: true,
    linkedCharacterSetId: "cs-9",
    characterEditorId: "ce-9",
    createdAt: 1000,
    updatedAt: 1000,
  },
  regions: [],
  bookmarks: [],
};

describe("useBinaryLibrary saveAs", () => {
  it("returns the persisted document's id (the id Save As navigates to)", async () => {
    const { storage, saved } = makeStorage();
    const { result } = renderHook(() => useBinaryLibrary({ storage }));

    const newId = await result.current.saveAs(builtInSource, "My Copy");

    expect(newId).toBeDefined();
    expect(newId).not.toBe("builtin-1");
    await waitFor(() => expect(saved).toHaveLength(1));
    expect(saved[0].id).toBe(newId);
  });

  it("mints one id shared by doc.id and metadata.id (localStorage fallback keys on metadata.id)", async () => {
    const { storage, saved } = makeStorage();
    const { result } = renderHook(() => useBinaryLibrary({ storage }));

    const newId = await result.current.saveAs(builtInSource, "My Copy");

    expect(saved[0].id).toBe(newId);
    expect(saved[0].metadata.id).toBe(newId);
  });

  it("resets built-in and character-editor provenance: a duplicate is a plain user document", async () => {
    const { storage, saved } = makeStorage();
    const { result } = renderHook(() => useBinaryLibrary({ storage }));

    await result.current.saveAs(builtInSource, "My Copy");

    const meta = saved[0].metadata;
    expect(meta.isBuiltIn).toBe(false);
    expect(meta.origin).toBe("created");
    expect(meta.linkedCharacterSetId).toBeUndefined();
    expect(meta.characterEditorId).toBeUndefined();
    expect(meta.name).toBe("My Copy");
    expect(saved[0].name).toBe("My Copy");
  });

  it("applies a description override and otherwise keeps the source description", async () => {
    const { storage, saved } = makeStorage();
    const { result } = renderHook(() => useBinaryLibrary({ storage }));

    await result.current.saveAs(builtInSource, "A", { description: "Fresh words" });
    await result.current.saveAs(builtInSource, "B");

    expect(saved[0].metadata.description).toBe("Fresh words");
    expect(saved[1].metadata.description).toBe("Ships with the app");
  });

  it("does not mutate the source document", async () => {
    const { storage } = makeStorage();
    const { result } = renderHook(() => useBinaryLibrary({ storage }));

    await result.current.saveAs(builtInSource, "My Copy");

    expect(builtInSource.metadata.isBuiltIn).toBe(true);
    expect(builtInSource.metadata.linkedCharacterSetId).toBe("cs-9");
    expect(builtInSource.id).toBe("builtin-1");
  });
});
