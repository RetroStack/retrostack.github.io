/**
 * The shared conformance suite.
 *
 * Every backend runs these. The filesystem's rules live in one place, so this
 * is not re-proving them per implementation - it is proving that a backend
 * stores and returns what the rules produced, and that the two answer
 * identically. A behaviour that holds in memory but not in IndexedDB is exactly
 * the class of bug that would otherwise only appear in a browser.
 *
 * Not a `.test.ts` file, so Jest does not collect it directly; it is driven by
 * one suite per backend.
 */

import { FileSystem } from "@/core/vfs/lib/FileSystem";
import type { VfsBackend } from "@/core/vfs/lib/backend";
import { VfsJournal } from "@/core/vfs/lib/journal";
import { createMemoryStorage } from "@/core/lib/storage/interfaces";
import { VfsError, type VfsErrorCode } from "@/core/vfs/lib/errors";
import { ROOT_ID, type VfsNodeRecord } from "@/core/vfs/lib/records";
import type { VfsPayload } from "@/core/vfs/lib/types";
import { foldKey } from "@/core/vfs/lib/path";

export interface ConformanceContext {
  /** A fresh, empty backend for each test. */
  makeBackend: () => Promise<VfsBackend> | VfsBackend;
  /** Called after each test, for backends holding a connection. */
  teardown?: () => Promise<void> | void;
}

const bytes = (...values: number[]): VfsPayload => ({
  encoding: "bytes",
  data: new Uint8Array(values),
});
const text = (value: string): VfsPayload => ({ encoding: "text", data: value });
const json = (value: unknown): VfsPayload => ({ encoding: "json", data: value });

/**
 * Assert a rejection carries a specific filesystem code.
 *
 * Compares the code that actually arrived rather than asserting a boolean, so
 * a failure names the refusal that happened instead of only the one expected.
 */
async function expectVfsError(promise: Promise<unknown>, code: VfsErrorCode): Promise<void> {
  let caught: unknown;
  try {
    await promise;
  } catch (error) {
    caught = error;
  }
  expect(caught instanceof VfsError ? caught.code : caught).toBe(code);
}

export function describeFileSystem(name: string, context: ConformanceContext): void {
  describe(`${name} filesystem`, () => {
    let fs: FileSystem;
    let backend: VfsBackend;
    let clock: number;

    async function open(): Promise<FileSystem> {
      const filesystem = new FileSystem(backend, {
        journal: new VfsJournal(createMemoryStorage()),
        now: () => (clock += 1),
      });
      await filesystem.initialize();
      return filesystem;
    }

    /** Turn an existing file into bundled content, as the seeder will. */
    async function makeReadOnly(path: string): Promise<void> {
      const id = fs.stat(path)?.id as string;
      await fs.flush();
      const records = await backend.load();
      const record = records.find((entry) => entry.id === id) as VfsNodeRecord;
      await backend.commit({
        puts: [{ record: { ...record, readOnly: true, origin: "builtin", builtinKey: "stock" } }],
        deletes: [],
      });
      fs = await open();
    }

    beforeEach(async () => {
      clock = 1_000;
      backend = await context.makeBackend();
      fs = await open();
    });

    afterEach(async () => {
      await context.teardown?.();
    });

    describe("opening", () => {
      it("starts with a root and nothing else", () => {
        expect(fs.stat("/")?.kind).toBe("folder");
        expect(fs.list("/").total).toBe(0);
      });

      it("is idempotent, so a second call does not duplicate the root", async () => {
        await fs.initialize();
        expect(fs.statById(ROOT_ID)).not.toBeNull();
        expect(fs.list("/").total).toBe(0);
      });
    });

    /*
     * A document that had an id before it was a file keeps it: a link, a
     * snapshot or an unsaved session that names the id still finds the file.
     */
    describe("a new file under an id it is given", () => {
      it("takes the id, is read by it, and keeps it through later writes and a reopening", async () => {
        const written = await fs.writeFile("/rom.bin", bytes(1), { id: "doc-from-before" });

        expect(written.id).toBe("doc-from-before");
        expect(Array.from((await fs.readFileById("doc-from-before")).payload.data as Uint8Array)).toEqual([1]);

        await fs.writeFile("/rom.bin", bytes(2));
        await fs.flush();
        const reopened = await open();
        expect(reopened.stat("/rom.bin")?.id).toBe("doc-from-before");
        expect(Array.from((await reopened.readFileById("doc-from-before")).payload.data as Uint8Array)).toEqual([2]);
      });

      it("refuses an id another file or folder holds, and writes nothing", async () => {
        const first = await fs.writeFile("/a.bin", bytes(1));
        const folder = await fs.createFolder("/Folder");

        expect(() => fs.writeFileSync("/b.bin", bytes(2), { id: first.id })).toThrow(/already in use/);
        expect(() => fs.writeFileSync("/c.bin", bytes(2), { id: folder.id })).toThrow(/already in use/);
        expect(() => fs.writeFileSync("/d.bin", bytes(2), { id: ROOT_ID })).toThrow(/already in use/);

        expect(fs.list("/").nodes.map((node) => node.name)).toEqual(["Folder", "a.bin"]);
      });

      it("leaves a file that is already there under the id it has", async () => {
        const first = await fs.writeFile("/a.bin", bytes(1));

        const again = await fs.writeFile("/a.bin", bytes(2), { id: "another" });

        expect(again.id).toBe(first.id);
        expect(fs.statById("another")).toBeNull();
      });

      it("gives a file its own id when none is asked for, or an empty one", async () => {
        const plain = await fs.writeFile("/a.bin", bytes(1));
        const empty = await fs.writeFile("/b.bin", bytes(1), { id: "" });

        expect(plain.id).not.toBe("");
        expect(empty.id).not.toBe("");
        expect(empty.id).not.toBe(plain.id);
      });
    });

    describe("writing and reading back", () => {
      it("round-trips bytes exactly", async () => {
        await fs.writeFile("/rom.bin", bytes(0, 1, 254, 255));

        const file = await fs.readFile("/rom.bin");
        expect(file.payload.encoding).toBe("bytes");
        expect(Array.from(file.payload.data as Uint8Array)).toEqual([0, 1, 254, 255]);
      });

      it("keeps a byte payload a real Uint8Array, not an array-like copy", async () => {
        await fs.writeFile("/rom.bin", bytes(1, 2, 3));
        expect((await fs.readFile("/rom.bin")).payload.data).toBeInstanceOf(Uint8Array);
      });

      it("stores a byte view without widening it to its backing buffer", async () => {
        const backing = new Uint8Array([9, 9, 1, 2, 3, 9]);
        await fs.writeFile("/slice.bin", { encoding: "bytes", data: backing.subarray(2, 5) });

        const file = await fs.readFile("/slice.bin");
        expect(Array.from(file.payload.data as Uint8Array)).toEqual([1, 2, 3]);
      });

      it("round-trips text exactly", async () => {
        await fs.writeFile("/main.asm", text("  ORG $8000\n  RET\n"));
        expect((await fs.readFile("/main.asm")).payload.data).toBe("  ORG $8000\n  RET\n");
      });

      it("round-trips a structured document without stringifying it", async () => {
        const song = { metadata: { name: "Intro" }, patterns: { a: { notes: [1, 2] } } };
        await fs.writeFile("/intro.rsong.json", json(song));
        expect((await fs.readFile("/intro.rsong.json")).payload.data).toEqual(song);
      });

      it("records the payload size, which is what the space meter sums", async () => {
        await fs.writeFile("/rom.bin", bytes(1, 2, 3, 4, 5));
        expect(fs.stat("/rom.bin")?.size).toBe(5);
      });

      it("overwrites in place, keeping the node id and its creation time", async () => {
        const first = await fs.writeFile("/rom.bin", bytes(1));
        const second = await fs.writeFile("/rom.bin", bytes(2, 2));

        expect(second.id).toBe(first.id);
        expect(second.createdAt).toBe(first.createdAt);
        expect(second.updatedAt).toBeGreaterThan(first.updatedAt);
        expect(fs.list("/").total).toBe(1);
      });

      it("refuses to overwrite when the caller asked to create only", async () => {
        await fs.writeFile("/rom.bin", bytes(1));
        await expectVfsError(fs.writeFile("/rom.bin", bytes(2), { createOnly: true }), "EXISTS");
      });

      it("survives a reopen, which is what proves the backend actually stored it", async () => {
        await fs.writeFile("/Songs/intro.rsong.json", json({ name: "Intro" }), {
          createParents: true,
          typeId: "song",
        });
        await fs.flush();

        const reopened = await open();

        expect(reopened.stat("/Songs/intro.rsong.json")).not.toBeNull();
        expect((await reopened.readFile("/Songs/intro.rsong.json")).payload.data).toEqual({
          name: "Intro",
        });
      });
    });

    describe("names", () => {
      it("refuses a duplicate name in one folder", async () => {
        await fs.createFolder("/Songs");
        await expectVfsError(fs.createFolder("/Songs"), "EXISTS");
      });

      it("treats a name differing only in case as the same name", async () => {
        await fs.createFolder("/Songs");
        await expectVfsError(fs.createFolder("/songs"), "EXISTS");
      });

      it("allows the same name in different folders", async () => {
        await fs.createFolder("/A");
        await fs.createFolder("/B");
        await fs.writeFile("/A/same.chr", bytes(1));
        await fs.writeFile("/B/same.chr", bytes(2));

        expect(fs.search({ name: "same" }).total).toBe(2);
      });

      it("rejects a name carrying a path separator", async () => {
        await fs.writeFile("/a.bin", bytes(1));
        await expectVfsError(fs.rename("/a.bin", "a/b"), "INVALID_NAME");
      });

      it("refuses to rename, move, lock or tag the root, which is not a node anyone owns", async () => {
        await fs.createFolder("/Songs");

        await expectVfsError(fs.rename("/", "Everything"), "READ_ONLY");
        await expectVfsError(fs.move("/", "/Songs"), "READ_ONLY");
        await expectVfsError(fs.setLocked("/", true), "READ_ONLY");
        await expectVfsError(fs.setFacets("/", { system: "PET" }), "READ_ONLY");
        expect(fs.stat("/")?.name).toBe("");
      });
    });

    describe("folders", () => {
      it("creates missing parents on request", async () => {
        await fs.writeFile("/Machine ROMs/trs80/level2.rom", bytes(1), { createParents: true });

        expect(fs.stat("/Machine ROMs")?.kind).toBe("folder");
        expect(fs.stat("/Machine ROMs/trs80")?.kind).toBe("folder");
      });

      it("refuses to write into a missing folder when not asked to create it", async () => {
        await expectVfsError(fs.writeFile("/nowhere/a.chr", bytes(1)), "NOT_FOUND");
      });

      it("will not treat a file as a folder", async () => {
        await fs.writeFile("/a.chr", bytes(1));
        await expectVfsError(
          fs.writeFile("/a.chr/b.chr", bytes(1), { createParents: true }),
          "NOT_A_FOLDER",
        );
      });

      it("refuses to delete a folder that still has contents", async () => {
        await fs.createFolder("/Songs");
        await fs.writeFile("/Songs/a.rsong.json", json({}));

        await expectVfsError(fs.remove("/Songs"), "FOLDER_NOT_EMPTY");
      });

      it("deletes a whole subtree when asked", async () => {
        await fs.writeFile("/Songs/deep/a.rsong.json", json({}), { createParents: true });

        await fs.remove("/Songs", { recursive: true });

        expect(fs.exists("/Songs")).toBe(false);
        expect(fs.search({}).total).toBe(0);
      });

      it("keeps a deleted subtree deleted across a reopen", async () => {
        await fs.writeFile("/Songs/a.rsong.json", json({}), { createParents: true });
        await fs.remove("/Songs", { recursive: true });
        await fs.flush();

        const reopened = await open();
        expect(reopened.exists("/Songs")).toBe(false);
      });

      it("never removes the root", async () => {
        await expectVfsError(fs.remove("/"), "READ_ONLY");
      });
    });

    describe("renaming and moving", () => {
      it("renames a folder and every descendant follows", async () => {
        await fs.writeFile("/Songs/deep/a.rsong.json", json({}), { createParents: true });

        await fs.rename("/Songs", "Tunes");

        expect(fs.exists("/Tunes/deep/a.rsong.json")).toBe(true);
        expect(fs.exists("/Songs/deep/a.rsong.json")).toBe(false);
      });

      it("keeps a renamed subtree renamed across a reopen", async () => {
        await fs.writeFile("/Songs/a.rsong.json", json({}), { createParents: true });
        await fs.rename("/Songs", "Tunes");
        await fs.flush();

        const reopened = await open();
        expect(reopened.exists("/Tunes/a.rsong.json")).toBe(true);
      });

      it("refuses a rename that would collide, leaving the tree untouched", async () => {
        await fs.writeFile("/Songs/a.rsong.json", json({}), { createParents: true });
        await fs.createFolder("/Tunes");

        await expectVfsError(fs.rename("/Songs", "Tunes"), "EXISTS");

        expect(fs.exists("/Songs/a.rsong.json")).toBe(true);
        expect(fs.list("/Tunes").total).toBe(0);
      });

      it("allows a rename that only changes case", async () => {
        await fs.createFolder("/songs");
        expect((await fs.rename("/songs", "Songs")).name).toBe("Songs");
      });

      it("updates a file's extension when its name changes, but not its type", async () => {
        await fs.writeFile("/a.chr", bytes(1), { typeId: "character-rom" });

        const renamed = await fs.rename("/a.chr", "a.bin");

        expect(renamed.ext).toBe("bin");
        // The type is stored, not read off the name, so it survives.
        expect(renamed.typeId).toBe("character-rom");
      });

      it("moves a node into another folder", async () => {
        await fs.createFolder("/A");
        await fs.createFolder("/B");
        await fs.writeFile("/A/a.chr", bytes(1));

        await fs.move("/A/a.chr", "/B");

        expect(fs.exists("/B/a.chr")).toBe(true);
        expect(fs.exists("/A/a.chr")).toBe(false);
      });

      it("refuses to move a folder inside itself", async () => {
        await fs.createFolder("/A/B", { createParents: true });
        await expectVfsError(fs.move("/A", "/A/B"), "CYCLE");
      });

      it("refuses a move that would collide", async () => {
        await fs.createFolder("/A");
        await fs.createFolder("/B");
        await fs.writeFile("/A/a.chr", bytes(1));
        await fs.writeFile("/B/a.chr", bytes(2));

        await expectVfsError(fs.move("/A/a.chr", "/B"), "EXISTS");
      });
    });

    describe("copying", () => {
      it("copies content and metadata", async () => {
        await fs.writeFile("/a.chr", bytes(1, 2, 3), { meta: { width: 8 } });

        await fs.copy("/a.chr", "/b.chr");

        const copy = await fs.readFile("/b.chr");
        expect(Array.from(copy.payload.data as Uint8Array)).toEqual([1, 2, 3]);
        expect(copy.meta.meta).toEqual({ width: 8 });
      });

      it("gives the copy its own identity", async () => {
        const original = await fs.writeFile("/a.chr", bytes(1));
        expect((await fs.copy("/a.chr", "/b.chr")).id).not.toBe(original.id);
      });

      it("refuses to copy onto an existing name", async () => {
        await fs.writeFile("/a.chr", bytes(1));
        await fs.writeFile("/b.chr", bytes(2));

        await expectVfsError(fs.copy("/a.chr", "/b.chr"), "EXISTS");
      });

      /*
       * A folder was copied as a folder record and nothing else: the copy was
       * empty, and what it held stayed where it was. Nothing called `copy`, so
       * nothing showed it.
       */
      describe("a folder", () => {
        beforeEach(async () => {
          await fs.writeFile("/Set/a.chr", bytes(1, 2), { createParents: true, typeId: "character-rom", meta: { width: 8 }, facets: { width: 8 } });
          await fs.writeFile("/Set/Deep/Deeper/b.rsong.json", json({ bpm: 96 }), { createParents: true, typeId: "song" });
          await fs.createFolder("/Set/Empty");
        });

        it("is copied with everything in it, each file with its content, type and metadata", async () => {
          const copy = await fs.copy("/Set", "/Set (Copy)");

          expect(copy).toMatchObject({ kind: "folder", path: "/Set (Copy)" });
          const under = (path: string): string[] => fs.list(path).nodes.flatMap((node) => [node.path, ...(node.kind === "folder" ? under(node.path) : [])]);
          expect(["/Set (Copy)", ...under("/Set (Copy)")].sort()).toEqual([
            "/Set (Copy)",
            "/Set (Copy)/Deep",
            "/Set (Copy)/Deep/Deeper",
            "/Set (Copy)/Deep/Deeper/b.rsong.json",
            "/Set (Copy)/Empty",
            "/Set (Copy)/a.chr",
          ]);
          const a = await fs.readFile("/Set (Copy)/a.chr");
          expect(Array.from(a.payload.data as Uint8Array)).toEqual([1, 2]);
          expect(a.node).toMatchObject({ typeId: "character-rom", facets: { width: 8 } });
          expect(a.meta.meta).toEqual({ width: 8 });
          expect((await fs.readFile("/Set (Copy)/Deep/Deeper/b.rsong.json")).payload).toEqual(json({ bpm: 96 }));
        });

        it("leaves the original as it was, and shares nothing with it", async () => {
          await fs.copy("/Set", "/Set (Copy)");

          await fs.writeFile("/Set (Copy)/a.chr", bytes(9));
          await fs.remove("/Set (Copy)/Deep", { recursive: true });

          expect(Array.from((await fs.readFile("/Set/a.chr")).payload.data as Uint8Array)).toEqual([1, 2]);
          expect(fs.exists("/Set/Deep/Deeper/b.rsong.json")).toBe(true);
          expect(fs.stat("/Set (Copy)/a.chr")!.id).not.toBe(fs.stat("/Set/a.chr")!.id);
        });

        it("makes every copy the user's own and unlocked, whatever the original was", async () => {
          await fs.setLocked("/Set/a.chr", true);
          await fs.setUserMeta("/Set/a.chr", { isPinned: true });

          await fs.copy("/Set", "/Set (Copy)");

          expect(fs.stat("/Set (Copy)/a.chr")).toMatchObject({ locked: false, readOnly: false, isPinned: false, origin: "user" });
        });

        it("is still there, whole, when the store is opened again", async () => {
          await fs.copy("/Set", "/Set (Copy)");
          await fs.flush();

          const reopened = await open();

          expect((await reopened.readFile("/Set (Copy)/Deep/Deeper/b.rsong.json")).payload).toEqual(json({ bpm: 96 }));
          expect(reopened.stat("/Set (Copy)/Empty")?.kind).toBe("folder");
        });

        it("is not copied into itself", async () => {
          await expectVfsError(fs.copy("/Set", "/Set/Deep/Set"), "CYCLE");
          await expectVfsError(fs.copy("/Set", "/Set/Again"), "CYCLE");

          expect(fs.exists("/Set/Again")).toBe(false);
        });
      });
    });

    // A name is found by its folded key. Written by hand in five places, the two could come apart in any of them.
    describe("a name's key", () => {
      const keyOf = async (path: string) => {
        await fs.flush();
        const id = fs.stat(path)!.id;
        return (await backend.load()).find((record) => record.id === id)!.nameKey;
      };

      it("follows the name through a rename, so the file is found by its new name in any case", async () => {
        await fs.writeFile("/Intro.TXT", text("x"));

        await fs.rename("/Intro.TXT", "Öffnung.Txt");

        expect(await keyOf("/Öffnung.Txt")).toBe(foldKey("Öffnung.Txt"));
        expect(fs.stat("/öffnung.txt")?.name).toBe("Öffnung.Txt");
        expect(fs.stat("/intro.txt")).toBeNull();
      });

      it("is the copy's own name's, not the original's", async () => {
        await fs.writeFile("/Intro.TXT", text("x"));

        await fs.copy("/Intro.TXT", "/Folder Kopie.TXT");

        expect(await keyOf("/Folder Kopie.TXT")).toBe(foldKey("Folder Kopie.TXT"));
        expect(fs.stat("/folder kopie.txt")?.name).toBe("Folder Kopie.TXT");
      });
    });

    describe("searching across folders", () => {
      beforeEach(async () => {
        await fs.writeFile("/Character ROMs/c64.chr", bytes(1), {
          createParents: true,
          typeId: "character-rom",
          facets: { manufacturer: "Commodore", width: 8 },
        });
        // Deliberately outside its type folder and under a ROM extension.
        await fs.writeFile("/Elsewhere/apple.rom", bytes(2), {
          createParents: true,
          typeId: "character-rom",
          facets: { manufacturer: "Apple", width: 8 },
        });
        await fs.writeFile("/Songs/intro.rsong.json", json({}), {
          createParents: true,
          typeId: "song",
        });
      });

      it("finds every file of a type wherever it lives", () => {
        const found = fs.search({ typeIds: ["character-rom"] });
        expect(found.nodes.map((node) => node.name).sort()).toEqual(["apple.rom", "c64.chr"]);
      });

      it("finds a file by extension", () => {
        expect(fs.search({ extensions: ["chr"] }).total).toBe(1);
      });

      it("intersects facets", () => {
        expect(fs.search({ facets: { manufacturer: ["Commodore"], width: [8] } }).total).toBe(1);
        expect(fs.search({ facets: { manufacturer: ["Commodore"], width: [16] } }).total).toBe(0);
      });

      it("restricts to a subtree", () => {
        expect(fs.search({ typeIds: ["character-rom"], under: "/Character ROMs" }).total).toBe(1);
      });

      it("survives a reopen with its type and facets intact", async () => {
        await fs.flush();
        const reopened = await open();

        expect(reopened.search({ typeIds: ["character-rom"] }).total).toBe(2);
        expect(reopened.search({ facets: { manufacturer: ["Apple"] } }).total).toBe(1);
      });
    });

    describe("read-only content", () => {
      beforeEach(async () => {
        await fs.writeFile("/Character ROMs/stock.chr", bytes(1), { createParents: true });
        await makeReadOnly("/Character ROMs/stock.chr");
      });

      it("refuses a write", async () => {
        await expectVfsError(fs.writeFile("/Character ROMs/stock.chr", bytes(9)), "READ_ONLY");
      });

      it("refuses a rename, a move and a delete", async () => {
        await fs.createFolder("/Mine");

        await expectVfsError(fs.rename("/Character ROMs/stock.chr", "mine.chr"), "READ_ONLY");
        await expectVfsError(fs.move("/Character ROMs/stock.chr", "/Mine"), "READ_ONLY");
        await expectVfsError(fs.remove("/Character ROMs/stock.chr"), "READ_ONLY");
      });

      it("refuses to lock it, because read-only already refuses everything", async () => {
        await expectVfsError(fs.setLocked("/Character ROMs/stock.chr", true), "READ_ONLY");
      });

      it("still allows pinning, as the tools do today", async () => {
        const pinned = await fs.setUserMeta("/Character ROMs/stock.chr", { isPinned: true });
        expect(pinned.isPinned).toBe(true);
      });

      it("still allows annotating", async () => {
        await fs.setUserMeta("/Character ROMs/stock.chr", {
          notes: [{ id: "n1", text: "Ships with the C64", createdAt: 1, updatedAt: 1 }],
        });

        expect((await fs.readFile("/Character ROMs/stock.chr")).meta.notes).toHaveLength(1);
      });

      it("can be copied into something editable, which is how Save As works", async () => {
        const copy = await fs.copy("/Character ROMs/stock.chr", "/Character ROMs/mine.chr");

        expect(copy.readOnly).toBe(false);
        expect(copy.origin).toBe("user");
        await expect(fs.writeFile("/Character ROMs/mine.chr", bytes(9))).resolves.toBeDefined();
      });

      it("blocks deleting a folder that holds it, before removing anything", async () => {
        await expectVfsError(fs.remove("/Character ROMs", { recursive: true }), "READ_ONLY");
        expect(fs.exists("/Character ROMs/stock.chr")).toBe(true);
      });
    });

    describe("the lock", () => {
      it("blocks an overwrite until it is cleared", async () => {
        await fs.writeFile("/a.chr", bytes(1));
        await fs.setLocked("/a.chr", true);

        await expectVfsError(fs.writeFile("/a.chr", bytes(2)), "LOCKED");

        await fs.setLocked("/a.chr", false);
        await expect(fs.writeFile("/a.chr", bytes(2))).resolves.toBeDefined();
      });

      it("blocks a rename, a move and a delete", async () => {
        await fs.writeFile("/a.chr", bytes(1));
        await fs.createFolder("/B");
        await fs.setLocked("/a.chr", true);

        await expectVfsError(fs.rename("/a.chr", "b.chr"), "LOCKED");
        await expectVfsError(fs.move("/a.chr", "/B"), "LOCKED");
        await expectVfsError(fs.remove("/a.chr"), "LOCKED");
      });

      it("still allows reading, copying and pinning", async () => {
        await fs.writeFile("/a.chr", bytes(1, 2));
        await fs.setLocked("/a.chr", true);

        await expect(fs.readFile("/a.chr")).resolves.toBeDefined();
        expect((await fs.copy("/a.chr", "/b.chr")).locked).toBe(false);
        await expect(fs.setUserMeta("/a.chr", { isPinned: true })).resolves.toBeDefined();
      });

      it("blocks deleting a folder holding a locked file", async () => {
        await fs.writeFile("/A/a.chr", bytes(1), { createParents: true });
        await fs.setLocked("/A/a.chr", true);

        await expectVfsError(fs.remove("/A", { recursive: true }), "LOCKED");
      });

      it("survives a reopen", async () => {
        await fs.writeFile("/a.chr", bytes(1));
        await fs.setLocked("/a.chr", true);
        await fs.flush();

        expect((await open()).stat("/a.chr")?.locked).toBe(true);
      });
    });

    describe("metadata", () => {
      it("keeps bulky metadata off the node and returns it on demand", async () => {
        const regions = Array.from({ length: 50 }, (_, i) => ({ start: i, end: i + 1 }));
        await fs.writeFile("/a.bin", bytes(1), { meta: { regions } });

        expect(fs.stat("/a.bin")).not.toHaveProperty("meta");
        expect((await fs.readMeta(fs.stat("/a.bin")!.id)).meta).toEqual({ regions });
      });

      it("reads metadata for several files in one call", async () => {
        await fs.writeFile("/a.bin", bytes(1), { meta: { tag: "a" } });
        await fs.writeFile("/b.bin", bytes(2), { meta: { tag: "b" } });
        const ids = fs.list("/").nodes.map((node) => node.id);

        const many = await fs.readMetaMany(ids);

        expect(many.size).toBe(2);
        expect([...many.values()].map((entry) => entry.meta.tag).sort()).toEqual(["a", "b"]);
      });

      it("replaces metadata wholesale rather than merging it", async () => {
        await fs.writeFile("/a.bin", bytes(1), { meta: { keep: 1, drop: 2 } });
        await fs.setMeta("/a.bin", { keep: 3 });

        expect((await fs.readMeta(fs.stat("/a.bin")!.id)).meta).toEqual({ keep: 3 });
      });

      it("keeps notes when tool metadata is replaced", async () => {
        await fs.writeFile("/a.bin", bytes(1));
        await fs.setUserMeta("/a.bin", {
          notes: [{ id: "n", text: "hello", createdAt: 1, updatedAt: 1 }],
        });

        await fs.setMeta("/a.bin", { anything: true });

        expect((await fs.readMeta(fs.stat("/a.bin")!.id)).notes).toHaveLength(1);
      });

      /*
       * Notes and tool metadata are stored apart from the record, so setting them
       * first reads what is there. The record was copied before that read and
       * written after it: whatever had been staged in between - a rename, a pin,
       * a delete - was put back as it had been.
       */
      describe("a change made while notes or metadata are being set", () => {
        const notes = [{ id: "n", text: "hello", createdAt: 1, updatedAt: 1 }];

        beforeEach(async () => {
          await fs.writeFile("/a.bin", bytes(1));
        });

        it("keeps a rename that arrives while the notes are being set", async () => {
          const annotating = fs.setUserMeta("/a.bin", { notes });
          const renaming = fs.rename("/a.bin", "b.bin");
          await Promise.all([annotating, renaming]);

          expect(fs.stat("/a.bin")).toBeNull();
          expect(fs.stat("/b.bin")).not.toBeNull();
          expect((await fs.readMeta(fs.stat("/b.bin")!.id)).notes).toHaveLength(1);

          fs = await open();
          expect(fs.stat("/a.bin")).toBeNull();
          expect((await fs.readFile("/b.bin")).meta.notes).toHaveLength(1);
        });

        it("keeps a pin and a lock that arrive while the notes are being set", async () => {
          const annotating = fs.setUserMeta("/a.bin", { notes });
          const pinning = fs.setUserMeta("/a.bin", { isPinned: true });
          const locking = fs.setLocked("/a.bin", true);
          await Promise.all([annotating, pinning, locking]);

          expect(fs.stat("/a.bin")).toMatchObject({ isPinned: true, locked: true });
        });

        it("does not bring a file back that was deleted while its notes were being set", async () => {
          const annotating = fs.setUserMeta("/a.bin", { notes });
          const removing = fs.remove("/a.bin");

          await expect(annotating).rejects.toMatchObject({ code: "NOT_FOUND" });
          await removing;
          expect(fs.stat("/a.bin")).toBeNull();

          fs = await open();
          expect(fs.stat("/a.bin")).toBeNull();
        });

        it("keeps a rename that arrives while tool metadata is being set", async () => {
          const describing = fs.setMeta("/a.bin", { cpu: "z80" });
          const renaming = fs.rename("/a.bin", "b.bin");
          await Promise.all([describing, renaming]);

          expect(fs.stat("/a.bin")).toBeNull();
          expect((await fs.readMeta(fs.stat("/b.bin")!.id)).meta).toEqual({ cpu: "z80" });
        });
      });

      describe("notes across a write that carries new metadata", () => {
        const note = { id: "n", text: "hello", createdAt: 1, updatedAt: 1 };

        beforeEach(async () => {
          await fs.writeFile("/a.bin", bytes(1), { meta: { rev: 1 } });
          await fs.setUserMeta("/a.bin", { notes: [note] });
        });

        it("keeps them once the write has landed", async () => {
          await fs.writeFile("/a.bin", bytes(2), { meta: { rev: 2 } });

          expect(await fs.readMeta(fs.stat("/a.bin")!.id)).toEqual({ meta: { rev: 2 }, notes: [note] });
        });

        it("shows them while the write is still pending, and after it lands", async () => {
          const id = fs.writeFileSync("/a.bin", bytes(2), { meta: { rev: 2 } }).id;

          expect(await fs.readMeta(id)).toEqual({ meta: { rev: 2 }, notes: [note] });
          expect((await fs.readMetaMany([id])).get(id)).toEqual({ meta: { rev: 2 }, notes: [note] });

          await fs.flush();
          fs = await open();
          expect(await fs.readMeta(id)).toEqual({ meta: { rev: 2 }, notes: [note] });
        });

        it("keeps a note added while an earlier write was still pending", async () => {
          fs.writeFileSync("/a.bin", bytes(2), { meta: { rev: 2 } });
          const later = { id: "m", text: "later", createdAt: 2, updatedAt: 2 };
          await fs.setUserMeta("/a.bin", { notes: [note, later] });
          await fs.writeFile("/a.bin", bytes(3), { meta: { rev: 3 } });

          expect((await fs.readMeta(fs.stat("/a.bin")!.id)).notes).toEqual([note, later]);
        });
      });

      it("returns empty metadata for a file that never had any", async () => {
        await fs.writeFile("/a.bin", bytes(1));
        expect(await fs.readMeta(fs.stat("/a.bin")!.id)).toEqual({ meta: {}, notes: [] });
      });

      it("rejects a facet that is not a scalar", async () => {
        await expect(
          fs.writeFile("/a.bin", bytes(1), { facets: { regions: [1, 2] } as never }),
        ).rejects.toThrow(/string or number/);
      });

      it("changes a file's type without touching its name", async () => {
        await fs.writeFile("/kernal.rom", bytes(1), { typeId: "binary-rom" });

        const changed = await fs.setTypeId("/kernal.rom", "machine-rom");

        expect(changed.typeId).toBe("machine-rom");
        expect(changed.name).toBe("kernal.rom");
        expect(fs.search({ typeIds: ["binary-rom"] }).total).toBe(0);
        expect(fs.search({ typeIds: ["machine-rom"] }).total).toBe(1);
      });

      it("keeps facets and type across a reopen", async () => {
        await fs.writeFile("/a.chr", bytes(1), {
          typeId: "character-rom",
          facets: { manufacturer: "Commodore" },
        });
        await fs.flush();

        const reopened = await open();
        expect(reopened.stat("/a.chr")?.facets).toEqual({ manufacturer: "Commodore" });
        expect(reopened.stat("/a.chr")?.typeId).toBe("character-rom");
      });
    });

    describe("reads see pending writes", () => {
      it("returns a synchronous write before its commit has landed", () => {
        fs.writeFileSync("/a.asm", text("ORG $0"), { typeId: "assembly" });

        // No await: this is what a pagehide handler leaves behind.
        expect(fs.stat("/a.asm")).not.toBeNull();
        expect(fs.search({ typeIds: ["assembly"] }).total).toBe(1);
      });

      it("returns the payload of a write that has not committed yet", async () => {
        fs.writeFileSync("/a.asm", text("ORG $0"));
        expect((await fs.readFile("/a.asm")).payload.data).toBe("ORG $0");
      });

      it("commits a synchronous write without further prompting", async () => {
        fs.writeFileSync("/a.asm", text("ORG $0"));
        await fs.flush();

        expect((await (await open()).readFile("/a.asm")).payload.data).toBe("ORG $0");
      });

      it("lands two rapid saves of one file in the order they were made", async () => {
        fs.writeFileSync("/a.asm", text("first"));
        fs.writeFileSync("/a.asm", text("second"));
        await fs.flush();

        expect((await (await open()).readFile("/a.asm")).payload.data).toBe("second");
      });
    });

    describe("change notifications", () => {
      it("reports creation, update, move and removal", async () => {
        const seen: string[] = [];
        const stop = fs.subscribe((event) => seen.push(event.type));

        await fs.writeFile("/a.chr", bytes(1));
        await fs.writeFile("/a.chr", bytes(2));
        await fs.createFolder("/B");
        await fs.move("/a.chr", "/B");
        await fs.remove("/B/a.chr");
        stop();

        expect(seen).toEqual(["created", "updated", "created", "moved", "removed"]);
      });

      it("says where a moved node came from", async () => {
        await fs.writeFile("/a.chr", bytes(1));
        await fs.createFolder("/B");
        const events: Array<{ path: string; fromPath?: string }> = [];
        fs.subscribe((event) => events.push(event as { path: string; fromPath?: string }));

        await fs.move("/a.chr", "/B");

        expect(events[0]).toMatchObject({ path: "/B/a.chr", fromPath: "/a.chr" });
      });

      it("stops notifying once unsubscribed", async () => {
        const seen: string[] = [];
        fs.subscribe((event) => seen.push(event.type))();

        await fs.writeFile("/a.chr", bytes(1));

        expect(seen).toEqual([]);
      });
    });

    describe("space", () => {
      it("sums the payload bytes it holds", async () => {
        await fs.writeFile("/a.bin", bytes(1, 2, 3));
        await fs.writeFile("/b.bin", bytes(1, 2));
        await fs.createFolder("/C");

        const space = await fs.space();

        expect(space.vfsBytes).toBe(5);
        expect(space.fileCount).toBe(2);
        expect(space.folderCount).toBe(1);
      });

      it("reports the browser estimate as unavailable rather than guessing", async () => {
        // jsdom has no navigator.storage.estimate, which is the same situation
        // as an older WebKit build.
        const space = await fs.space();
        expect(space.estimateAvailable).toBe(false);
        expect(space.quota).toBeNull();
      });
    });

    describe("clearing", () => {
      it("empties everything but leaves a usable root", async () => {
        await fs.writeFile("/Songs/a.rsong.json", json({}), { createParents: true });

        await fs.clear();

        expect(fs.list("/").total).toBe(0);
        await expect(fs.writeFile("/b.chr", bytes(1))).resolves.toBeDefined();
      });
    });

    describe("reading many files at once", () => {
      it("hands back every file asked for", async () => {
        await fs.writeFile("/a.chr", bytes(1, 2));
        await fs.writeFile("/b.chr", bytes(3, 4, 5));
        const ids = [fs.stat("/a.chr")!.id, fs.stat("/b.chr")!.id];

        const files = await fs.readFilesMany(ids);

        expect(files.size).toBe(2);
        expect([...(files.get(ids[0])!.payload.data as Uint8Array)]).toEqual([1, 2]);
        expect([...(files.get(ids[1])!.payload.data as Uint8Array)]).toEqual([3, 4, 5]);
      });

      it("brings each file's metadata with it", async () => {
        await fs.writeFile("/a.chr", bytes(1), { meta: { note: "hello" } });
        const id = fs.stat("/a.chr")!.id;

        const files = await fs.readFilesMany([id]);

        expect(files.get(id)!.meta.meta).toEqual({ note: "hello" });
      });

      it("sees a write that has not been flushed yet", async () => {
        const node = fs.writeFileSync("/pending.chr", bytes(7, 7));

        const files = await fs.readFilesMany([node.id]);

        expect([...(files.get(node.id)!.payload.data as Uint8Array)]).toEqual([7, 7]);
      });

      it("skips an id that is not there rather than failing the whole page", async () => {
        await fs.writeFile("/a.chr", bytes(1));
        const id = fs.stat("/a.chr")!.id;

        const files = await fs.readFilesMany([id, "gone"]);

        expect(files.size).toBe(1);
        expect(files.has(id)).toBe(true);
      });

      it("skips a folder, which has no payload to read", async () => {
        await fs.createFolder("/Songs");
        const folderId = fs.stat("/Songs")!.id;

        expect((await fs.readFilesMany([folderId])).size).toBe(0);
      });

      it("asks for nothing when given nothing", async () => {
        expect((await fs.readFilesMany([])).size).toBe(0);
      });

      it("reads the same bytes the single read would", async () => {
        await fs.writeFile("/a.chr", bytes(1, 2, 3));
        const id = fs.stat("/a.chr")!.id;

        const one = await fs.readFileById(id);
        const many = await fs.readFilesMany([id]);

        expect(many.get(id)!.payload).toEqual(one.payload);
        expect(many.get(id)!.node).toEqual(one.node);
      });
    });

    describe("seeding bundled content", () => {
      const song = (bpm: number) => ({ encoding: "json", data: { bpm } }) as const;
      const seed = (version: number, bpm = 120) =>
        fs.seedBuiltin("/Songs/demo.rsong.json", song(bpm), {
          typeId: "song",
          toolId: "chiptune",
          builtinKey: "demo",
          builtinVersion: version,
          facets: { bpm },
        });

      it("creates the folders it needs, so a tool seeds without a setup step", async () => {
        await seed(1);
        expect(fs.stat("/Songs")?.kind).toBe("folder");
      });

      it("produces a read-only node, which no other call can", async () => {
        await seed(1);

        const node = fs.stat("/Songs/demo.rsong.json");
        expect(node?.readOnly).toBe(true);
        expect(node?.origin).toBe("builtin");
        expect(node?.builtinKey).toBe("demo");
      });

      it("stores what was seeded, not a description of it", async () => {
        await seed(1);
        const file = await fs.readFile("/Songs/demo.rsong.json");
        expect(file.payload.data).toEqual({ bpm: 120 });
      });

      it("reports what it did, so a tool can log a first run", async () => {
        expect(await seed(1)).toEqual({ written: 1, updated: 0, unchanged: 0, blocked: [] });
      });

      it("leaves an up-to-date copy alone rather than rewriting every startup", async () => {
        await seed(1);
        expect(await seed(1)).toEqual({ written: 0, updated: 0, unchanged: 1, blocked: [] });
      });

      it("leaves a newer stored copy alone, so a downgrade cannot undo an update", async () => {
        await seed(5);
        expect(await seed(2)).toEqual({ written: 0, updated: 0, unchanged: 1, blocked: [] });
        const file = await fs.readFile("/Songs/demo.rsong.json");
        expect(file.node.builtinVersion).toBe(5);
      });

      it("rewrites a stale copy", async () => {
        await seed(1, 120);

        expect(await seed(2, 140)).toEqual({ written: 0, updated: 1, unchanged: 0, blocked: [] });

        const file = await fs.readFile("/Songs/demo.rsong.json");
        expect(file.payload.data).toEqual({ bpm: 140 });
        expect(file.node.facets).toEqual({ bpm: 140 });
      });

      it("keeps the same node across an update, so anything holding its id still works", async () => {
        await seed(1);
        const before = fs.stat("/Songs/demo.rsong.json")?.id;

        await seed(2);

        expect(fs.stat("/Songs/demo.rsong.json")?.id).toBe(before);
      });

      it("carries the user's pin and tags across an update", async () => {
        await seed(1);
        await fs.setUserMeta("/Songs/demo.rsong.json", { isPinned: true, tags: ["favourite"] });

        await seed(2, 140);

        const node = fs.stat("/Songs/demo.rsong.json");
        expect(node?.isPinned).toBe(true);
        expect(node?.tags).toEqual(["favourite"]);
      });

      it("carries the user's notes across an update", async () => {
        await seed(1);
        await fs.setUserMeta("/Songs/demo.rsong.json", {
          notes: [{ id: "n1", text: "slow it down", createdAt: 1, updatedAt: 1 }],
        });

        await seed(2, 140);

        const meta = await fs.readMeta(fs.stat("/Songs/demo.rsong.json")!.id);
        expect(meta.notes).toHaveLength(1);
        expect(meta.notes[0].text).toBe("slow it down");
      });

      it("refuses to overwrite a file the user saved there themselves", async () => {
        await fs.writeFile("/Songs/demo.rsong.json", song(90), { createParents: true });

        await expectVfsError(seed(1), "EXISTS");

        const file = await fs.readFile("/Songs/demo.rsong.json");
        expect(file.payload.data).toEqual({ bpm: 90 });
      });

      it("refuses bundled content with no stable identity", async () => {
        await expectVfsError(
          fs.seedBuiltin("/Songs/x.rsong.json", song(1), {
            typeId: "song",
            builtinKey: "",
            builtinVersion: 1,
          }),
          "INVALID_NAME",
        );
      });

      it("refuses to seed over a folder", async () => {
        await fs.createFolder("/Songs/demo.rsong.json", { createParents: true });
        await expectVfsError(seed(1), "NOT_A_FILE");
      });

      it("refuses the root, which is a folder and not a file", async () => {
        await expectVfsError(
          fs.seedBuiltin("/", song(1), { typeId: "song", builtinKey: "x", builtinVersion: 1 }),
          "INVALID_PATH",
        );
      });

      it("seeds a whole set in one pass and totals what it did", async () => {
        const entries = [1, 2, 3].map((n) => ({
          path: `/Songs/demo-${n}.rsong.json`,
          payload: song(n * 10),
          options: { typeId: "song", builtinKey: `demo-${n}`, builtinVersion: 1 },
        }));

        expect(await fs.seedBuiltins(entries)).toEqual({ written: 3, updated: 0, unchanged: 0, blocked: [] });
        expect(fs.search({ typeIds: ["song"] }).total).toBe(3);
      });

      it("seeds the rest when something of the user's holds a bundled path", async () => {
        await fs.writeFile("/Songs/demo-2.rsong.json", json({ mine: true }), { createParents: true });
        await fs.createFolder("/Songs/demo-3.rsong.json");
        const entries = [1, 2, 3, 4].map((n) => ({
          path: `/Songs/demo-${n}.rsong.json`,
          payload: song(n * 10),
          options: { typeId: "song", builtinKey: `demo-${n}`, builtinVersion: 1 },
        }));

        expect(await fs.seedBuiltins(entries)).toEqual({
          written: 2,
          updated: 0,
          unchanged: 0,
          blocked: ["/Songs/demo-2.rsong.json", "/Songs/demo-3.rsong.json"],
        });
        expect(fs.stat("/Songs/demo-2.rsong.json")?.origin).toBe("user");
        expect(fs.stat("/Songs/demo-4.rsong.json")?.origin).toBe("builtin");
      });

      /*
       * A bundled file is the same file wherever it sits: its `builtinKey` says so.
       * Seeding looked for the stored copy at its path only. The folder a tool's
       * built-ins live in is an ordinary folder, which Files can rename; after
       * that every built-in was written a second time at the old path, shown
       * twice in the tool's library, and neither copy could be deleted.
       */
      describe("after the folder of the bundled files is renamed", () => {
        const entries = (version = 1, bump = 0) =>
          [1, 2, 3].map((n) => ({
            path: `/Songs/demo-${n}.rsong.json`,
            payload: song(n * 10 + bump),
            options: { typeId: "song", builtinKey: `demo-${n}`, builtinVersion: version },
          }));

        beforeEach(async () => {
          await fs.seedBuiltins(entries());
          await fs.rename("/Songs", "Tunes");
        });

        it("writes nothing again: the files are found by their keys", async () => {
          expect(await fs.seedBuiltins(entries())).toEqual({ written: 0, updated: 0, unchanged: 3, blocked: [] });

          expect(fs.search({ typeIds: ["song"] }).total).toBe(3);
          expect(fs.stat("/Songs/demo-1.rsong.json")).toBeNull();
          // Seeding does not bring the old folder back to hold copies.
          expect(fs.stat("/Songs")).toBeNull();
        });

        it("writes nothing again one at a time either", async () => {
          const [first] = entries();
          expect(await fs.seedBuiltin(first.path, first.payload, first.options)).toEqual({ written: 0, updated: 0, unchanged: 1, blocked: [] });
          expect(fs.search({ typeIds: ["song"] }).total).toBe(3);
        });

        it("brings a newer version to the file where it now is, with the user's pin and notes", async () => {
          const moved = fs.stat("/Tunes/demo-2.rsong.json")!;
          await fs.setUserMeta("/Tunes/demo-2.rsong.json", { isPinned: true, notes: [{ id: "n1", text: "the bridge", createdAt: 1, updatedAt: 1 }] });

          expect(await fs.seedBuiltins(entries(2, 1))).toEqual({ written: 0, updated: 3, unchanged: 0, blocked: [] });

          const updated = fs.stat("/Tunes/demo-2.rsong.json")!;
          expect(updated).toMatchObject({ id: moved.id, builtinVersion: 2, isPinned: true, readOnly: true });
          expect((await fs.readFile("/Tunes/demo-2.rsong.json")).payload.data).toEqual({ bpm: 21 });
          expect((await fs.readMeta(updated.id)).notes.map((note) => note.text)).toEqual(["the bridge"]);
          expect(fs.search({ typeIds: ["song"] }).total).toBe(3);
          expect(fs.stat("/Songs")).toBeNull();
        });

        it("is not blocked by a file of the user's at the old path", async () => {
          await fs.writeFile("/Songs/demo-1.rsong.json", json({ mine: true }), { createParents: true });

          expect(await fs.seedBuiltins(entries())).toEqual({ written: 0, updated: 0, unchanged: 3, blocked: [] });
          expect(fs.stat("/Songs/demo-1.rsong.json")?.origin).toBe("user");
        });

        it("still writes a bundled file that is new, at its own path", async () => {
          const more = [...entries(), { path: "/Songs/demo-4.rsong.json", payload: song(40), options: { typeId: "song", builtinKey: "demo-4", builtinVersion: 1 } }];

          expect(await fs.seedBuiltins(more)).toEqual({ written: 1, updated: 0, unchanged: 3, blocked: [] });
          expect(fs.stat("/Songs/demo-4.rsong.json")?.origin).toBe("builtin");
        });

        it("is the same after a reopen", async () => {
          fs = await open();

          expect(await fs.seedBuiltins(entries())).toEqual({ written: 0, updated: 0, unchanged: 3, blocked: [] });
          expect(fs.search({ typeIds: ["song"] }).total).toBe(3);
        });
      });

      it("keeps a pin made while a newer version is being seeded", async () => {
        await seed(1);

        // The re-seed reads the user's notes before it writes; the pin lands in between.
        const reseeding = seed(2, 140);
        const pinning = fs.setUserMeta("/Songs/demo.rsong.json", { isPinned: true });
        await Promise.all([reseeding, pinning]);

        expect(fs.stat("/Songs/demo.rsong.json")).toMatchObject({ builtinVersion: 2, isPinned: true });
      });

      it("keeps a key to its type: another type's file under the same key is another file", async () => {
        await seed(1);

        const report = await fs.seedBuiltin("/Assembly/demo.asm", { encoding: "text", data: "nop" }, { typeId: "assembly", builtinKey: "demo", builtinVersion: 1 });

        expect(report).toEqual({ written: 1, updated: 0, unchanged: 0, blocked: [] });
        expect(fs.stat("/Assembly/demo.asm")?.origin).toBe("builtin");
        expect(fs.stat("/Songs/demo.rsong.json")?.origin).toBe("builtin");
      });

      it("survives a reopen, which is what proves the seed was stored", async () => {
        await seed(1);
        fs = await open();

        const node = fs.stat("/Songs/demo.rsong.json");
        expect(node?.readOnly).toBe(true);
        expect(node?.builtinVersion).toBe(1);
      });
    });

    describe("folders carry their own metadata", () => {
      it("takes facets and a type as it is created, which is what a project is", async () => {
        await fs.createFolder("/Assembly/My Game", {
          createParents: true,
          typeId: "assembly",
          facets: { machineId: "zx-spectrum", fileCount: 2 },
        });

        const node = fs.stat("/Assembly/My Game");
        expect(node?.facets).toEqual({ machineId: "zx-spectrum", fileCount: 2 });
        expect(node?.typeId).toBe("assembly");
      });

      it("is findable by facet like any file", async () => {
        await fs.createFolder("/Assembly/A", { createParents: true, facets: { machineId: "c64" } });
        await fs.createFolder("/Assembly/B", { facets: { machineId: "zx-spectrum" } });

        // `search` returns files, so the folder facets are read back directly -
        // what matters is that a folder can hold them at all.
        expect(fs.stat("/Assembly/A")?.facets).toEqual({ machineId: "c64" });
        expect(fs.stat("/Assembly/B")?.facets).toEqual({ machineId: "zx-spectrum" });
      });

      it("accepts facets set after the fact", async () => {
        await fs.createFolder("/Assembly");

        await fs.setFacets("/Assembly", { machineId: "c64" });

        expect(fs.stat("/Assembly")?.facets).toEqual({ machineId: "c64" });
      });

      it("accepts bulky metadata too", async () => {
        await fs.createFolder("/Assembly");

        await fs.setMeta("/Assembly", { mainFile: "main.asm" });

        const meta = await fs.readMeta(fs.stat("/Assembly")!.id);
        expect(meta.meta).toEqual({ mainFile: "main.asm" });
      });

      it("survives a reopen", async () => {
        await fs.createFolder("/Assembly", { facets: { machineId: "c64" } });
        fs = await open();

        expect(fs.stat("/Assembly")?.facets).toEqual({ machineId: "c64" });
      });
    });

    describe("names in storage", () => {
      it("refuses a commit that would give two nodes one name in a folder, and applies none of it", async () => {
        const first = await fs.writeFile("/a.bin", bytes(1));
        const records = await backend.load();
        const stored = records.find((record) => record.id === first.id) as VfsNodeRecord;

        // What another tab's write looks like to the store: the same folder
        // and name, under an id this session never issued.
        const clash = backend.commit({ puts: [{ record: { ...stored, id: "from-another-tab" } }], deletes: [] });

        await expect(clash).rejects.toBeDefined();
        expect((await backend.load()).filter((record) => record.name === "a.bin")).toHaveLength(1);
      });
    });

    describe("commit serialisation", () => {
      it("lands two writes of one file in the order they were issued", async () => {
        // The invariant the whole staging layer exists for: a save that is
        // still in flight must not be overtaken by the next one.
        const first = fs.writeFile("/a.chr", bytes(1));
        const second = fs.writeFile("/a.chr", bytes(2));
        const third = fs.writeFile("/a.chr", bytes(3));
        await Promise.all([first, second, third]);

        const read = await fs.readFile("/a.chr");
        expect(Array.from(read.payload.data as Uint8Array)).toEqual([3]);
      });

      it("reports each write to subscribers, in order", async () => {
        const seen: string[] = [];
        fs.subscribe((event) => seen.push(event.type));

        await fs.writeFile("/a.chr", bytes(1));
        await fs.writeFile("/a.chr", bytes(2));

        expect(seen).toEqual(["created", "updated"]);
      });

      it("keeps a synchronous write and the async one that follows it in order", async () => {
        // `writeFileSync` returns before its commit, which is what makes it
        // safe from a pagehide handler; the next write must still land after.
        fs.writeFileSync("/a.chr", bytes(1));
        await fs.writeFile("/a.chr", bytes(2));

        expect(Array.from((await fs.readFile("/a.chr")).payload.data as Uint8Array)).toEqual([2]);
      });

      it("writes several files concurrently without losing any of them", async () => {
        await Promise.all(
          Array.from({ length: 8 }, (_, index) => fs.writeFile(`/f${index}.chr`, bytes(index))),
        );

        for (let index = 0; index < 8; index += 1) {
          expect(fs.exists(`/f${index}.chr`)).toBe(true);
        }
      });
    });

    describe("what read-only refuses, and what it does not", () => {
      beforeEach(async () => {
        await fs.writeFile("/Character ROMs/stock.chr", bytes(1), { createParents: true });
        await makeReadOnly("/Character ROMs/stock.chr");
      });

      it("refuses every write to its content or its own metadata", async () => {
        await expectVfsError(fs.setMeta("/Character ROMs/stock.chr", { rows: 8 }), "READ_ONLY");
        await expectVfsError(fs.setFacets("/Character ROMs/stock.chr", { systemId: "c64" }), "READ_ONLY");
        await expectVfsError(fs.setTypeId("/Character ROMs/stock.chr", "binary-rom"), "READ_ONLY");
      });

      it("allows the user's own metadata, which is the asymmetry that matters", async () => {
        // `setUserMeta` is pins, tags and notes: the user's annotations on
        // content they cannot edit. `setMeta` is the document's own data, which
        // belongs to whoever bundled it.
        const tagged = await fs.setUserMeta("/Character ROMs/stock.chr", { tags: ["c64"] });

        expect(tagged.tags).toEqual(["c64"]);
      });

      it("refuses a synchronous write too, not only the awaited one", () => {
        expect(() => fs.writeFileSync("/Character ROMs/stock.chr", bytes(9))).toThrow(/read-only|built-in/i);
      });
    });

    describe("renaming a folder", () => {
      it("moves every descendant's path with it", async () => {
        await fs.writeFile("/Before/one.chr", bytes(1), { createParents: true });
        await fs.writeFile("/Before/deep/two.chr", bytes(2), { createParents: true });

        await fs.rename("/Before", "After");

        // Paths are derived from the parent chain rather than stored, so this
        // is one record write however deep the tree is.
        expect(fs.exists("/After/one.chr")).toBe(true);
        expect(fs.exists("/After/deep/two.chr")).toBe(true);
        expect(fs.exists("/Before/one.chr")).toBe(false);
      });

      it("keeps every descendant's id, so open documents still resolve", async () => {
        await fs.writeFile("/Before/one.chr", bytes(1), { createParents: true });
        const id = fs.stat("/Before/one.chr")!.id;

        await fs.rename("/Before", "After");

        expect(fs.statById(id)?.path).toBe("/After/one.chr");
      });

      it("survives a reopen, because the paths were never stored", async () => {
        await fs.writeFile("/Before/deep/two.chr", bytes(2), { createParents: true });
        await fs.rename("/Before", "After");

        fs = await open();

        expect(fs.exists("/After/deep/two.chr")).toBe(true);
      });

      it("tells subscribers where the folder came from", async () => {
        await fs.createFolder("/Before");
        const moves: { type: string; fromPath?: string }[] = [];
        fs.subscribe((event) => moves.push(event as { type: string; fromPath?: string }));

        await fs.rename("/Before", "After");

        expect(moves.some((event) => event.fromPath === "/Before")).toBe(true);
      });
    });

    describe("errors", () => {
      it("reports a missing file as NOT_FOUND", async () => {
        await expectVfsError(fs.readFile("/nope.chr"), "NOT_FOUND");
      });

      it("refuses to read a folder as a file", async () => {
        await fs.createFolder("/Songs");
        await expectVfsError(fs.readFile("/Songs"), "NOT_A_FILE");
      });

      it("says the root is the root, rather than calling it a bad name", async () => {
        // The root's basename is the empty string, so a name check running
        // first would report "invalid name" for what is really "that is a
        // folder" - an error message pointing at the wrong problem.
        await expectVfsError(fs.writeFile("/", bytes(1)), "INVALID_PATH");
      });

      it("refuses to list a file as a folder", async () => {
        await fs.writeFile("/a.chr", bytes(1));
        expect(() => fs.list("/a.chr")).toThrow(/is a file/);
      });
    });
  });
}
