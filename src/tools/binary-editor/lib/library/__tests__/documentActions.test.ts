import { takePendingFile } from "@/core/lib/rom/handoff";
import { createSerializedDocument } from "@/tools/binary-editor/lib/__tests__/testUtils";
import {
  applyMetadataEdit,
  characterEditorHref,
  duplicateDocument,
  editorHref,
  exportHref,
  handOffFile,
  isQuotaError,
  openFileInEditor,
  saveFailureMessage,
  editHref,
  mergeDetails,
  readRomArgument,
} from "@/tools/binary-editor/lib/library/documentActions";
import { SESSION_TRANSFER_LIMIT } from "@/tools/binary-editor/lib/storage/keys";
import type { BinaryDocument, SerializedBinaryDocument } from "@/tools/binary-editor/lib/types";

const binary = createSerializedDocument("Boot", { id: "boot", source: "a dump", manufacturer: "Acme", isPinned: true });
const characterRom = createSerializedDocument("Font", { id: "char-cs-1", origin: "character-editor", linkedCharacterSetId: "cs-1" });
const lookup = {
  isCharacterRom: (doc: SerializedBinaryDocument) => doc.metadata.origin === "character-editor",
  getCharacterSetId: (doc: SerializedBinaryDocument) => doc.metadata.linkedCharacterSetId ?? null,
};

describe("where a document opens", () => {
  it("is written once: the editor's page, with the document's id", () => {
    expect(editHref("doc-1")).toBe("/tools/binary-rom-editor/edit?id=doc-1");
  });

  it("opens a binary document in the editor by its id, and a character ROM by its character set", () => {
    expect(editorHref(lookup, binary)).toBe("/tools/binary-rom-editor/edit?id=boot");
    expect(editorHref(lookup, characterRom)).toBe("/tools/binary-rom-editor/edit?charSetId=cs-1");
  });

  it("opens only a character ROM in the Character Editor", () => {
    expect(characterEditorHref(lookup, characterRom)).toBe("/tools/character-rom-editor/edit?id=cs-1");
    expect(characterEditorHref(lookup, binary)).toBeNull();
  });

  it("exports a document by its id", () => {
    expect(exportHref("boot")).toBe("/tools/binary-rom-editor/export?id=boot");
  });

  // An id is read from the address a page was opened with, and went back into
  // an address as it stood: export?id=x%26charSetId%3Dy gave an Edit link to
  // edit?id=x&charSetId=y, which is another document's.
  it("writes an id into the address as one value, whatever is in it", () => {
    const odd = { ...binary, metadata: { ...binary.metadata, id: "x&charSetId=y" } };
    const oddRom = { ...characterRom, metadata: { ...characterRom.metadata, linkedCharacterSetId: "cs 1#top&id=2" } };

    expect(editHref("x&charSetId=y")).toBe("/tools/binary-rom-editor/edit?id=x%26charSetId%3Dy");
    expect(exportHref("a b#c")).toBe("/tools/binary-rom-editor/export?id=a%20b%23c");
    expect(editorHref(lookup, odd)).toBe("/tools/binary-rom-editor/edit?id=x%26charSetId%3Dy");
    expect(editorHref(lookup, oddRom)).toBe("/tools/binary-rom-editor/edit?charSetId=cs%201%23top%26id%3D2");
    expect(characterEditorHref(lookup, oddRom)).toBe("/tools/character-rom-editor/edit?id=cs%201%23top%26id%3D2");
  });

  it("reads back from the address as the id it was", () => {
    for (const id of ["x&charSetId=y", "a b#c", "50%", "boot"]) {
      expect(new URL(editHref(id), "https://example.test").searchParams.get("id")).toBe(id);
      expect(new URL(exportHref(id), "https://example.test").searchParams.get("id")).toBe(id);
    }
  });
});

describe("duplicateDocument", () => {
  const loaded = { id: "x", name: "Boot" } as BinaryDocument;
  const library = () => ({
    getById: jest.fn(async (id: string) => (id === "boot" ? loaded : null)),
    loadCharacterRom: jest.fn(async (id: string) => (id === "cs-1" ? { ...loaded, name: "Font" } : null)),
    saveAs: jest.fn(async () => "new-id"),
  });

  it("saves a copy named after the original", async () => {
    const lib = library();
    await expect(duplicateDocument(lib, "boot")).resolves.toBe("new-id");
    expect(lib.saveAs).toHaveBeenCalledWith(loaded, "Boot (Copy)");
  });

  it("reads a character ROM through its character set, under the name given", async () => {
    const lib = library();
    await duplicateDocument(lib, "char-cs-1", "Mine");
    expect(lib.loadCharacterRom).toHaveBeenCalledWith("cs-1");
    expect(lib.saveAs).toHaveBeenCalledWith(expect.objectContaining({ name: "Font" }), "Mine");
  });

  it("saves nothing for a document that is gone", async () => {
    const lib = library();
    await expect(duplicateDocument(lib, "gone")).resolves.toBeNull();
    expect(lib.saveAs).not.toHaveBeenCalled();
  });
});

describe("applyMetadataEdit", () => {
  it("trims the details, drops blanks and empty tags, and stamps the change", () => {
    const before = Date.now();
    const edited = applyMetadataEdit(binary.metadata, { name: " Boot ROM ", description: "  ", manufacturer: " Zilog ", system: "", tags: [] });
    expect(edited).toMatchObject({ id: "boot", name: "Boot ROM", manufacturer: "Zilog", isPinned: true });
    expect(edited.description).toBeUndefined();
    expect(edited.system).toBeUndefined();
    expect(edited.tags).toBeUndefined();
    expect(edited.updatedAt).toBeGreaterThanOrEqual(before);
  });

  it("credits the user when no source is given, as Edit Metadata does", () => {
    expect(applyMetadataEdit(binary.metadata, { name: "Boot" }).source).toBe("yourself");
    expect(applyMetadataEdit(binary.metadata, { name: "Boot", source: "a dump" }).source).toBe("a dump");
  });

  it("pins and unpins when asked, and otherwise keeps the pin", () => {
    expect(applyMetadataEdit(binary.metadata, { name: "Boot", isPinned: false }).isPinned).toBe(false);
    expect(applyMetadataEdit(characterRom.metadata, { name: "Font" }).isPinned).toBe(false);
  });
});

describe("mergeDetails", () => {
  const metadata = createSerializedDocument("kernal", { description: "The KERNAL", system: "C64", tags: ["rom"], isPinned: true }).metadata;

  it("lays the details given over the ones there, and keeps the rest", () => {
    const merged = mergeDetails(metadata, { name: " Kernal v3 ", chip: "901227-03" });

    expect(merged).toMatchObject({ name: "Kernal v3", description: "The KERNAL", system: "C64", chip: "901227-03", tags: ["rom"], isPinned: true });
  });

  it("takes an empty text for a detail that is cleared, as Edit Metadata does", () => {
    expect(mergeDetails(metadata, { description: "" }).description).toBeUndefined();
  });

  it("pins or unpins only when told to", () => {
    expect(mergeDetails(metadata, {}).isPinned).toBe(true);
    expect(mergeDetails(metadata, {}, false).isPinned).toBe(false);
  });
});

describe("readRomArgument", () => {
  it("gives an agent's file as bytes, with its name", async () => {
    const read = await readRomArgument({ base64: btoa("ROM!"), name: "tiny.bin" });

    expect([...read.bytes]).toEqual([82, 79, 77, 33]);
    expect(read.name).toBe("tiny.bin");
  });
});

describe("handing a file to the editor", () => {
  it("leaves the bytes and name for the editor page to take", () => {
    handOffFile(new Uint8Array([1, 2, 3]), "boot.rom");
    expect(takePendingFile()).toEqual({ data: "AQID", fileName: "boot.rom" });
  });

  it("tells a full session storage from other failures", () => {
    expect(isQuotaError(new DOMException("full", "QuotaExceededError"))).toBe(true);
    expect(isQuotaError(new DOMException("full", "NS_ERROR_DOM_QUOTA_REACHED"))).toBe(true);
    expect(isQuotaError(new Error("QuotaExceededError"))).toBe(false);
    // The legacy code, which is all some browsers set, and an error that is
    // not a DOMException: both were read as "not quota" and reported as a
    // generic failure with no hint that space is the problem.
    expect(isQuotaError({ code: 22 })).toBe(true);
    expect(isQuotaError(Object.assign(new Error("full"), { name: "QuotaExceededError" }))).toBe(true);
  });
});

describe("saveFailureMessage", () => {
  it("gives the reason a save failed", () => {
    expect(saveFailureMessage(new Error("database is closed"))).toBe("Could not add it to the library: database is closed");
  });

  it("says what helps when the browser's storage is full", () => {
    expect(saveFailureMessage(new DOMException("full", "QuotaExceededError"))).toBe(
      "Could not add it to the library: the browser's storage is full. Delete documents you no longer need, then try again.",
    );
  });

  it("says that storage is unavailable where the browser withholds it", () => {
    expect(saveFailureMessage(new DOMException("denied", "SecurityError"))).toBe(
      "Could not add it to the library: the browser's storage is unavailable (private mode, or site data is blocked).",
    );
  });

  it("still ends in a sentence when the failure carries no reason", () => {
    expect(saveFailureMessage(undefined)).toBe("Could not add it to the library: it could not be saved.");
  });
});


/*
 * Where a file goes on its way to the editor: staged in the session for one
 * that fits, and to the library for one that does not.
 */
describe("openFileInEditor", () => {
  const save = jest.fn<Promise<void>, [BinaryDocument]>(async () => {});
  beforeEach(() => {
    sessionStorage.clear();
    save.mockClear();
  });

  it("stages a file that fits, and goes to the editor without a document", async () => {
    const opened = await openFileInEditor(new Uint8Array([1, 2, 3]), "boot.rom", { baseAddress: 0xc000 }, save);

    expect(opened).toEqual({ href: "/tools/binary-rom-editor/edit" });
    expect(save).not.toHaveBeenCalled();
    expect(sessionStorage.length).toBeGreaterThan(0);
  });

  it("saves a file over the session's limit as a document, with what the file said of itself", async () => {
    const bytes = new Uint8Array(SESSION_TRANSFER_LIMIT + 1);
    bytes.set([0x4e, 0x45, 0x53, 0x1a]);

    const opened = await openFileInEditor(bytes, "game.nes", { baseAddress: 0x8000 }, save);

    const doc = save.mock.calls[0]![0];
    expect(opened).toEqual({ href: `/tools/binary-rom-editor/edit?id=${doc.id}`, id: doc.id });
    expect(doc).toMatchObject({ name: "game", metadata: { fileName: "game.nes", fileSize: bytes.length, baseAddress: 0x8000 } });
    // The regions its header identifies come with it, as they do for a staged file.
    expect(doc.regions.map((region) => region.name)).toEqual(["Header"]);
    expect(sessionStorage.length).toBe(0);
  });

  it("says that it was the library that refused, and keeps its reason", async () => {
    save.mockRejectedValueOnce(new Error("The storage is full."));

    await expect(openFileInEditor(new Uint8Array(SESSION_TRANSFER_LIMIT + 1), "big.rom", undefined, save)).rejects.toMatchObject({
      name: "LibrarySaveError",
      cause: expect.objectContaining({ message: "The storage is full." }),
    });
  });

  it("goes to the library for a file that fits when the session has no room left, and not for another failure", async () => {
    const setItem = jest.spyOn(Storage.prototype, "setItem");
    setItem.mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    expect(await openFileInEditor(new Uint8Array([1]), "boot.rom", undefined, save)).toMatchObject({ id: save.mock.calls[0]![0].id });

    setItem.mockImplementation(() => {
      throw new Error("nope");
    });
    await expect(openFileInEditor(new Uint8Array([1]), "boot.rom", undefined, save)).rejects.toThrow("nope");
    expect(save).toHaveBeenCalledTimes(1);
    setItem.mockRestore();
  });
});
