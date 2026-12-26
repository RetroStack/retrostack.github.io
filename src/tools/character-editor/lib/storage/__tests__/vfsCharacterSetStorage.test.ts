/**
 * The adapter has to satisfy `ICharacterSetStorage` exactly, because twenty-odd
 * call sites already speak it. These tests are about behaviour that call sites
 * depend on - and about the two places the filesystem changes it: `getAll`
 * returns summaries, and name uniqueness is now structural.
 */

import { VfsCharacterSetStorage } from "../vfsCharacterSetStorage";
import { bytesToBase64, facetsFor, metaFor, payloadFor } from "../vfsMapping";
import { CHARACTER_SETS_FOLDER } from "../keys";
import { createDefaultConfig, type SerializedCharacterSet } from "@/core/lib/rom/types";
import { FileSystem } from "@/core/vfs/lib/FileSystem";
import { MemoryBackend } from "@/core/vfs/lib/MemoryBackend";
import { VfsJournal } from "@/core/vfs/lib/journal";
import { createMemoryStorage } from "@/core/lib/storage/interfaces";
import { createMemoryFileSystem } from "@/core/vfs/lib/instance";

function set(overrides: Partial<SerializedCharacterSet["metadata"]> = {}): SerializedCharacterSet {
  return {
    metadata: {
      id: "",
      name: "PET",
      description: "",
      source: "",
      manufacturer: "Commodore",
      system: "PET",
      chip: "",
      locale: "",
      createdAt: 0,
      updatedAt: 0,
      isBuiltIn: false,
      ...overrides,
    },
    config: { ...createDefaultConfig(), width: 8, height: 8 },
    binaryData: bytesToBase64(new Uint8Array(16)),
  };
}

async function makeStorage(): Promise<{ storage: VfsCharacterSetStorage; fs: FileSystem }> {
  const fs = await createMemoryFileSystem();
  const storage = new VfsCharacterSetStorage(fs);
  await storage.initialize();
  return { storage, fs };
}

describe("VfsCharacterSetStorage", () => {
  it("makes the tool's folder up front, so the browser shows where sets go", async () => {
    const { fs } = await makeStorage();
    expect(fs.stat(CHARACTER_SETS_FOLDER)?.kind).toBe("folder");
  });

  // It said "indexeddb" whatever it was on, so the library's notice could never show.
  it("says where the sets are held: in the database, or in memory for a store that lasts the visit", async () => {
    const lasting = new VfsCharacterSetStorage(await createMemoryFileSystem());
    const visit = new VfsCharacterSetStorage(await createMemoryFileSystem({ persistent: false }));
    await lasting.initialize();
    await visit.initialize();

    expect([lasting.backend, visit.backend]).toEqual(["indexeddb", "memory"]);
  });

  /*
   * A set was always saved into the tool's own folder. Save As now asks where,
   * as every file dialog does, so a new set can be told its folder.
   */
  describe("a new set saved into a folder of the user's choosing", () => {
    it("is written there, under its name, and is listed with the library's other sets", async () => {
      const { storage, fs } = await makeStorage();
      await fs.ensureFolder("/Character ROMs/Projects");

      const id = await storage.save(set({ name: "Mine" }), { folder: "/Character ROMs/Projects" });

      expect(fs.statById(id)?.path).toBe("/Character ROMs/Projects/Mine.chr");
      expect((await storage.getAll()).map((entry) => entry.metadata.name)).toEqual(["Mine"]);
      expect((await storage.getById(id))?.metadata).toMatchObject({ name: "Mine", manufacturer: "Commodore" });
    });

    it("never replaces a set already there, and leaves that set as it was", async () => {
      const { storage, fs } = await makeStorage();
      await fs.ensureFolder("/Elsewhere");
      const first = await storage.save(set({ name: "Mine", system: "First" }), { folder: "/Elsewhere" });

      await expect(storage.save(set({ name: "mine", system: "Second" }), { folder: "/Elsewhere" })).rejects.toThrow('A character set named "mine" already exists.');

      expect((await storage.getById(first))?.metadata.system).toBe("First");
    });

    it("may share its name with a set in another folder", async () => {
      const { storage, fs } = await makeStorage();
      await fs.ensureFolder("/Elsewhere");
      await storage.save(set({ name: "Mine" }));

      const id = await storage.save(set({ name: "Mine" }), { folder: "/Elsewhere" });

      expect(fs.statById(id)?.path).toBe("/Elsewhere/Mine.chr");
      expect((await storage.getAll()).length).toBe(2);
    });

    it("stays where it is when saved again: the folder is asked of a new set alone", async () => {
      const { storage, fs } = await makeStorage();
      await fs.ensureFolder("/Elsewhere");
      const id = await storage.save(set({ name: "Mine" }), { folder: "/Elsewhere" });
      const saved = (await storage.getById(id))!;

      await storage.save({ ...saved, metadata: { ...saved.metadata, system: "Changed" } }, { folder: "/Character ROMs" });

      expect(fs.statById(id)?.path).toBe("/Elsewhere/Mine.chr");
    });

    it("refuses a folder that is not there, and writes nothing", async () => {
      const { storage, fs } = await makeStorage();

      await expect(storage.save(set({ name: "Mine" }), { folder: "/Nowhere" })).rejects.toMatchObject({ code: "NOT_FOUND" });

      expect(fs.stat("/Nowhere")).toBeNull();
    });
  });

  // Files' upload writes a ROM's bytes with its cell size as facets and nothing else: it knows no more of a set.
  it("reads a ROM that Files uploaded, by the cell size stored beside it", async () => {
    const { storage, fs } = await makeStorage();
    const written = await fs.writeFile(
      "/Character ROMs/font.bin",
      { encoding: "bytes", data: new Uint8Array(32).fill(0xff) },
      { typeId: "character-rom", facets: { width: 8, height: 16, characterCount: 2 } },
    );

    const set = await storage.getById(written.id);

    expect(set?.metadata.name).toBe("font.bin");
    expect(set?.config).toMatchObject({ width: 8, height: 16 });
    expect((await storage.getAll()).map((entry) => entry.metadata.id)).toEqual([written.id]);
  });

  it("opens itself, because callers do not all call initialize", async () => {
    // The binary editor's character-ROM listing calls `getAll` and never calls
    // `initialize`. A storage that only threw showed the user an empty list.
    const fs = await createMemoryFileSystem();
    const storage = new VfsCharacterSetStorage(fs);

    await expect(storage.getAll()).resolves.toEqual([]);
    expect(fs.stat(CHARACTER_SETS_FOLDER)?.kind).toBe("folder");
  });

  it("still opens when its folder could not be stored, so a full disk does not hide the library", async () => {
    const backend = new MemoryBackend();
    const fs = new FileSystem(backend, { journal: new VfsJournal(createMemoryStorage()) });
    await fs.initialize();
    backend.failNextCommit = Object.assign(new Error("full"), { name: "QuotaExceededError" });
    const error = jest.spyOn(console, "error").mockImplementation(() => {});
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});

    await expect(new VfsCharacterSetStorage(fs).getAll()).resolves.toEqual([]);

    expect(warn).toHaveBeenCalled();
    error.mockRestore();
    warn.mockRestore();
  });

  it("opens once, however many calls arrive at the same moment", async () => {
    const fs = await createMemoryFileSystem();
    const ensure = jest.spyOn(fs, "ensureFolder");
    const storage = new VfsCharacterSetStorage(fs);

    await Promise.all([storage.getAll(), storage.count(), storage.initialize()]);

    expect(ensure).toHaveBeenCalledTimes(1);
    ensure.mockRestore();
  });

  describe("saving", () => {
    it("stores a set as a file named after it", async () => {
      const { storage, fs } = await makeStorage();

      const id = await storage.save(set({ name: "PET" }));

      expect(fs.statById(id)?.path).toBe("/Character ROMs/PET.chr");
    });

    it("stores the ROM itself, so the file is usable outside this tool", async () => {
      const { storage, fs } = await makeStorage();
      const rom = set();
      rom.binaryData = bytesToBase64(new Uint8Array([1, 2, 3, 4]));

      const id = await storage.save(rom);

      const file = await fs.readFileById(id);
      expect(file.payload.encoding).toBe("bytes");
      expect([...(file.payload.data as Uint8Array)]).toEqual([1, 2, 3, 4]);
    });

    it("reads back everything it stored", async () => {
      const { storage } = await makeStorage();
      const original = set({ name: "PET", description: "stock", chip: "901447-10" });

      const id = await storage.save(original);
      const restored = await storage.getById(id);

      expect(restored?.metadata.name).toBe("PET");
      expect(restored?.metadata.description).toBe("stock");
      expect(restored?.metadata.chip).toBe("901447-10");
      expect(restored?.binaryData).toBe(original.binaryData);
      expect(restored?.config).toEqual(original.config);
    });

    it("updates in place rather than making a second file", async () => {
      const { storage } = await makeStorage();
      const id = await storage.save(set({ name: "PET" }));

      const stored = (await storage.getById(id)) as SerializedCharacterSet;
      stored.binaryData = bytesToBase64(new Uint8Array(32));
      await storage.save(stored);

      expect(await storage.count()).toBe(1);
      expect((await storage.getById(id))?.metadata.name).toBe("PET");
    });

    it("renames rather than re-creating, so anything holding the id still works", async () => {
      const { storage, fs } = await makeStorage();
      const id = await storage.save(set({ name: "PET" }));

      const stored = (await storage.getById(id)) as SerializedCharacterSet;
      stored.metadata.name = "PET (revised)";
      const sameId = await storage.save(stored);

      expect(sameId).toBe(id);
      expect(fs.statById(id)?.name).toBe("PET (revised).chr");
      expect(await storage.count()).toBe(1);
    });

    it("refuses a new set under a name already taken, whatever its case, and leaves the first alone", async () => {
      const { storage } = await makeStorage();
      const first = set({ name: "PET" });
      first.binaryData = bytesToBase64(new Uint8Array(16).fill(0xaa));
      const firstId = await storage.save(first);

      await expect(storage.save(set({ name: "pet" }))).rejects.toMatchObject({
        code: "EXISTS",
        message: 'A character set named "pet" already exists.',
      });

      expect(await storage.count()).toBe(1);
      expect((await storage.getById(firstId))?.binaryData).toBe(first.binaryData);
    });

    it("refuses to rename a set onto another set's name", async () => {
      const { storage } = await makeStorage();
      await storage.save(set({ name: "PET" }));
      const id = await storage.save(set({ name: "C64" }));
      const stored = (await storage.getById(id)) as SerializedCharacterSet;

      await expect(
        storage.save({ ...stored, metadata: { ...stored.metadata, name: "PET" } }),
      ).rejects.toMatchObject({ code: "EXISTS", message: 'A character set named "PET" already exists.' });
      expect((await storage.getById(id))?.metadata.name).toBe("C64");
    });

    it("saves a set whose name holds characters a file name cannot", async () => {
      const { storage } = await makeStorage();

      const id = await storage.save(set({ name: "TRS-80 / Model I\u0007" }));

      expect((await storage.getById(id))?.metadata.name).toBe("TRS-80 - Model I-");
    });

    it("copies under a new name and leaves the original alone", async () => {
      const { storage } = await makeStorage();
      const id = await storage.save(set({ name: "PET" }));
      const stored = (await storage.getById(id)) as SerializedCharacterSet;

      const copyId = await storage.saveAs(stored, "PET (copy)");

      expect(copyId).not.toBe(id);
      expect((await storage.getById(id))?.metadata.name).toBe("PET");
      expect((await storage.getById(copyId))?.metadata.name).toBe("PET (copy)");
    });

    it("makes a copy of a built-in that the user can edit", async () => {
      const { storage, fs } = await makeStorage();
      await fs.seedBuiltin("/Character ROMs/Stock.chr", payloadFor(set()), {
        typeId: "character-rom",
        builtinKey: "stock",
        builtinVersion: 1,
        facets: facetsFor(set()),
        meta: metaFor(set()),
      });
      const builtIn = (await storage.getAll())[0];

      const copyId = await storage.saveAs(
        (await storage.getById(builtIn.metadata.id)) ?? builtIn,
        "Mine",
      );

      expect((await storage.getById(copyId))?.metadata.isBuiltIn).toBe(false);
    });

    it("keeps a set where the user moved it to", async () => {
      const { storage, fs } = await makeStorage();
      const id = await storage.save(set({ name: "PET" }));
      await fs.ensureFolder("/Archive");
      await fs.move("/Character ROMs/PET.chr", "/Archive");

      const stored = (await storage.getById(id)) as SerializedCharacterSet;
      await storage.save(stored);

      expect(fs.statById(id)?.path).toBe("/Archive/PET.chr");
    });

    it("still lists a set the user moved, because the library searches by type", async () => {
      const { storage, fs } = await makeStorage();
      await storage.save(set({ name: "PET" }));
      await fs.ensureFolder("/Archive");
      await fs.move("/Character ROMs/PET.chr", "/Archive");

      expect(await storage.count()).toBe(1);
    });
  });

  describe("listing", () => {
    it("returns the bytes, which is what the cards draw from", async () => {
      // Returning metadata-only summaries here blanked the character editor's
      // glyph previews and made every ROM in the binary editor's cross-listing
      // report zero bytes. Skipping the read needs a stored preview to skip it
      // *for*; until there is one, the bytes come back.
      const { storage } = await makeStorage();
      const original = set({ name: "PET" });
      original.binaryData = bytesToBase64(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]));
      await storage.save(original);

      const all = await storage.getAll();

      expect(all).toHaveLength(1);
      expect(all[0].binaryData).toBe(original.binaryData);
    });

    it("reads every listed set in one pass, not one read per card", async () => {
      const { storage, fs } = await makeStorage();
      for (const name of ["A", "B", "C"]) await storage.save(set({ name }));
      const single = jest.spyOn(fs, "readFileById");
      const bulk = jest.spyOn(fs, "readFilesMany");

      await storage.getAll();

      expect(bulk).toHaveBeenCalledTimes(1);
      expect(single).not.toHaveBeenCalled();
      single.mockRestore();
      bulk.mockRestore();
    });

    it("carries the description into the summary, which the cards show", async () => {
      const { storage } = await makeStorage();
      await storage.save(set({ name: "PET", description: "stock generator" }));

      expect((await storage.getAll())[0].metadata.description).toBe("stock generator");
    });

    it("counts, and knows when it is empty", async () => {
      const { storage } = await makeStorage();
      expect(await storage.isEmpty()).toBe(true);

      await storage.save(set({ name: "PET" }));

      expect(await storage.isEmpty()).toBe(false);
      expect(await storage.count()).toBe(1);
    });

    it("ignores files of other kinds sitting in the same folder", async () => {
      const { storage, fs } = await makeStorage();
      await storage.save(set({ name: "PET" }));
      await fs.writeFile(
        "/Character ROMs/notes.bin",
        { encoding: "bytes", data: new Uint8Array(4) },
        { typeId: "binary-rom" },
      );

      expect(await storage.count()).toBe(1);
    });
  });

  describe("names", () => {
    it("reports a name already taken", async () => {
      const { storage } = await makeStorage();
      await storage.save(set({ name: "PET" }));

      expect(await storage.nameExists("PET")).toBe(true);
      expect(await storage.nameExists("VIC")).toBe(false);
    });

    it("does not report a set against itself, which would block every rename", async () => {
      const { storage } = await makeStorage();
      const id = await storage.save(set({ name: "PET" }));

      expect(await storage.nameExists("PET", id)).toBe(false);
    });
  });

  describe("deleting", () => {
    it("removes a set", async () => {
      const { storage } = await makeStorage();
      const id = await storage.save(set({ name: "PET" }));

      await storage.delete(id);

      expect(await storage.getById(id)).toBeNull();
    });

    it("is quiet about a set that has already gone", async () => {
      const { storage } = await makeStorage();
      await expect(storage.delete("never-existed")).resolves.toBeUndefined();
    });

    it("clears what the user saved and leaves bundled content alone", async () => {
      const { storage, fs } = await makeStorage();
      await storage.save(set({ name: "Mine" }));
      await fs.seedBuiltin("/Character ROMs/Stock.chr", payloadFor(set()), {
        typeId: "character-rom",
        builtinKey: "stock",
        builtinVersion: 1,
        facets: facetsFor(set()),
      });

      await storage.clear();

      const remaining = await storage.getAll();
      expect(remaining.map((one) => one.metadata.name)).toEqual(["Stock"]);
    });
  });

  describe("the user-owned fields", () => {
    it("toggles a pin and reports the new state", async () => {
      const { storage } = await makeStorage();
      const id = await storage.save(set({ name: "PET" }));

      expect(await storage.togglePinned(id)).toBe(true);
      expect((await storage.getById(id))?.metadata.isPinned).toBe(true);
      expect(await storage.togglePinned(id)).toBe(false);
    });

    it("pins a built-in, whose bytes cannot be touched", async () => {
      const { storage, fs } = await makeStorage();
      const seeded = await fs.seedBuiltin("/Character ROMs/Stock.chr", payloadFor(set()), {
        typeId: "character-rom",
        builtinKey: "stock",
        builtinVersion: 1,
      });
      expect(seeded.written).toBe(1);
      const id = fs.stat("/Character ROMs/Stock.chr")!.id;

      expect(await storage.togglePinned(id)).toBe(true);
    });

    it("keeps a pin across a later save", async () => {
      const { storage } = await makeStorage();
      const id = await storage.save(set({ name: "PET" }));
      await storage.togglePinned(id);

      const stored = (await storage.getById(id)) as SerializedCharacterSet;
      await storage.save(stored);

      expect((await storage.getById(id))?.metadata.isPinned).toBe(true);
    });

    it("stores tags", async () => {
      const { storage } = await makeStorage();
      const id = await storage.save(set({ name: "PET", tags: ["8-bit", "commodore"] }));

      expect((await storage.getById(id))?.metadata.tags).toEqual(["8-bit", "commodore"]);
    });
  });

  describe("notes", () => {
    it("adds and lists them", async () => {
      const { storage } = await makeStorage();
      const id = await storage.save(set({ name: "PET" }));

      const note = await storage.addNote(id, "row 3 is off");

      expect(note.text).toBe("row 3 is off");
      expect(await storage.getNotes(id)).toEqual([note]);
    });

    it("keeps two notes added in the same millisecond apart", async () => {
      const { storage } = await makeStorage();
      const id = await storage.save(set({ name: "PET" }));

      const first = await storage.addNote(id, "one");
      const second = await storage.addNote(id, "two");

      expect(first.id).not.toBe(second.id);
      expect(await storage.getNotes(id)).toHaveLength(2);
    });

    it("edits one and leaves the rest", async () => {
      const { storage } = await makeStorage();
      const id = await storage.save(set({ name: "PET" }));
      const first = await storage.addNote(id, "one");
      await storage.addNote(id, "two");

      await storage.updateNote(id, first.id, "one, revised");

      const notes = await storage.getNotes(id);
      expect(notes.map((note) => note.text)).toEqual(["one, revised", "two"]);
    });

    it("refuses to edit a note that is not there", async () => {
      const { storage } = await makeStorage();
      const id = await storage.save(set({ name: "PET" }));

      // In words for whoever is at the page: it gave the note's id, 'No note "nope" on that character set.'
      await expect(storage.updateNote(id, "nope", "x")).rejects.toMatchObject({ code: "NOT_FOUND", message: "That note is no longer on the character set." });
    });

    it("says a set that is gone is no longer in the library, without its id", async () => {
      const { storage } = await makeStorage();

      // 'No character set with id "5f0c…".', which nobody at the page had typed or could use.
      await expect(storage.addNote("5f0c-not-a-set", "a note")).rejects.toMatchObject({ code: "NOT_FOUND", message: "That character set is no longer in the library.", target: "5f0c-not-a-set" });
      await expect(storage.togglePinned("5f0c-not-a-set")).rejects.toThrow("That character set is no longer in the library.");
    });

    it("deletes one", async () => {
      const { storage } = await makeStorage();
      const id = await storage.save(set({ name: "PET" }));
      const note = await storage.addNote(id, "one");

      await storage.deleteNote(id, note.id);

      expect(await storage.getNotes(id)).toHaveLength(0);
    });

    it("annotates a built-in, which is the point of notes being user-owned", async () => {
      const { storage, fs } = await makeStorage();
      await fs.seedBuiltin("/Character ROMs/Stock.chr", payloadFor(set()), {
        typeId: "character-rom",
        builtinKey: "stock",
        builtinVersion: 1,
      });
      const id = fs.stat("/Character ROMs/Stock.chr")!.id;

      await storage.addNote(id, "the original");

      expect(await storage.getNotes(id)).toHaveLength(1);
    });

    it("keeps notes across a later save", async () => {
      const { storage } = await makeStorage();
      const id = await storage.save(set({ name: "PET" }));
      await storage.addNote(id, "keep me");

      const stored = (await storage.getById(id)) as SerializedCharacterSet;
      await storage.save(stored);

      expect(await storage.getNotes(id)).toHaveLength(1);
    });

    it("keeps a note added after the set was opened, when the open copy is saved", async () => {
      const { storage } = await makeStorage();
      const id = await storage.save(set({ name: "PET" }));
      const opened = (await storage.getById(id)) as SerializedCharacterSet;

      await storage.addNote(id, "added while editing");
      await storage.save({ ...opened, metadata: { ...opened.metadata, description: "edited" } });

      expect((await storage.getNotes(id)).map((note) => note.text)).toEqual(["added while editing"]);
    });

    it("does not bring back a note deleted after the set was opened", async () => {
      const { storage } = await makeStorage();
      const id = await storage.save(set({ name: "PET" }));
      const note = await storage.addNote(id, "soon gone");
      const opened = (await storage.getById(id)) as SerializedCharacterSet;

      await storage.deleteNote(id, note.id);
      await storage.save(opened);

      expect(await storage.getNotes(id)).toEqual([]);
    });

    it("carries the notes onto a copy saved under a new name", async () => {
      const { storage } = await makeStorage();
      const id = await storage.save(set({ name: "PET" }));
      await storage.addNote(id, "travels with the copy");
      const opened = (await storage.getById(id)) as SerializedCharacterSet;

      const copyId = await storage.saveAs(opened, "PET copy");

      expect((await storage.getNotes(copyId)).map((note) => note.text)).toEqual([
        "travels with the copy",
      ]);
    });
  });

  describe("what the filter controls offer", () => {
    it("lists the sizes present, smallest first", async () => {
      const { storage } = await makeStorage();
      const tall = set({ name: "Tall" });
      tall.config = { ...tall.config, width: 8, height: 16 };
      const wide = set({ name: "Wide" });
      wide.config = { ...wide.config, width: 16, height: 8 };
      await storage.save(tall);
      await storage.save(set({ name: "Square" }));
      await storage.save(wide);

      expect(await storage.getAvailableSizes()).toEqual([
        { width: 8, height: 8 },
        { width: 8, height: 16 },
        { width: 16, height: 8 },
      ]);
    });
  });

  it("survives a reopen, which is what proves any of it was stored", async () => {
    const { storage, fs } = await makeStorage();
    const id = await storage.save(set({ name: "PET", manufacturer: "Commodore" }));
    await storage.addNote(id, "keep me");

    const reopened = new VfsCharacterSetStorage(fs);
    await reopened.initialize();

    expect((await reopened.getById(id))?.metadata.manufacturer).toBe("Commodore");
    expect(await reopened.getNotes(id)).toHaveLength(1);
  });
});

describe("VfsCharacterSetStorage, asked for a set by an id from before sets were files", () => {
  // A bundled set's id used to be its key in the bundle ("apple-i-chargen"),
  // and every link and bookmark made on the published site carries one. As a
  // file it has an id the filesystem gave it, and the key became `builtinKey`.
  async function withBundledSet() {
    const made = await makeStorage();
    const { seedEntryFor } = await import("../seedCharacterSets");
    const entry = seedEntryFor("apple-i-chargen", set({ name: "Apple I", isBuiltIn: true }));
    const node = (await made.fs.seedBuiltin(entry.path, entry.payload, entry.options)).written
      ? made.fs.stat(entry.path)!
      : null;
    return { ...made, node: node! };
  }

  it("opens a bundled set by the id it always had", async () => {
    const { storage, node } = await withBundledSet();

    const opened = await storage.getById("apple-i-chargen");

    expect(opened?.metadata).toMatchObject({ name: "Apple I", isBuiltIn: true });
    // The set comes back under the id it has now, which is what saving and
    // snapshots are keyed on.
    expect(opened?.metadata.id).toBe(node.id);
    expect(await storage.getById(node.id)).toEqual(opened);
  });

  it("still answers null for an id that names nothing", async () => {
    const { storage } = await withBundledSet();

    expect(await storage.getById("no-such-chargen")).toBeNull();
    expect(await storage.getById("")).toBeNull();
  });

  it("does not open a file of the user's own that only shares the name", async () => {
    const { storage } = await makeStorage();
    await storage.save(set({ name: "apple-i-chargen" }));

    expect(await storage.getById("apple-i-chargen")).toBeNull();
  });

  // The tool's folder is an ordinary folder, and Files can rename it. The next
  // time the library opened, every bundled set was written again at the old
  // path and listed twice, and neither copy could be deleted.
  it("lists each bundled set once after the tool's folder has been renamed", async () => {
    const { fs } = await makeStorage();
    const { seedEntryFor } = await import("../seedCharacterSets");
    const entries = [
      seedEntryFor("apple-i-chargen", set({ name: "Apple I", isBuiltIn: true })),
      seedEntryFor("pet-chargen", set({ name: "PET 2001", isBuiltIn: true })),
    ];
    expect((await fs.seedBuiltins(entries)).written).toBe(2);
    await fs.rename("/Character ROMs", "Fonts");

    // What the next visit does: the storage opens, and the library seeds.
    const reopened = new VfsCharacterSetStorage(fs);
    await reopened.initialize();
    const report = await fs.seedBuiltins(entries);

    expect(report).toMatchObject({ written: 0, unchanged: 2 });
    expect((await reopened.getAll()).map((item) => item.metadata.name).sort()).toEqual(["Apple I", "PET 2001"]);
    expect((await reopened.getById("apple-i-chargen"))?.metadata.name).toBe("Apple I");
  });
});
