/**
 * ROM cache vs user override.
 *
 * These shared one IndexedDB key, so a ROM fetched from /roms/ and written back "for next
 * time" was indistinguishable from one the user uploaded. Consequences: every cached
 * default was labelled "Custom" in the UI, and a deploy could never replace a ROM already
 * cached on a client, because the cached copy always won.
 */
import "@/tools/ide/testing/dom-setup";
import { stubGlobal, unstubAllGlobals } from "@/tools/ide/testing/stub-global";
import {
  loadMachineRoms,
  hasUserRom,
  saveUserRom,
  clearUserRom,
  romCacheKey,
} from "@/tools/ide/lib/rom-loader";
import * as persistence from "@/tools/ide/lib/persistence";
import { loadRom, saveRom, closeRomDb } from "@/tools/ide/lib/persistence";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";

const CONFIG = {
  id: "testmachine",
  // None that is the ROM's own: its size is not known.
  components: [],
  roms: [{ componentId: "rom", file: "test.bin", description: "Test ROM" }],
} as unknown as MachineConfig;

const SHIPPED = new Uint8Array([1, 2, 3, 4]);
const UPLOADED = new Uint8Array([9, 9, 9, 9]);

function mockFetch(body: Uint8Array, init: { ok?: boolean; contentType?: string } = {}) {
  return jest.fn(async () =>
    ({
      ok: init.ok ?? true,
      headers: { get: () => init.contentType ?? "application/octet-stream" },
      arrayBuffer: async () => body.buffer.slice(0),
    }) as unknown as Response,
  );
}

beforeEach(async () => {
  // fake-indexeddb persists across tests in a file; clear the store between them.
  closeRomDb();
  indexedDB.deleteDatabase("retro-asm-ide");
  await new Promise((r) => setTimeout(r, 0));
});

afterEach(() => {
  unstubAllGlobals();
});

describe("cache vs override", () => {
  it("caches a fetched ROM without marking it as a user upload", async () => {
    stubGlobal("fetch", mockFetch(SHIPPED));
    const sent: Uint8Array[] = [];
    const report = await loadMachineRoms(CONFIG, (_id, data) => sent.push(data));

    expect(report.loaded).toEqual(["rom"]);
    expect(sent[0]).toEqual(SHIPPED);
    // Cached, so the next load skips the network...
    expect(await loadRom(romCacheKey("testmachine", "rom"))).toEqual(SHIPPED);
    // ...but the slot is NOT reported as user-customised.
    expect(await hasUserRom("testmachine", "rom")).toBe(false);
  });

  it("prefers a user override over both the cache and the network", async () => {
    const fetchSpy = mockFetch(SHIPPED);
    stubGlobal("fetch", fetchSpy);
    await saveUserRom("testmachine", "rom", UPLOADED);

    const sent: Uint8Array[] = [];
    await loadMachineRoms(CONFIG, (_id, data) => sent.push(data));

    expect(sent[0]).toEqual(UPLOADED);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("lets a new deploy replace a ROM that was only cached", async () => {
    await saveRom(romCacheKey("testmachine", "rom"), SHIPPED);
    // A cached copy is disposable — dropping it must fall through to the network.
    await clearUserRom(CONFIG, "rom");
    expect(await hasUserRom("testmachine", "rom")).toBe(false);
  });
});

describe("bad responses", () => {
  it("rejects an HTML error page served with 200", async () => {
    // A SPA 404 handler returns index.html with status 200; caching that as ROM bytes
    // gives the emulator a machine that boots into garbage.
    stubGlobal("fetch", mockFetch(new Uint8Array([60, 33]), { contentType: "text/html" }));
    const report = await loadMachineRoms(CONFIG, () => {});
    expect(report.loaded).toEqual([]);
    expect(report.missing).toEqual(["rom"]);
    expect(report.errors[0]).toMatch(/HTML page/);
  });

  it("rejects an empty body served with 200", async () => {
    stubGlobal("fetch", mockFetch(new Uint8Array(0)));
    const report = await loadMachineRoms(CONFIG, () => {});
    expect(report.loaded).toEqual([]);
    expect(report.errors[0]).toMatch(/empty file/);
  });

  it("reports a genuinely absent ROM as missing, without an error", async () => {
    stubGlobal("fetch", mockFetch(new Uint8Array(0), { ok: false }));
    const report = await loadMachineRoms(CONFIG, () => {});
    expect(report.missing).toEqual(["rom"]);
    expect(report.errors).toEqual([]);
  });
});

describe("reset", () => {
  it("restores the shipped ROM and returns it, rather than just relabelling the slot", async () => {
    stubGlobal("fetch", mockFetch(SHIPPED));
    await saveUserRom("testmachine", "rom", UPLOADED);

    const restored = await clearUserRom(CONFIG, "rom");

    expect(restored).toEqual(SHIPPED);
    expect(await hasUserRom("testmachine", "rom")).toBe(false);
  });
});

describe("when the browser's ROM storage does not work", () => {
  const TWO = { id: "testmachine", components: [], roms: [{ componentId: "rom", file: "test.bin" }, { componentId: "chars", file: "chars.bin" }] } as unknown as MachineConfig;
  const blocked = () => Promise.reject(new Error("upgrade blocked by another tab"));

  afterEach(() => jest.restoreAllMocks());

  it("says so once, and still loads the ROMs from the network", async () => {
    // Every failure was caught and dropped: a store that could be neither read nor written looked like one with nothing in it.
    jest.spyOn(persistence, "loadRom").mockImplementation(blocked);
    jest.spyOn(persistence, "saveRom").mockImplementation(blocked);
    stubGlobal("fetch", mockFetch(SHIPPED));
    const sent: string[] = [];

    const report = await loadMachineRoms(TWO, (id) => sent.push(id));

    expect(report.errors).toEqual(["ROM storage unavailable: upgrade blocked by another tab"]);
    expect(sent.sort()).toEqual(["chars", "rom"]);
    expect(report.missing).toEqual([]);
  });

  it("says nothing about storage when it works", async () => {
    stubGlobal("fetch", mockFetch(SHIPPED));

    expect((await loadMachineRoms(TWO, () => undefined)).errors).toEqual([]);
  });

  it("does not answer that the user holds no ROM of their own when it could not look", async () => {
    // False meant "none": the dialog then drew an uploaded ROM as the shipped one.
    jest.spyOn(persistence, "loadRom").mockImplementation(blocked);

    await expect(hasUserRom("testmachine", "rom")).rejects.toThrow("upgrade blocked by another tab");
  });

  it("still hands back the shipped ROM it fetched when it cannot keep a copy", async () => {
    await saveUserRom("testmachine", "rom", UPLOADED);
    stubGlobal("fetch", mockFetch(SHIPPED));
    jest.spyOn(persistence, "saveRom").mockImplementation(blocked);

    expect(await clearUserRom(CONFIG, "rom")).toEqual(SHIPPED);
  });
});

/*
 * The upload dialog says when an image is not the size of the ROM it goes
 * into. The same image, once saved, is loaded on every visit by this loader,
 * which said nothing: a machine that did not boot gave no reason after the
 * first time. And a ROM put in public/roms never went through the dialog.
 */
describe("a ROM that is not the size of its slot", () => {
  const SIZED = {
    id: "testmachine",
    components: [{ type: "generic-rom", id: "rom", config: { start: "0x0000", size: "0x0010" } }],
    roms: [{ componentId: "rom", file: "test.bin", description: "Test ROM" }],
  } as unknown as MachineConfig;

  it("is loaded all the same, and noted with both sizes: a user's own image", async () => {
    stubGlobal("fetch", mockFetch(SHIPPED));
    await saveUserRom("testmachine", "rom", UPLOADED);
    const sent: Uint8Array[] = [];

    const report = await loadMachineRoms(SIZED, (_id, data) => sent.push(data));

    expect(sent).toEqual([UPLOADED]);
    expect(report.loaded).toEqual(["rom"]);
    expect(report.notes).toEqual(["Test ROM: the image is 4 bytes and the ROM holds 16. The rest of it reads FFH."]);
    // It is no error: the machine was given its ROM.
    expect(report.errors).toEqual([]);
  });

  it("is noted for an image that was fetched, too", async () => {
    stubGlobal("fetch", mockFetch(new Uint8Array(32)));

    const report = await loadMachineRoms(SIZED, () => {});

    expect(report.notes).toEqual(["Test ROM: the image is 32 bytes and the ROM holds 16. Only the first 16 are used."]);
  });

  it("is not noted where the sizes agree, or where the slot's size is not known", async () => {
    stubGlobal("fetch", mockFetch(new Uint8Array(16)));
    expect((await loadMachineRoms(SIZED, () => {})).notes).toEqual([]);

    await clearUserRom(CONFIG, "rom");
    stubGlobal("fetch", mockFetch(SHIPPED));
    expect((await loadMachineRoms(CONFIG, () => {})).notes).toEqual([]);
  });
});
