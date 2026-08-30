import { IDBFactory } from "fake-indexeddb";

describe("the shared filesystem instance", () => {
  beforeEach(() => {
    globalThis.indexedDB = new IDBFactory();
    localStorage.clear();
    jest.resetModules();
  });

  async function load() {
    return import("@/core/vfs/lib/instance");
  }

  it("opens, reconciles and seeds in one call", async () => {
    const { getFileSystem } = await load();

    const fs = await getFileSystem();

    expect(fs.stat("/Songs")?.kind).toBe("folder");
  });

  it("hands every caller the same instance", async () => {
    const { getFileSystem } = await load();

    const [first, second] = await Promise.all([getFileSystem(), getFileSystem()]);

    expect(first).toBe(second);
  });

  it("does not seed twice when two callers open at once", async () => {
    // Two tools mounting together must not each build an index and each seed.
    const { getFileSystem } = await load();

    const [first] = await Promise.all([getFileSystem(), getFileSystem(), getFileSystem()]);

    expect(first.list("/").total).toBe(first.list("/", { kinds: ["folder"] }).total);
    expect(new Set(first.list("/").nodes.map((node) => node.name)).size).toBe(
      first.list("/").total,
    );
  });

  it("reports nothing open before the first call", async () => {
    const { getOpenFileSystem } = await load();
    expect(getOpenFileSystem()).toBeNull();
  });

  it("exposes the instance synchronously once it is open", async () => {
    const { getFileSystem, getOpenFileSystem } = await load();

    const fs = await getFileSystem();

    expect(getOpenFileSystem()).toBe(fs);
  });

  it("can be replaced, which is what the corruption reset needs", async () => {
    const { getFileSystem, setFileSystem, createMemoryFileSystem } = await load();
    await getFileSystem();

    const replacement = await createMemoryFileSystem();
    setFileSystem(replacement);

    expect(await getFileSystem()).toBe(replacement);
  });

  it("opens afresh after being cleared", async () => {
    const { getFileSystem, setFileSystem, getOpenFileSystem } = await load();
    const first = await getFileSystem();

    setFileSystem(null);

    expect(getOpenFileSystem()).toBeNull();
    expect(await getFileSystem()).not.toBe(first);
  });

  it("does not cache a failed open, so a later attempt can still succeed", async () => {
    // A closed private-mode window or another tab holding an upgrade is
    // temporary; caching the rejection would make the failure permanent.
    const { getFileSystem } = await load();
    const database = await import("@/core/lib/storage/database");
    const open = jest
      .spyOn(database, "openSharedDatabase")
      .mockResolvedValueOnce({ db: null, success: false, reason: "failed", error: "blocked" });

    await expect(getFileSystem()).rejects.toThrow();
    open.mockRestore();

    await expect(getFileSystem()).resolves.toBeDefined();
  });
});

describe("createMemoryFileSystem", () => {
  it("gives an opened filesystem with no seeded folders", async () => {
    jest.resetModules();
    const { createMemoryFileSystem } = await import("@/core/vfs/lib/instance");

    const fs = await createMemoryFileSystem();

    expect(fs.stat("/")?.kind).toBe("folder");
    expect(fs.list("/").total).toBe(0);
  });
});
