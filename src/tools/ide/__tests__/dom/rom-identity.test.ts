/**
 * ROM cache vs user override.
 *
 * These shared one IndexedDB key, so a ROM fetched from /roms/ and written back "for next
 * time" was indistinguishable from one the user uploaded. Consequences: every cached
 * default was labelled "Custom" in the UI, and a deploy could never replace a ROM already
 * cached on a client, because the cached copy always won.
 */
import "./setup";
import { stubGlobal, unstubAllGlobals } from "./helpers/stub-global";
import {
  loadMachineRoms,
  hasUserRom,
  saveUserRom,
  clearUserRom,
  romCacheKey,
} from "@/tools/ide/lib/rom-loader";
import { loadRom, saveRom, closeRomDb } from "@/tools/ide/lib/persistence";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";

const CONFIG = {
  id: "testmachine",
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
