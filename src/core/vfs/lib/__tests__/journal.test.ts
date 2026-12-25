import { createMemoryStorage } from "@/core/lib/storage/interfaces";
import { VFS_JOURNAL_MAX_ENTRY_BYTES, VFS_STORAGE_KEY_JOURNAL } from "../keys";
import {
  VfsJournal,
  deserializePayload,
  journalKeys,
  serializePayload,
  type VfsJournalEntry,
  isTooLargeToJournal,
} from "../journal";
import { fileRecord, resetTestIds } from "./helpers/records";

beforeEach(resetTestIds);

describe("payload serialisation", () => {
  it("round-trips bytes through base64, which is all localStorage can hold", () => {
    const bytes = new Uint8Array([0, 1, 127, 128, 255]);

    const restored = deserializePayload("id", serializePayload({ encoding: "bytes", data: bytes }));

    expect(restored.encoding).toBe("bytes");
    expect(Array.from(restored.data as Uint8Array)).toEqual([0, 1, 127, 128, 255]);
  });

  it("round-trips a byte view without widening it to its backing buffer", () => {
    const backing = new Uint8Array([9, 9, 1, 2, 3, 9]);
    const slice = backing.subarray(2, 5);

    const restored = deserializePayload("id", serializePayload({ encoding: "bytes", data: slice }));

    expect(Array.from(restored.data as Uint8Array)).toEqual([1, 2, 3]);
  });

  it("round-trips text unchanged", () => {
    const restored = deserializePayload(
      "id",
      serializePayload({ encoding: "text", data: "  ORG $8000\n" }),
    );
    expect(restored.data).toBe("  ORG $8000\n");
  });

  it("round-trips a structured document", () => {
    const song = { metadata: { name: "Intro" }, patterns: { a: { notes: [] } } };
    const restored = deserializePayload("id", serializePayload({ encoding: "json", data: song }));
    expect(restored.data).toEqual(song);
  });
});

describe("VfsJournal", () => {
  it("records a write and hands it back for replay", () => {
    const journal = new VfsJournal(createMemoryStorage());
    const record = fileRecord({ id: "a", name: "a.chr" });

    const entry = journal.put(record, serializePayload({ encoding: "bytes", data: new Uint8Array([1]) }));
    expect(entry).toMatchObject({ kind: "put", id: "a" });

    const pending = journal.pending();
    expect(pending).toHaveLength(1);
    expect(pending[0]).toMatchObject({ kind: "put", id: "a" });
  });

  it("survives the tab dying: a fresh journal reads what the last one wrote", () => {
    const storage = createMemoryStorage();
    const record = fileRecord({ id: "a", name: "a.asm", ext: "asm" });

    new VfsJournal(storage).put(record, serializePayload({ encoding: "text", data: "ORG $0" }));

    const replayed = new VfsJournal(storage).load();
    expect(replayed).toHaveLength(1);
    const entry = replayed[0] as Extract<VfsJournalEntry, { kind: "put" }>;
    expect(entry.record.id).toBe("a");
    expect(entry.payload).toEqual({ encoding: "text", text: "ORG $0" });
  });

  it("coalesces repeated saves of one file into a single entry", () => {
    const journal = new VfsJournal(createMemoryStorage());
    const record = fileRecord({ id: "a", name: "a.asm" });

    for (let i = 0; i < 20; i += 1) {
      journal.put({ ...record, updatedAt: i }, serializePayload({ encoding: "text", data: `v${i}` }));
    }

    expect(journal.size).toBe(1);
    const entry = journal.pending()[0] as Extract<VfsJournalEntry, { kind: "put" }>;
    expect(entry.payload).toEqual({ encoding: "text", text: "v19" });
  });

  it("keeps entries for different files apart", () => {
    const journal = new VfsJournal(createMemoryStorage());
    journal.put(fileRecord({ id: "a" }));
    journal.put(fileRecord({ id: "b" }));

    expect(journal.size).toBe(2);
  });

  it("orders replay by the sequence in which writes happened", () => {
    const journal = new VfsJournal(createMemoryStorage());
    journal.put(fileRecord({ id: "a" }));
    journal.put(fileRecord({ id: "b" }));
    journal.put(fileRecord({ id: "a", name: "again.chr" }));

    const seqs = journal.pending().map((entry) => entry.seq);
    expect(seqs).toEqual([...seqs].sort((x, y) => x - y));
    // The re-saved file moves to the end, since that is when its state was set.
    expect(journal.pending().map((entry) => entry.id)).toEqual(["b", "a"]);
  });

  it("continues the sequence across a restart, so replay order survives", () => {
    const storage = createMemoryStorage();
    const first = new VfsJournal(storage);
    first.put(fileRecord({ id: "a" }));
    const firstSeq = first.pending()[0].seq;

    const second = new VfsJournal(storage);
    second.load();
    second.put(fileRecord({ id: "b" }));

    expect(second.pending().at(-1)?.seq).toBeGreaterThan(firstSeq);
  });

  describe("deletes", () => {
    it("records every id removed, so a subtree replays whole", () => {
      const journal = new VfsJournal(createMemoryStorage());
      journal.delete(["folder", "child-1", "child-2"]);

      const entry = journal.pending()[0] as Extract<VfsJournalEntry, { kind: "delete" }>;
      expect(entry.ids).toEqual(["folder", "child-1", "child-2"]);
    });

    it("drops a pending write for a file being deleted", () => {
      const journal = new VfsJournal(createMemoryStorage());
      journal.put(fileRecord({ id: "a" }));
      journal.delete(["a"]);

      const puts = journal.pending().filter((entry) => entry.kind === "put");
      expect(puts).toHaveLength(0);
    });

    it("ignores an empty delete", () => {
      const journal = new VfsJournal(createMemoryStorage());
      journal.delete([]);
      expect(journal.size).toBe(0);
    });
  });

  describe("settling", () => {
    it("drops entries whose commit has landed", () => {
      const journal = new VfsJournal(createMemoryStorage());
      journal.put(fileRecord({ id: "a" }));
      journal.put(fileRecord({ id: "b" }));
      const pending = journal.pending();

      journal.settle([pending[0]]);

      expect(journal.pending().map((entry) => entry.id)).toEqual(["b"]);
    });

    it("leaves a newer write in place when an older commit settles", () => {
      // The commit that lands is for the version we already superseded; the
      // pending newer state must not be dropped with it.
      const journal = new VfsJournal(createMemoryStorage());
      const record = fileRecord({ id: "a" });
      journal.put(record);
      const stale = journal.pending()[0];
      journal.put({ ...record, updatedAt: 999 });

      journal.settle([stale]);

      expect(journal.size).toBe(1);
    });
  });

  describe("size limits", () => {
    it("refuses to journal a payload past the per-entry ceiling, and says so", () => {
      const journal = new VfsJournal(createMemoryStorage());
      const huge = new Uint8Array(VFS_JOURNAL_MAX_ENTRY_BYTES);

      const journaled = journal.put(
        fileRecord({ id: "big" }),
        serializePayload({ encoding: "bytes", data: huge }),
      );

      expect(journaled).toBeNull();
      expect(journal.size).toBe(0);
    });

    it("clears a stale entry when the oversized write replaces it", () => {
      // Otherwise a replay would resurrect the older, smaller version over the
      // large one we are about to commit.
      const journal = new VfsJournal(createMemoryStorage());
      const record = fileRecord({ id: "a" });
      journal.put(record, serializePayload({ encoding: "text", data: "small" }));
      expect(journal.size).toBe(1);

      journal.put(record, serializePayload({ encoding: "bytes", data: new Uint8Array(VFS_JOURNAL_MAX_ENTRY_BYTES) }));

      expect(journal.size).toBe(0);
    });

    it("evicts oldest first to stay inside the total budget", () => {
      const journal = new VfsJournal(createMemoryStorage());
      const chunk = "x".repeat(600_000);

      for (let i = 0; i < 10; i += 1) {
        journal.put(fileRecord({ id: `f${i}` }), serializePayload({ encoding: "text", data: chunk }));
      }

      // Something had to go, and the newest write must not be what went.
      expect(journal.size).toBeLessThan(10);
      expect(journal.pending().at(-1)?.id).toBe("f9");
    });

    // A write that leaves the journal is no longer crash-safe, and nothing said that it had.
    it("says how many pending writes it evicted, and how many are left", () => {
      const warned = jest.spyOn(console, "warn").mockImplementation(() => {});
      const journal = new VfsJournal(createMemoryStorage());
      const chunk = "x".repeat(600_000);

      for (let i = 0; i < 10; i += 1) {
        journal.put(fileRecord({ id: `f${i}` }), serializePayload({ encoding: "text", data: chunk }));
      }

      const evicted = 10 - journal.size;
      const lines = warned.mock.calls.map(([line]) => String(line));
      expect(lines.every((line) => /^\[vfs\] the write journal is over its budget: evicted \d+ pending writes?, \d+ left; those are not crash-safe until they land$/.test(line))).toBe(true);
      // Every eviction is accounted for, across however many writes it took.
      expect(lines.reduce((sum, line) => sum + Number(/evicted (\d+)/.exec(line)![1]), 0)).toBe(evicted);
      expect(lines.at(-1)).toContain(`${journal.size} left`);
      warned.mockRestore();
    });
  });

  describe("recovering from a damaged journal", () => {
    it("discards unparseable contents rather than refusing to open", () => {
      const storage = createMemoryStorage();
      storage.setItem(VFS_STORAGE_KEY_JOURNAL, "{not json");
      const warn = jest.spyOn(console, "warn").mockImplementation(() => {});

      expect(new VfsJournal(storage).load()).toEqual([]);
      expect(storage.getItem(VFS_STORAGE_KEY_JOURNAL)).toBeNull();

      warn.mockRestore();
    });

    it("discards contents that parse but are not a journal, and says so", () => {
      const warned = jest.spyOn(console, "warn").mockImplementation(() => {});
      const storage = createMemoryStorage();
      storage.setItem(VFS_STORAGE_KEY_JOURNAL, JSON.stringify({ nope: true }));

      expect(new VfsJournal(storage).load()).toEqual([]);
      expect(warned).toHaveBeenCalledWith(`[vfs] discarding the write journal "${VFS_STORAGE_KEY_JOURNAL}": it is not a list of writes`);
      warned.mockRestore();
    });

    it("keeps the entries it can read and drops the ones it cannot", () => {
      const storage = createMemoryStorage();
      const good: VfsJournalEntry = {
        kind: "put",
        seq: 1,
        id: "a",
        record: fileRecord({ id: "a" }),
      };
      storage.setItem(VFS_STORAGE_KEY_JOURNAL, JSON.stringify([good, { garbage: true }, null]));

      const warned = jest.spyOn(console, "warn").mockImplementation(() => {});
      const replayed = new VfsJournal(storage).load();

      expect(replayed).toHaveLength(1);
      expect(replayed[0].id).toBe("a");
      // The dropped ones are writes that will not be replayed: counted, where they went without a word.
      expect(warned).toHaveBeenCalledWith(`[vfs] dropped 2 of 3 entries of the write journal "${VFS_STORAGE_KEY_JOURNAL}" that are not writes`);
      warned.mockRestore();
    });

    it("starts empty when there is nothing to recover", () => {
      expect(new VfsJournal(createMemoryStorage()).load()).toEqual([]);
    });
  });

  describe("when storage refuses the write", () => {
    it("still reports the write as journaled in memory rather than failing the save", () => {
      // A full or blocked localStorage must not fail a write IndexedDB is
      // perfectly able to accept - the journal is a net, not the store.
      const storage = createMemoryStorage();
      jest.spyOn(storage, "setItem").mockImplementation(() => {
        throw new Error("QuotaExceededError");
      });
      const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
      const journal = new VfsJournal(storage);

      expect(() => journal.put(fileRecord({ id: "a" }))).not.toThrow();
      expect(journal.size).toBe(1);

      warn.mockRestore();
    });
  });

  describe("telling from its size that a payload is too large", () => {
    const limit = 1024 * 1024;

    it("counts bytes as the base64 they become: four characters for every three bytes", () => {
      // 786,432 bytes are exactly the limit in base64; one more is over it.
      expect(isTooLargeToJournal({ encoding: "bytes", data: new Uint8Array((limit / 4) * 3) })).toBe(false);
      expect(isTooLargeToJournal({ encoding: "bytes", data: new Uint8Array((limit / 4) * 3 + 1) })).toBe(true);
    });

    it("counts text as at least its own length", () => {
      expect(isTooLargeToJournal({ encoding: "text", data: "x".repeat(limit) })).toBe(false);
      expect(isTooLargeToJournal({ encoding: "text", data: "x".repeat(limit + 1) })).toBe(true);
    });

    it("never refuses JSON unseen, which has no size short of encoding it", () => {
      expect(isTooLargeToJournal({ encoding: "json", data: { rows: new Array(200_000).fill("row") } })).toBe(false);
    });
  });

  describe("reset", () => {
    it("forgets everything, in memory and on disk", () => {
      const storage = createMemoryStorage();
      const journal = new VfsJournal(storage);
      journal.put(fileRecord({ id: "a" }));
      expect(journalKeys(storage)).toHaveLength(1);

      journal.reset();

      expect(journal.size).toBe(0);
      expect(journalKeys(storage)).toEqual([]);
    });

    it("forgets what the other tabs journaled too, which a reopened store would replay", () => {
      const storage = createMemoryStorage();
      const mine = new VfsJournal(storage);
      const theirs = new VfsJournal(storage);
      // Both tabs are open before either writes; a journal takes over what it finds when it loads.
      mine.load();
      theirs.load();
      mine.put(fileRecord({ id: "a" }));
      theirs.put(fileRecord({ id: "b" }));
      expect(journalKeys(storage)).toHaveLength(2);

      mine.reset();

      expect(journalKeys(storage)).toEqual([]);
    });
  });

  describe("two tabs on one browser", () => {
    it("keeps each tab's unlanded writes when the other tab writes", () => {
      // They used to share one key, and each wrote out only what it held: the
      // second tab's first save erased the first tab's crash record.
      const storage = createMemoryStorage();
      const tabA = new VfsJournal(storage, "tab-a");
      const tabB = new VfsJournal(storage, "tab-b");

      tabA.put(fileRecord({ id: "from-a" }));
      tabB.put(fileRecord({ id: "from-b" }));
      tabA.put(fileRecord({ id: "from-a-again" }));

      // Both tabs are killed. The next start has to find all three.
      const recovered = new VfsJournal(storage, "tab-c").load();
      expect(recovered.map((entry) => entry.id).sort()).toEqual(["from-a", "from-a-again", "from-b"]);
    });

    it("takes over what it recovered, so it is still recorded if this start is cut short too", () => {
      const storage = createMemoryStorage();
      new VfsJournal(storage, "tab-a").put(fileRecord({ id: "a" }));

      new VfsJournal(storage, "tab-b").load();

      // One journal now, the recovering tab's, not a copy in each.
      expect(journalKeys(storage)).toHaveLength(1);
      expect(new VfsJournal(storage, "tab-c").load().map((entry) => entry.id)).toEqual(["a"]);
    });

    it("recovers the journal an earlier release kept under one shared key", () => {
      const storage = createMemoryStorage();
      const entry: VfsJournalEntry = { kind: "put", seq: 7, id: "a", record: fileRecord({ id: "a" }) };
      storage.setItem(VFS_STORAGE_KEY_JOURNAL, JSON.stringify([entry]));

      const journal = new VfsJournal(storage, "tab-a");

      expect(journal.load().map((found) => found.id)).toEqual(["a"]);
      expect(storage.getItem(VFS_STORAGE_KEY_JOURNAL)).toBeNull();
    });

    it("keeps the newer of two tabs' writes to one file", () => {
      // Written straight to storage: a journal's first write is itself a
      // start, and would take the other tab's entry over before adding its own.
      const storage = createMemoryStorage();
      const put = (name: string, updatedAt: number): VfsJournalEntry[] => [
        { kind: "put", seq: 1, id: "shared", record: fileRecord({ id: "shared", updatedAt, name }) },
      ];
      storage.setItem(`${VFS_STORAGE_KEY_JOURNAL}:tab-a`, JSON.stringify(put("newer.bin", 200)));
      storage.setItem(`${VFS_STORAGE_KEY_JOURNAL}:tab-b`, JSON.stringify(put("older.bin", 100)));

      const [entry, ...rest] = new VfsJournal(storage, "tab-c").load();

      expect(rest).toEqual([]);
      expect(entry.kind === "put" && entry.record.name).toBe("newer.bin");
    });

    it("settles what it recovered like its own writes, and leaves no empty journal behind", () => {
      const storage = createMemoryStorage();
      new VfsJournal(storage, "tab-a").put(fileRecord({ id: "a" }));
      const journal = new VfsJournal(storage, "tab-b");

      journal.settle(journal.load());

      expect(journal.size).toBe(0);
      expect(journalKeys(storage)).toEqual([]);
    });
  });
});
