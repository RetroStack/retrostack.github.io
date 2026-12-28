/**
 * Asking the browser to keep the site's storage.
 *
 * It was asked on every load of every page, before anything was saved.
 * Firefox answers with a permission prompt, and the answer went nowhere but
 * the console. It is asked once there is something of the user's to keep:
 * after the first save, or from the storage meter's button.
 */
import { createMemoryStorage } from "@/core/lib/storage/interfaces";
import { FileSystem } from "../FileSystem";
import { MemoryBackend } from "../MemoryBackend";
import { VfsJournal } from "../journal";
import { requestPersistence } from "../persistence";
import type { VfsPayload } from "../types";

const text = (value: string): VfsPayload => ({ encoding: "text", data: value });

describe("requestPersistence", () => {
  const console_ = { warn: jest.spyOn(console, "warn"), debug: jest.spyOn(console, "debug"), log: jest.spyOn(console, "log"), error: jest.spyOn(console, "error") };
  beforeEach(() => {
    for (const spy of Object.values(console_)) spy.mockImplementation(() => {}).mockClear();
  });
  afterEach(() => window.history.replaceState(null, "", "/"));
  afterAll(() => {
    for (const spy of Object.values(console_)) spy.mockRestore();
  });

  it("says a browser that cannot be asked is one, and asks nothing", async () => {
    expect(await requestPersistence(undefined)).toBe("unsupported");
    expect(await requestPersistence({})).toBe("unsupported");
  });

  it("does not ask again where the storage is kept already", async () => {
    const persist = jest.fn();

    expect(await requestPersistence({ persisted: async () => true, persist })).toBe("granted");
    expect(persist).not.toHaveBeenCalled();
  });

  it.each([
    [true, "granted"],
    [false, "refused"],
  ] as const)("asks, and says what the browser answered: %s is %s", async (answer, said) => {
    const persist = jest.fn().mockResolvedValue(answer);

    expect(await requestPersistence({ persisted: async () => false, persist })).toBe(said);
    expect(persist).toHaveBeenCalledTimes(1);
    // Either answer is the browser's ordinary decision, and no news for the console.
    for (const spy of Object.values(console_)) expect(spy).not.toHaveBeenCalled();
  });

  it("says a refusal to whoever asks with ?debug=storage", async () => {
    window.history.replaceState(null, "", "/?debug=storage");

    await requestPersistence({ persisted: async () => false, persist: async () => false });

    expect(console_.debug).toHaveBeenCalledWith("[storage] persistent storage was not granted: the browser may evict this site's data under storage pressure");
  });

  it("warns, and no more, when the browser will not be asked", async () => {
    const refusal = new Error("The operation is insecure.");

    expect(await requestPersistence({ persisted: jest.fn().mockRejectedValue(refusal), persist: jest.fn() })).toBe("unsupported");

    expect(console_.warn).toHaveBeenCalledWith("[storage] persistent storage could not be asked for:", refusal);
    expect(console_.error).not.toHaveBeenCalled();
  });
});

describe("a filesystem asks for its storage to be kept", () => {
  function open(options: { persistent?: boolean } = {}) {
    const backend = new MemoryBackend();
    const ask = jest.fn().mockResolvedValue("granted");
    const fs = new FileSystem(backend, { journal: new VfsJournal(createMemoryStorage()), requestPersistence: ask, ...options });
    return { backend, ask, fs };
  }

  it("not when it opens, and not for the files the site itself puts there", async () => {
    const { fs, ask } = open();
    await fs.initialize();
    await fs.seedBuiltins([{ path: "/Songs/demo.rsong.json", payload: text("{}"), options: { typeId: "song", builtinKey: "demo", builtinVersion: 1 } }]);
    await fs.createFolder("/Mine");

    expect(ask).not.toHaveBeenCalled();
  });

  it("once the first save has landed, and once only", async () => {
    const { fs, ask } = open();
    await fs.initialize();

    await fs.writeFile("/a.txt", text("one"));
    expect(ask).toHaveBeenCalledTimes(1);

    await fs.writeFile("/a.txt", text("two"));
    await fs.writeFile("/b.txt", text("three"));
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it("not for a save that did not land, and then for the one that does", async () => {
    const { fs, ask, backend } = open();
    await fs.initialize();
    backend.failNextCommit = Object.assign(new Error("full"), { name: "QuotaExceededError" });

    await expect(fs.writeFile("/a.txt", text("one"))).rejects.toThrow();
    expect(ask).not.toHaveBeenCalled();

    await fs.writeFile("/a.txt", text("one"));
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it("never where its files are gone with the tab: there is nothing to keep", async () => {
    const { fs, ask } = open({ persistent: false });
    await fs.initialize();

    await fs.writeFile("/a.txt", text("one"));

    expect(ask).not.toHaveBeenCalled();
  });

  it("is not held up by the answer, and not failed by an asking that fails", async () => {
    const backend = new MemoryBackend();
    const fs = new FileSystem(backend, { journal: new VfsJournal(createMemoryStorage()), requestPersistence: () => Promise.reject(new Error("no")) });
    await fs.initialize();

    await expect(fs.writeFile("/a.txt", text("one"))).resolves.toMatchObject({ name: "a.txt" });
  });
});
