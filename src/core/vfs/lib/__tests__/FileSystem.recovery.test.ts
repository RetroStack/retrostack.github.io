/**
 * Crash recovery.
 *
 * The conformance suite drives the filesystem through its public surface; these
 * tests reach behind it, because the interesting cases are the ones where a
 * session ended before its commits landed. A shared journal plus a backend that
 * can be made to fail is what simulates a tab that was closed mid-write.
 */

import { createMemoryStorage } from "@/core/lib/storage/interfaces";
import type { IEnumerableKeyValueStorage } from "@/core/lib/storage/interfaces";
import { VfsError } from "../errors";
import { FileSystem } from "../FileSystem";
import { MemoryBackend } from "../MemoryBackend";
import * as journalModule from "../journal";
import { VfsJournal, journalKeys, type VfsJournalEntry } from "../journal";
import { VFS_JOURNAL_MAX_ENTRY_BYTES } from "../keys";
import type { VfsChangeEvent, VfsPayload } from "../types";
import { createMemoryFileSystem } from "@/core/vfs/lib/instance";

const text = (value: string): VfsPayload => ({ encoding: "text", data: value });
const bytes = (...values: number[]): VfsPayload => ({
  encoding: "bytes",
  data: new Uint8Array(values),
});

describe("recovering an interrupted session", () => {
  let backend: MemoryBackend;
  let storage: IEnumerableKeyValueStorage;
  let clock: number;

  beforeEach(() => {
    backend = new MemoryBackend();
    storage = createMemoryStorage();
    clock = 1_000;
  });

  /**
   * What is journaled, read without taking it over. Loading a journal is what
   * a start does, and it moves every entry it finds under its own key.
   */
  function journalContents(): VfsJournalEntry[] {
    return journalKeys(storage).flatMap(
      (key) => JSON.parse(storage.getItem(key) ?? "[]") as VfsJournalEntry[],
    );
  }

  /** A session sharing the backend and the journal, as a reload would. */
  async function session(): Promise<FileSystem> {
    const fs = new FileSystem(backend, {
      journal: new VfsJournal(storage),
      now: () => (clock += 1),
    });
    await fs.initialize();
    return fs;
  }

  it("replays a write whose commit never landed", async () => {
    const first = await session();
    backend.failNextCommit = new Error("tab closed");
    const error = jest.spyOn(console, "error").mockImplementation(() => {});

    first.writeFileSync("/main.asm", text("ORG $8000"), { typeId: "assembly" });
    await first.flush();
    error.mockRestore();

    // The commit failed, so nothing reached the backend.
    expect((await backend.load()).some((record) => record.name === "main.asm")).toBe(false);

    const next = await session();

    expect(next.stat("/main.asm")).not.toBeNull();
    expect((await next.readFile("/main.asm")).payload.data).toBe("ORG $8000");
  });

  it("leaves nothing to replay once the journal has been applied", async () => {
    const first = await session();
    backend.failNextCommit = new Error("tab closed");
    const error = jest.spyOn(console, "error").mockImplementation(() => {});
    first.writeFileSync("/main.asm", text("ORG $0"));
    await first.flush();
    error.mockRestore();

    await session();
    const third = await session();

    expect(third.list("/").total).toBe(1);
    expect(journalContents()).toEqual([]);
  });

  it("replays bytes intact, not as an array-like copy", async () => {
    const first = await session();
    backend.failNextCommit = new Error("tab closed");
    const error = jest.spyOn(console, "error").mockImplementation(() => {});
    first.writeFileSync("/rom.bin", bytes(0, 128, 255));
    await first.flush();
    error.mockRestore();

    const payload = (await (await session()).readFile("/rom.bin")).payload;

    expect(payload.data).toBeInstanceOf(Uint8Array);
    expect(Array.from(payload.data as Uint8Array)).toEqual([0, 128, 255]);
  });

  it("does not undo a newer committed state with an older journal entry", async () => {
    // The entry did land; only the acknowledgement was lost. Replaying it would
    // roll the file back to the version the user had already replaced.
    const first = await session();
    await first.writeFile("/main.asm", text("old"));
    const record = (await backend.load()).find((entry) => entry.name === "main.asm")!;

    const journal = new VfsJournal(storage);
    journal.put(record, { encoding: "text", text: "old" });

    await backend.commit({
      puts: [
        { record: { ...record, updatedAt: record.updatedAt + 100 } },
        {
          record: { ...record, updatedAt: record.updatedAt + 100 },
          content: { id: record.id, encoding: "text", data: "new" },
        },
      ],
      deletes: [],
    });

    const next = await session();

    expect((await next.readFile("/main.asm")).payload.data).toBe("new");
  });

  it("replays a delete, so a removed file does not come back", async () => {
    const first = await session();
    await first.writeFile("/gone.chr", bytes(1));
    await first.flush();

    const record = (await backend.load()).find((entry) => entry.name === "gone.chr")!;
    new VfsJournal(storage).delete([record.id]);

    const next = await session();

    expect(next.exists("/gone.chr")).toBe(false);
    expect((await backend.load()).some((entry) => entry.id === record.id)).toBe(false);
  });

  it("replays a write that was never even attempted, as a killed tab would leave it", async () => {
    // Not a failed commit: a `writeFileSync` from a pagehide handler whose
    // flush never ran at all, which is the case the journal exists for.
    const first = await session();
    first.writeFileSync("/main.asm", text("ORG $8000"), { typeId: "assembly" });

    // The process ends here — no flush, so nothing reached the backend.
    expect((await backend.load()).some((record) => record.name === "main.asm")).toBe(false);

    const next = await session();

    expect((await next.readFile("/main.asm")).payload.data).toBe("ORG $8000");
  });

  /*
   * A journaled write names the folder it goes into by id. Replaying it never
   * checked that the folder was still there, and neither does a commit: the
   * file was stored under a folder that did not exist, where nothing lists it
   * and nothing can delete it.
   */
  describe("a journaled write into a folder that has gone since", () => {
    async function writeThenFolderGoes() {
      const first = await session();
      await first.createFolder("/Work");
      backend.failNextCommit = new Error("tab closed");
      const error = jest.spyOn(console, "error").mockImplementation(() => {});
      first.writeFileSync("/Work/draft.asm", text("unsaved"), { typeId: "assembly" });
      await first.flush();
      error.mockRestore();
      const id = first.stat("/Work/draft.asm")!.id;

      // Another tab, which never heard of the draft, deletes the folder.
      const folder = (await backend.load()).find((record) => record.name === "Work")!;
      await backend.commit({ puts: [], deletes: [folder.id] });
      return id;
    }

    it("is replayed at the root under a recovered name, not into nowhere", async () => {
      const id = await writeThenFolderGoes();

      const next = await session();

      expect(next.statById(id)?.path).toBe("/draft (recovered).asm");
      expect((await next.readFileById(id)).payload.data).toBe("unsaved");
      expect(journalContents()).toEqual([]);
    });

    it("is stored there, and is there at every later start", async () => {
      const id = await writeThenFolderGoes();
      await session();

      const later = await session();

      expect(later.statById(id)?.path).toBe("/draft (recovered).asm");
      expect(later.search({ typeIds: ["assembly"] })).toMatchObject({ total: 1 });
    });
  });

  describe("a store that already holds a file with no folder", () => {
    async function storeWithALostFile() {
      const first = await session();
      await first.createFolder("/Work");
      const file = await first.writeFile("/Work/old.asm", text("kept"), { typeId: "assembly" });
      // What the fault left behind in earlier builds: the folder gone, the file still stored.
      const folder = (await backend.load()).find((record) => record.name === "Work")!;
      await backend.commit({ puts: [], deletes: [folder.id] });
      return file.id;
    }

    it("puts it at the root under a recovered name when the filesystem opens", async () => {
      const id = await storeWithALostFile();

      const next = await session();
      await next.flush();

      expect(next.statById(id)?.path).toBe("/old (recovered).asm");
      expect((await next.readFileById(id)).payload.data).toBe("kept");
      expect((await backend.load()).find((record) => record.id === id)).toMatchObject({ name: "old (recovered).asm" });
    });

    it("counts it once in the space report, and lets it be deleted", async () => {
      const id = await storeWithALostFile();
      const next = await session();
      await next.flush();

      expect(await next.space()).toMatchObject({ fileCount: 1, vfsBytes: 4 });
      await next.remove(next.statById(id)!.path);
      expect(await next.space()).toMatchObject({ fileCount: 0, vfsBytes: 0 });
    });

    it("brings back a lost folder with what is in it", async () => {
      const first = await session();
      await first.ensureFolder("/Outer/Inner");
      await first.writeFile("/Outer/Inner/deep.asm", text("deep"), { typeId: "assembly" });
      const outer = (await backend.load()).find((record) => record.name === "Outer")!;
      await backend.commit({ puts: [], deletes: [outer.id] });

      const next = await session();
      await next.flush();

      expect((await next.readFile("/Inner (recovered)/deep.asm")).payload.data).toBe("deep");
    });
  });

  /*
   * clear() drops everything and opens again, and opening replays the journal
   * of every tab. It removed only its own tab's entries first, so a write
   * another tab had not landed came straight back into the store that had
   * just been emptied.
   */
  /*
   * A folder is copied one item at a time, and the journal holds only the item
   * that failed: nothing would ever finish the copy. What is left looks like a
   * copy and is not one, which is worse than no copy at all.
   */
  describe("a folder copy that fails part-way", () => {
    it("takes back what it had copied, in this session and at the next start", async () => {
      const fs = await session();
      await fs.writeFile("/Set/a.chr", bytes(1), { createParents: true });
      await fs.writeFile("/Set/b.chr", bytes(2));
      await fs.writeFile("/Set/c.chr", bytes(3));
      await fs.flush();
      const commit = backend.commit.bind(backend);
      let commits = 0;
      backend.commit = async (batch) => {
        // The folder and one file land; the store is full at the next file.
        if (++commits === 3) throw Object.assign(new Error("full"), { name: "QuotaExceededError" });
        return commit(batch);
      };
      const error = jest.spyOn(console, "error").mockImplementation(() => {});

      await expect(fs.copy("/Set", "/Set (Copy)")).rejects.toMatchObject({ code: "QUOTA_EXCEEDED" });
      error.mockRestore();

      expect(fs.stat("/Set (Copy)")).toBeNull();
      expect(fs.list("/Set").total).toBe(3);

      await fs.flush();
      backend.commit = commit;
      const next = await session();
      expect(next.stat("/Set (Copy)")).toBeNull();
      expect(next.list("/").nodes.map((node) => node.name)).toEqual(["Set"]);
      expect(next.list("/Set").total).toBe(3);
    });
  });

  describe("clearing the filesystem", () => {
    it("leaves nothing behind, another tab's unlanded write included", async () => {
      const mine = await session();
      const other = await session();
      backend.failNextCommit = new Error("quota");
      const error = jest.spyOn(console, "error").mockImplementation(() => {});
      await expect(other.writeFile("/theirs.asm", text("X"))).rejects.toBeDefined();
      error.mockRestore();
      expect(journalContents()).toHaveLength(1);

      await mine.clear();

      expect(mine.stat("/theirs.asm")).toBeNull();
      expect(journalContents()).toEqual([]);
      expect((await backend.load()).filter((record) => record.kind === "file")).toEqual([]);

      // And nothing comes back at the next start.
      const next = await session();
      expect(next.stat("/theirs.asm")).toBeNull();
    });

    it("still opens ready for use", async () => {
      const mine = await session();
      await mine.writeFile("/a.asm", text("A"));

      await mine.clear();
      await mine.writeFile("/b.asm", text("B"));

      expect(mine.stat("/a.asm")).toBeNull();
      expect((await mine.readFile("/b.asm")).payload.data).toBe("B");
    });
  });

  describe("the journal's size ceiling", () => {
    /** A payload that serialises past the per-entry limit once base64'd. */
    function oversized(): VfsPayload {
      return { encoding: "bytes", data: new Uint8Array(VFS_JOURNAL_MAX_ENTRY_BYTES) };
    }

    it("journals a file comfortably under the limit", async () => {
      const fs = await session();

      fs.writeFileSync("/small.bin", bytes(1, 2, 3));

      expect(journalContents()).toHaveLength(1);
    });

    /*
     * A file over the limit was still encoded for the journal in full - every
     * byte to base64, then the whole entry to JSON to measure it - before the
     * measurement threw the result away. Its size says as much beforehand.
     */
    describe("a file that its size already says is too large", () => {
      let encode: jest.SpyInstance;

      beforeEach(() => {
        encode = jest.spyOn(journalModule, "serializePayload");
      });

      afterEach(() => {
        encode.mockRestore();
      });

      it("is not encoded for a journal that will not take it, and is stored all the same", async () => {
        const fs = await session();

        await fs.writeFile("/big.rom", oversized());

        expect(encode).not.toHaveBeenCalled();
        expect(journalContents()).toEqual([]);
        expect((await fs.readFile("/big.rom")).node.size).toBe(VFS_JOURNAL_MAX_ENTRY_BYTES);
      });

      it("is not encoded when it is text, either", async () => {
        const fs = await session();

        await fs.writeFile("/big.asm", text("x".repeat(VFS_JOURNAL_MAX_ENTRY_BYTES + 1)));

        expect(encode).not.toHaveBeenCalled();
        expect(journalContents()).toEqual([]);
      });

      it("still drops the entry of the smaller version it replaces", async () => {
        const fs = await session();
        backend.failNextCommit = new Error("tab closed");
        const error = jest.spyOn(console, "error").mockImplementation(() => {});
        await expect(fs.writeFile("/grows.rom", bytes(1, 2, 3))).rejects.toBeDefined();
        expect(journalContents()).toHaveLength(1);

        await fs.writeFile("/grows.rom", oversized());
        error.mockRestore();

        // The small version must not be replayed over the large one at the next start.
        expect(journalContents()).toEqual([]);
      });

      it("encodes a file that fits, once", async () => {
        const fs = await session();

        await fs.writeFile("/small.bin", bytes(1, 2, 3));

        expect(encode).toHaveBeenCalledTimes(1);
      });
    });

    it("refuses to journal one over it, and says so by returning no entry", () => {
      const journal = new VfsJournal(storage);
      const record = {
        id: "n1",
        parentId: "root",
        kind: "file",
        name: "big.rom",
        ext: "rom",
        typeId: "binary-rom",
        toolId: "",
        size: 0,
        createdAt: 1,
        updatedAt: 1,
        readOnly: false,
        locked: false,
        origin: "user",
        builtinKey: "",
        builtinVersion: 0,
        isPinned: false,
        tags: [],
        facets: {},
      } as unknown as Parameters<VfsJournal["put"]>[0];

      const journaled = journal.put(record, {
        encoding: "bytes",
        base64: "A".repeat(VFS_JOURNAL_MAX_ENTRY_BYTES + 1),
      } as unknown as Parameters<VfsJournal["put"]>[1]);

      expect(journaled).toBeNull();
      expect(journal.load()).toEqual([]);
    });

    it("commits a file too large to journal, but cannot replay it", async () => {
      // The documented limit: localStorage is about 5 MB and bytes have to be
      // base64'd, so a large ROM is written without crash-safety rather than
      // being refused. A write that survives is worth more than one that does
      // not happen.
      const first = await session();
      await first.writeFile("/big.rom", oversized(), { typeId: "binary-rom" });

      expect(first.exists("/big.rom")).toBe(true);
      expect(journalContents()).toEqual([]);
    });

    it("drops a stale journal entry when the same file is rewritten too large", async () => {
      const first = await session();
      first.writeFileSync("/rom.bin", bytes(1, 2, 3));
      expect(journalContents()).toHaveLength(1);

      first.writeFileSync("/rom.bin", oversized());

      // A replay must not resurrect the small version over the large one that
      // is about to be committed.
      expect(journalContents()).toEqual([]);
    });
  });

  it("keeps a failed write journaled rather than losing it silently", async () => {
    const fs = await session();
    backend.failNextCommit = new Error("quota");
    const error = jest.spyOn(console, "error").mockImplementation(() => {});

    fs.writeFileSync("/a.chr", bytes(1));
    await fs.flush();

    expect(error).toHaveBeenCalled();
    expect(journalContents()).toHaveLength(1);
    error.mockRestore();
  });

  it("keeps accepting writes after one commit failed", async () => {
    // A single rejected commit must not poison the queue for everything after.
    const fs = await session();
    backend.failNextCommit = new Error("transient");
    const error = jest.spyOn(console, "error").mockImplementation(() => {});

    fs.writeFileSync("/first.chr", bytes(1));
    await fs.flush();
    await fs.writeFile("/second.chr", bytes(2));
    error.mockRestore();

    expect((await backend.load()).some((entry) => entry.name === "second.chr")).toBe(true);
  });

  describe("a journaled write whose name was taken in the meantime", () => {
    let error: jest.SpyInstance;

    beforeEach(() => {
      error = jest.spyOn(console, "error").mockImplementation(() => {});
    });

    afterEach(() => {
      error.mockRestore();
    });

    /** A session whose write to `/main.asm` was journaled and never reached the store. */
    async function interruptedWrite(): Promise<void> {
      const first = await session();
      backend.failNextCommit = new Error("tab closed");
      first.writeFileSync("/main.asm", text("mine"));
      await first.flush();
    }

    /** What another tab did meanwhile: stored its own `/main.asm`. */
    async function otherTabTakesTheName(): Promise<void> {
      const other = new FileSystem(backend, { journal: new VfsJournal(createMemoryStorage()), now: () => (clock += 1) });
      await other.initialize();
      await other.writeFile("/main.asm", text("theirs"));
    }

    it("still opens, and keeps both files", async () => {
      await interruptedWrite();
      await otherTabTakesTheName();

      const next = await session();

      expect((await next.readFile("/main.asm")).payload.data).toBe("theirs");
      expect((await next.readFile("/main (recovered).asm")).payload.data).toBe("mine");
      expect(journalContents()).toEqual([]);
    });

    it("opens the same way on every start after, without recovering it twice", async () => {
      await interruptedWrite();
      await otherTabTakesTheName();
      await session();

      const again = await session();

      expect(again.list("/").nodes.map((node) => node.name).sort()).toEqual(["main (recovered).asm", "main.asm"]);
    });

    it("recovers a clash the index could not see, reported by the store itself", async () => {
      await interruptedWrite();
      // The other write lands after this session has loaded the index, so only
      // the commit finds out.
      backend.failNextCommit = new DOMException("Unique index violated", "ConstraintError");

      const next = await session();

      expect(next.stat("/main.asm")).toBeNull();
      expect((await next.readFile("/main (recovered).asm")).payload.data).toBe("mine");
      expect((await backend.load()).some((record) => record.name === "main (recovered).asm")).toBe(true);
    });
  });

  describe("two tabs open when one of them is killed", () => {
    it("replays the killed tab's write, which the other tab's saves no longer erase", async () => {
      const tabA = await session();
      const tabB = await session();
      const error = jest.spyOn(console, "error").mockImplementation(() => {});

      // Tab A's commit never lands: the tab is killed with the write journaled.
      backend.failNextCommit = new Error("tab closed");
      tabA.writeFileSync("/from-a.asm", text("ORG $8000"), { typeId: "assembly" });
      await tabA.flush();
      error.mockRestore();
      // Tab B carries on saving, and its saves land.
      await tabB.writeFile("/from-b.asm", text("ORG $9000"), { typeId: "assembly" });

      const next = await session();

      expect((await next.readFile("/from-a.asm")).payload.data).toBe("ORG $8000");
      expect((await next.readFile("/from-b.asm")).payload.data).toBe("ORG $9000");
    });
  });

  describe("a journaled write that still cannot be stored", () => {
    it("does not keep the filesystem from opening, stays readable, and stays journaled", async () => {
      const error = jest.spyOn(console, "error").mockImplementation(() => {});
      const first = await session();
      backend.failNextCommit = new Error("tab closed");
      first.writeFileSync("/main.asm", text("mine"));
      await first.flush();

      backend.failNextCommit = Object.assign(new Error("full"), { name: "QuotaExceededError" });
      const next = await session();
      error.mockRestore();

      expect((await next.readFile("/main.asm")).payload.data).toBe("mine");
      expect(journalContents()).toHaveLength(1);

      // And once there is room, the start after that stores it.
      await session();
      expect((await backend.load()).some((record) => record.name === "main.asm")).toBe(true);
    });
  });

  describe("reads while two writes to one file are queued", () => {
    it("keep returning the newer write after the older one lands", async () => {
      const fs = await session();
      await fs.writeFile("/a.asm", text("v0"));

      // Hold the first commit open so the second write is queued behind it.
      let release!: () => void;
      const held = new Promise<void>((resolve) => (release = resolve));
      const commit = backend.commit.bind(backend);
      let calls = 0;
      backend.commit = async (batch) => {
        calls += 1;
        if (calls === 1) await held;
        return commit(batch);
      };

      fs.writeFileSync("/a.asm", text("v1"));
      fs.writeFileSync("/a.asm", text("v2"));

      // Let the first commit land, and stop before the second one does.
      let secondStarted!: () => void;
      const second = new Promise<void>((resolve) => (secondStarted = resolve));
      const gated = backend.commit;
      backend.commit = async (batch) => {
        secondStarted();
        await new Promise((resolve) => setTimeout(resolve, 20));
        return gated(batch);
      };
      release();
      await second;

      expect((await fs.readFile("/a.asm")).payload.data).toBe("v2");
      await fs.flush();
      expect((await fs.readFile("/a.asm")).payload.data).toBe("v2");
    });
  });

  describe("a commit the browser refuses", () => {
    const quota = (): Error => Object.assign(new Error("full"), { name: "QuotaExceededError" });
    let error: jest.SpyInstance;

    beforeEach(() => {
      error = jest.spyOn(console, "error").mockImplementation(() => {});
    });

    afterEach(() => {
      error.mockRestore();
    });

    it("rejects the write that failed, with the reason, and lets the next one land", async () => {
      const fs = await session();
      backend.failNextCommit = quota();

      await expect(fs.writeFile("/a.asm", text("A"))).rejects.toMatchObject({
        name: "VfsError",
        code: "QUOTA_EXCEEDED",
      });
      await fs.writeFile("/b.asm", text("B"));

      const stored = (await backend.load()).map((record) => record.name);
      expect(stored).toContain("b.asm");
      expect(stored).not.toContain("a.asm");
    });

    it("keeps the failed write journaled when a later write lands", async () => {
      const first = await session();
      backend.failNextCommit = quota();

      await expect(first.writeFile("/a.asm", text("A"))).rejects.toBeInstanceOf(VfsError);
      await first.writeFile("/b.asm", text("B"));

      // The later commit settles its own entry only; the failed one is still
      // there for the next session to replay.
      const next = await session();

      expect((await next.readFile("/a.asm")).payload.data).toBe("A");
      expect((await backend.load()).some((record) => record.name === "a.asm")).toBe(true);
    });

    /*
     * The journal holds one entry per file, and a change to the record alone -
     * a pin, a lock, a rename, a move - was journaled without the bytes. Made
     * after a save that had not landed, it replaced that save's entry; its own
     * small commit then landed and settled it. This session went on reading
     * the saved bytes from memory, and the next one found the old bytes, or for
     * a new file none at all.
     */
    describe("a change to the record alone, after a save that did not land", () => {
      async function failedSaveOfANewFile() {
        const first = await session();
        backend.failNextCommit = quota();
        await expect(first.writeFile("/a.asm", text("B"))).rejects.toMatchObject({ code: "QUOTA_EXCEEDED" });
        return first;
      }

      it("keeps the save across a pin: the next session reads its bytes", async () => {
        const first = await failedSaveOfANewFile();

        await first.setUserMeta("/a.asm", { isPinned: true });
        expect((await first.readFile("/a.asm")).payload.data).toBe("B");

        const next = await session();
        expect(next.stat("/a.asm")).toMatchObject({ isPinned: true });
        expect((await next.readFile("/a.asm")).payload.data).toBe("B");
      });

      it("keeps it across a rename and a lock", async () => {
        const first = await failedSaveOfANewFile();

        await first.rename("/a.asm", "b.asm");
        await first.setLocked("/b.asm", true);

        const next = await session();
        expect(next.stat("/a.asm")).toBeNull();
        expect(next.stat("/b.asm")).toMatchObject({ locked: true });
        expect((await next.readFile("/b.asm")).payload.data).toBe("B");
      });

      it("keeps the newer bytes of a file that was stored before", async () => {
        const first = await session();
        await first.writeFile("/a.asm", text("A"));
        backend.failNextCommit = quota();
        await expect(first.writeFile("/a.asm", text("B"))).rejects.toBeInstanceOf(VfsError);

        await first.setUserMeta("/a.asm", { isPinned: true });

        const next = await session();
        expect((await next.readFile("/a.asm")).payload.data).toBe("B");
      });

      it("stores the bytes with the pin, so they are safe before any restart", async () => {
        const first = await failedSaveOfANewFile();

        await first.setUserMeta("/a.asm", { isPinned: true });

        // The pin's commit carried what the failed one could not write.
        const id = first.stat("/a.asm")!.id;
        expect((await backend.readContent(id))?.data).toBe("B");
        expect(journalContents()).toEqual([]);
      });

      it("keeps the tool metadata of the save that did not land, and the notes already stored", async () => {
        const first = await session();
        await first.writeFile("/a.asm", text("A"), { meta: { cpu: "z80" } });
        await first.setUserMeta("/a.asm", { notes: [{ id: "n1", text: "entry point", createdAt: 1, updatedAt: 1 }] });
        backend.failNextCommit = quota();
        await expect(first.writeFile("/a.asm", text("B"), { meta: { cpu: "6502" } })).rejects.toBeInstanceOf(VfsError);

        await first.rename("/a.asm", "b.asm");

        const next = await session();
        const file = await next.readFile("/b.asm");
        expect(file.payload.data).toBe("B");
        expect(file.meta.meta).toEqual({ cpu: "6502" });
        expect(file.meta.notes.map((note) => note.text)).toEqual(["entry point"]);
      });
    });

    it("rejects a rename and a delete whose commit failed", async () => {
      const fs = await session();
      await fs.writeFile("/a.asm", text("A"));

      backend.failNextCommit = quota();
      await expect(fs.rename("/a.asm", "b.asm")).rejects.toMatchObject({ code: "QUOTA_EXCEEDED" });

      backend.failNextCommit = quota();
      await expect(fs.remove("/b.asm")).rejects.toMatchObject({ code: "QUOTA_EXCEEDED" });
    });

    it("tells subscribers, saying whether the write is journaled", async () => {
      const fs = await session();
      const failures: VfsChangeEvent[] = [];
      fs.subscribe((event) => {
        if (event.type === "commit-failed") failures.push(event);
      });

      backend.failNextCommit = quota();
      await expect(fs.writeFile("/small.asm", text("A"))).rejects.toBeInstanceOf(VfsError);

      backend.failNextCommit = quota();
      const tooBigToJournal = text("x".repeat(VFS_JOURNAL_MAX_ENTRY_BYTES + 1));
      await expect(fs.writeFile("/big.asm", tooBigToJournal)).rejects.toBeInstanceOf(VfsError);

      expect(failures).toEqual([
        { type: "commit-failed", code: "QUOTA_EXCEEDED", path: "/small.asm", journaled: true },
        { type: "commit-failed", code: "QUOTA_EXCEEDED", path: "/big.asm", journaled: false },
      ]);
    });

    it("keeps a file's notes when a replayed write carried new metadata", async () => {
      const first = await session();
      await first.writeFile("/a.asm", text("A"), { meta: { rev: 1 } });
      await first.setUserMeta("/a.asm", {
        notes: [{ id: "n", text: "keep me", createdAt: 1, updatedAt: 1 }],
      });

      backend.failNextCommit = new Error("tab closed");
      first.writeFileSync("/a.asm", text("B"), { meta: { rev: 2 } });
      await first.flush();

      const next = await session();
      const meta = await next.readMeta(next.stat("/a.asm")!.id);

      expect(meta.meta).toEqual({ rev: 2 });
      expect(meta.notes.map((note) => note.text)).toEqual(["keep me"]);
    });
  });
});

describe("the filesystem's own housekeeping", () => {
  let fs: FileSystem;

  beforeEach(async () => {
    let clock = 1_000;
    fs = await createMemoryFileSystem({ now: () => (clock += 1) });
  });

  describe("ensureFolder", () => {
    it("creates a whole chain and is safe to repeat", async () => {
      await fs.ensureFolder("/Machine ROMs/trs80/model-1");
      const again = await fs.ensureFolder("/Machine ROMs/trs80/model-1");

      expect(again.path).toBe("/Machine ROMs/trs80/model-1");
      expect(fs.list("/Machine ROMs").total).toBe(1);
    });

    it("returns the root unchanged", async () => {
      expect((await fs.ensureFolder("/")).id).toBe(fs.stat("/")?.id);
    });

    it("refuses when a file is in the way", async () => {
      await fs.writeFile("/thing", { encoding: "text", data: "x" });
      await expect(fs.ensureFolder("/thing/below")).rejects.toThrow(/is a file/);
    });
  });

  describe("copying a folder", () => {
    /*
     * This said the opposite, on purpose: the folder alone, "a deep copy is a
     * distinct operation". Nothing called copy then. Files' Duplicate does, and
     * a duplicate of a folder that is an empty folder is not one.
     */
    it("copies what the folder holds", async () => {
      await fs.writeFile("/A/inside.chr", bytes(1), { createParents: true });

      const copy = await fs.copy("/A", "/B");

      expect(copy.kind).toBe("folder");
      expect(fs.list("/B").nodes.map((node) => node.name)).toEqual(["inside.chr"]);
      expect(fs.stat("/B/inside.chr")!.id).not.toBe(fs.stat("/A/inside.chr")!.id);
    });
  });

  describe("tags", () => {
    it("replaces the tag list wholesale", async () => {
      await fs.writeFile("/a.chr", bytes(1));

      await fs.setUserMeta("/a.chr", { tags: ["c64", "8x8"] });
      const updated = await fs.setUserMeta("/a.chr", { tags: ["apple"] });

      expect(updated.tags).toEqual(["apple"]);
    });

    it("leaves the pin alone when only tags change", async () => {
      await fs.writeFile("/a.chr", bytes(1));
      await fs.setUserMeta("/a.chr", { isPinned: true });

      expect((await fs.setUserMeta("/a.chr", { tags: ["x"] })).isPinned).toBe(true);
    });
  });

  describe("reporting what is in use", () => {
    it("lists the extensions and types actually present", async () => {
      await fs.writeFile("/a.chr", bytes(1), { typeId: "character-rom" });
      await fs.writeFile("/b.rsong.json", { encoding: "json", data: {} }, { typeId: "song" });

      expect(fs.extensionsInUse()).toEqual(["chr", "rsong.json"]);
      expect(fs.typeIdsInUse()).toEqual(["character-rom", "song"]);
    });

    it("drops an extension once its last file is gone", async () => {
      await fs.writeFile("/a.chr", bytes(1));
      await fs.remove("/a.chr");

      expect(fs.extensionsInUse()).toEqual([]);
    });
  });

  describe("paths", () => {
    it("reports the path of a node by id", async () => {
      const node = await fs.writeFile("/A/b.chr", bytes(1), { createParents: true });
      expect(fs.pathOf(node.id)).toBe("/A/b.chr");
    });

    it("returns null for an id it does not hold", () => {
      expect(fs.pathOf("nothing")).toBeNull();
      expect(fs.statById("nothing")).toBeNull();
    });
  });
});
