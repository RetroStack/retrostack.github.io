/**
 * Two tabs on one database.
 *
 * Each tab builds its index once, when it opens. Before changes were announced
 * between tabs, a tab went on saving from the copy it had loaded: a rename made
 * in another tab was undone by the next save here, and a file deleted there
 * came back. These tests give two filesystems one backend and a channel that
 * delivers at once, which is two tabs without the browser.
 */

import { createMemoryStorage } from "@/core/lib/storage/interfaces";
import type { VfsChannel, VfsChannelMessage } from "../channel";
import { FileSystem } from "../FileSystem";
import { MemoryBackend } from "../MemoryBackend";
import { VfsJournal } from "../journal";
import type { VfsChangeEvent, VfsPayload } from "../types";

const text = (value: string): VfsPayload => ({ encoding: "text", data: value });

/** What BroadcastChannel does: every tab but the sender hears a copy. */
function createHub(): () => VfsChannel {
  const handlers = new Set<(message: VfsChannelMessage) => void>();
  return () => {
    let own: ((message: VfsChannelMessage) => void) | null = null;
    return {
      post: (message) => {
        for (const handler of handlers) if (handler !== own) handler(structuredClone(message));
      },
      listen: (handler) => {
        own = handler;
        handlers.add(handler);
        return () => handlers.delete(handler);
      },
    };
  };
}

describe("two tabs on one database", () => {
  let backend: MemoryBackend;
  let channelFor: () => VfsChannel;
  let clock: number;

  beforeEach(() => {
    backend = new MemoryBackend();
    channelFor = createHub();
    clock = 1_000;
  });

  async function tab(): Promise<FileSystem> {
    const fs = new FileSystem(backend, {
      journal: new VfsJournal(createMemoryStorage()),
      channel: channelFor(),
      now: () => (clock += 1),
    });
    await fs.initialize();
    return fs;
  }

  /** Both tabs open on a library that already holds one file. */
  async function twoTabs() {
    const setup = await tab();
    const file = await setup.writeFile("/mine.asm", text("v1"), { typeId: "assembly" });
    const tabA = await tab();
    const tabB = await tab();
    const heardByB: VfsChangeEvent[] = [];
    tabB.subscribe((event) => heardByB.push(event));
    return { tabA, tabB, heardByB, id: file.id };
  }

  const stored = async (id: string) => (await backend.load()).find((record) => record.id === id);

  // clear() opens the filesystem again, and opening is what starts listening
  // to the other tabs. The first listener was never stopped, so after a clear
  // every message from another tab was taken in twice.
  it("hears another tab once after a clear, not once more for every clear", async () => {
    const tabA = await tab();
    const tabB = await tab();
    await tabB.clear();
    await tabB.clear();
    const heardByB: VfsChangeEvent[] = [];
    tabB.subscribe((event) => heardByB.push(event));

    await tabA.writeFile("/new.asm", text("x"), { typeId: "assembly" });

    // One message, one event: taken in again, the file would be announced as updated as well.
    expect(heardByB.filter((event) => "path" in event && event.path === "/new.asm").map((event) => event.type)).toEqual(["created"]);
    expect(tabB.stat("/new.asm")).not.toBeNull();
  });

  /*
   * A tab deleting a folder announces the folder and the files it knew in it.
   * A file this tab wrote into that folder and has not landed yet is not among
   * them: it stayed here with no folder, so with no path - listed nowhere,
   * impossible to delete, and still counted by search and the space meter.
   */
  describe("a folder deleted in another tab over a write that has not landed here", () => {
    async function unlandedWriteThenDelete() {
      const setup = await tab();
      await setup.createFolder("/Work");
      const tabA = await tab();
      const tabB = await tab();
      const heardByA: VfsChangeEvent[] = [];
      tabA.subscribe((event) => heardByA.push(event));

      backend.failNextCommit = Object.assign(new Error("full"), { name: "QuotaExceededError" });
      const error = jest.spyOn(console, "error").mockImplementation(() => {});
      await expect(tabA.writeFile("/Work/draft.asm", text("unsaved"), { typeId: "assembly" })).rejects.toBeDefined();
      error.mockRestore();
      const id = tabA.stat("/Work/draft.asm")!.id;

      await tabB.remove("/Work", { recursive: true });
      await tabA.flush();
      return { tabA, heardByA, id };
    }

    it("keeps the file within reach, at the root under a recovered name", async () => {
      const { tabA, id } = await unlandedWriteThenDelete();

      expect(tabA.stat("/Work")).toBeNull();
      const kept = tabA.statById(id);
      expect(kept?.path).toBe("/draft (recovered).asm");
      expect((await tabA.readFileById(id)).payload.data).toBe("unsaved");
    });

    it("stores it there, so the next start finds it too", async () => {
      const { id } = await unlandedWriteThenDelete();

      expect(await stored(id)).toMatchObject({ name: "draft (recovered).asm" });
      const later = await tab();
      expect((await later.readFile("/draft (recovered).asm")).payload.data).toBe("unsaved");
    });

    it("says where it went", async () => {
      const { heardByA, id } = await unlandedWriteThenDelete();

      expect(heardByA).toContainEqual({ type: "moved", id, path: "/draft (recovered).asm", fromPath: "/Work/draft.asm", kind: "file" });
    });

    it("leaves it a file like any other: searched once, and deletable", async () => {
      const { tabA } = await unlandedWriteThenDelete();

      const found = tabA.search({ typeIds: ["assembly"] });
      expect(found.total).toBe(found.nodes.length);
      expect(found.nodes.map((node) => node.path)).toEqual(["/draft (recovered).asm"]);

      await tabA.remove("/draft (recovered).asm");
      expect(tabA.search({ typeIds: ["assembly"] }).total).toBe(0);
    });
  });

  /*
   * A file this tab created and could not store is still this tab's file,
   * under its name. Another tab, which never heard of it, can store a file of
   * its own under the same name. Both were then listed here under that one
   * name, and the name led to the other tab's file alone: Rename or Delete on
   * this tab's row changed the other tab's file.
   */
  describe("another tab stores a file under a name an unlanded file holds here", () => {
    async function sameNameInBothTabs() {
      const tabA = await tab();
      const tabB = await tab();
      const heardByA: VfsChangeEvent[] = [];
      tabA.subscribe((event) => heardByA.push(event));

      backend.failNextCommit = Object.assign(new Error("full"), { name: "QuotaExceededError" });
      const error = jest.spyOn(console, "error").mockImplementation(() => {});
      await expect(tabA.writeFile("/x.asm", text("from A"), { typeId: "assembly" })).rejects.toBeDefined();
      error.mockRestore();
      const mine = tabA.stat("/x.asm")!.id;

      const theirs = (await tabB.writeFile("/x.asm", text("from B"), { typeId: "assembly" })).id;
      await tabA.flush();
      return { tabA, tabB, heardByA, mine, theirs };
    }

    it("keeps both files within reach, each under a name of its own", async () => {
      const { tabA, mine, theirs } = await sameNameInBothTabs();

      expect(tabA.stat("/x.asm")?.id).toBe(theirs);
      expect(tabA.statById(mine)?.path).toBe("/x (recovered).asm");
      expect((await tabA.readFile("/x.asm")).payload.data).toBe("from B");
      expect((await tabA.readFile("/x (recovered).asm")).payload.data).toBe("from A");
      expect(tabA.list("/").nodes.map((node) => node.name).sort()).toEqual(["x (recovered).asm", "x.asm"]);
    });

    it("stores this tab's file under its new name, and tells the other tab", async () => {
      const { tabB, mine } = await sameNameInBothTabs();

      expect(await stored(mine)).toMatchObject({ name: "x (recovered).asm" });
      expect(tabB.statById(mine)?.path).toBe("/x (recovered).asm");
    });

    it("says that this tab's file moved", async () => {
      const { heardByA, mine } = await sameNameInBothTabs();

      expect(heardByA).toContainEqual({ type: "moved", id: mine, path: "/x (recovered).asm", fromPath: "/x.asm", kind: "file" });
    });

    it("does not store again a file this tab only remembers, whose name the store has given away", async () => {
      // This tab holds a file that is stored, and did not hear it go: the name
      // is free in the store, and another tab takes it.
      const tabA = await tab();
      const remembered = await tabA.writeFile("/y.asm", text("old"), { typeId: "assembly" });
      await backend.commit({ puts: [], deletes: [remembered.id] });
      const tabB = await tab();

      await tabB.writeFile("/y.asm", text("new"), { typeId: "assembly" });
      await tabA.flush();

      expect(await stored(remembered.id)).toBeUndefined();
      expect((await tabA.readFile("/y.asm")).payload.data).toBe("new");
    });

    it("acts on the file that was meant: deleting this tab's leaves the other tab's alone", async () => {
      const { tabA, tabB, mine, theirs } = await sameNameInBothTabs();

      await tabA.remove(tabA.statById(mine)!.path);

      expect(tabA.statById(theirs)).not.toBeNull();
      expect((await tabB.readFile("/x.asm")).payload.data).toBe("from B");
      expect(await stored(theirs)).toBeDefined();
    });
  });

  it("keeps a rename made in one tab when the other tab saves the same file", async () => {
    const { tabA, tabB, id } = await twoTabs();

    await tabA.rename("/mine.asm", "renamed.asm");
    // A document saves to wherever its file is now, by id.
    await tabB.writeFile(tabB.pathOf(id)!, text("v2"));

    expect((await stored(id))?.name).toBe("renamed.asm");
    expect((await backend.load()).filter((record) => record.kind === "file")).toHaveLength(1);
    expect((await tabA.readFileById(id)).payload.data).toBe("v2");
  });

  it("shows the other tab the rename, as a move from the old path", async () => {
    const { tabA, tabB, heardByB, id } = await twoTabs();

    await tabA.rename("/mine.asm", "renamed.asm");

    expect(tabB.stat("/mine.asm")).toBeNull();
    expect(tabB.stat("/renamed.asm")?.id).toBe(id);
    expect(heardByB).toEqual([
      { type: "moved", id, path: "/renamed.asm", fromPath: "/mine.asm", kind: "file" },
    ]);
  });

  it("does not bring back a file the other tab deleted", async () => {
    const { tabA, tabB, heardByB, id } = await twoTabs();

    await tabA.remove("/mine.asm");

    expect(tabB.statById(id)).toBeNull();
    expect(heardByB).toEqual([{ type: "removed", id, path: "/mine.asm", kind: "file" }]);
    // The open document has nowhere to save to, and has to be saved as a new file.
    expect(tabB.pathOf(id)).toBeNull();
    expect(await stored(id)).toBeUndefined();
  });

  it("lists a file the other tab created, and announces it", async () => {
    const { tabA, tabB, heardByB } = await twoTabs();

    const created = await tabA.writeFile("/new.asm", text("fresh"), { typeId: "assembly" });

    expect(tabB.stat("/new.asm")?.id).toBe(created.id);
    expect((await tabB.readFile("/new.asm")).payload.data).toBe("fresh");
    expect(heardByB).toEqual([{ type: "created", id: created.id, path: "/new.asm", kind: "file" }]);
  });

  it("announces a changed file as updated, with the size the other tab stored", async () => {
    const { tabA, tabB, heardByB, id } = await twoTabs();

    await tabA.writeFile("/mine.asm", text("a longer version"));

    expect(tabB.statById(id)?.size).toBe("a longer version".length);
    expect(heardByB).toEqual([{ type: "updated", id, path: "/mine.asm", kind: "file" }]);
  });

  it("drops a deleted folder with everything in it, announced once", async () => {
    const { tabA, tabB, heardByB } = await twoTabs();
    const folder = await tabA.ensureFolder("/Work");
    await tabA.writeFile("/Work/one.asm", text("1"));
    await tabA.writeFile("/Work/two.asm", text("2"));
    expect(tabB.search({ under: "/Work" }).total).toBe(2);
    heardByB.length = 0;

    await tabA.remove("/Work", { recursive: true });

    expect(tabB.exists("/Work")).toBe(false);
    expect(tabB.search({ name: "one.asm" }).total).toBe(0);
    expect(tabB.search({ name: "two.asm" }).total).toBe(0);
    expect(heardByB).toEqual([{ type: "removed", id: folder.id, path: "/Work", kind: "folder" }]);
  });

  it("keeps this tab's newer change over an older one arriving from the other tab", async () => {
    const { tabA, tabB, id } = await twoTabs();

    // B's write is newer by the clock, and A's announcement of an older state
    // of the same file arrives after it.
    const older = (await stored(id))!;
    await tabB.writeFile("/mine.asm", text("newer, from B"));
    const announceFromA = channelFor();
    announceFromA.listen(() => {});
    announceFromA.post({ puts: [{ ...older, name: "stale.asm", nameKey: "stale.asm" }], deletes: [] });

    expect(tabB.stat("/mine.asm")?.id).toBe(id);
    expect(tabB.stat("/stale.asm")).toBeNull();
    expect(tabA.stat("/mine.asm")?.id).toBe(id);
  });

  it("announces nothing for a save that did not reach the database", async () => {
    const { tabA, tabB, heardByB } = await twoTabs();
    const error = jest.spyOn(console, "error").mockImplementation(() => {});
    backend.failNextCommit = new Error("disk full");

    await expect(tabA.writeFile("/never.asm", text("lost"))).rejects.toThrow();
    error.mockRestore();

    expect(tabB.stat("/never.asm")).toBeNull();
    expect(heardByB).toEqual([]);
  });

  it("ignores a message that is not one of its own", async () => {
    const { tabB, heardByB } = await twoTabs();
    const stranger = channelFor();
    stranger.listen(() => {});

    // Another release in another tab may speak a different dialect.
    stranger.post({ hello: "world" } as unknown as VfsChannelMessage);
    stranger.post({ puts: "nope", deletes: null } as unknown as VfsChannelMessage);

    expect(heardByB).toEqual([]);
    expect(tabB.stat("/mine.asm")).not.toBeNull();
  });
});
