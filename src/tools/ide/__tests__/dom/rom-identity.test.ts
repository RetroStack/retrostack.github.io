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
  romUserKey,
  resetRomMigration,
} from "@/tools/ide/lib/rom-loader";
import { loadRom, saveRom, closeRomDb, listRomKeys } from "@/tools/ide/lib/persistence";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";

/** Counts the legacy-key scans; everything else in persistence stays real. */
jest.mock("@/tools/ide/lib/persistence", () => {
  const actual = jest.requireActual<typeof import("@/tools/ide/lib/persistence")>("@/tools/ide/lib/persistence");
  return { ...actual, listRomKeys: jest.fn(actual.listRomKeys) };
});
const listRomKeysSpy = listRomKeys as jest.MockedFunction<typeof listRomKeys>;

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
  // Migration runs once per module load in production; reset it so each test starts clean.
  resetRomMigration();
  listRomKeysSpy.mockClear();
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

describe("legacy key migration", () => {
  it("moves a pre-namespace record into the user namespace", async () => {
    // Old records are an unknowable mix of uploads and cached defaults. Treating them as
    // uploads mislabels some as "Custom" (cosmetic, and Reset fixes it); treating them as
    // cache would destroy real uploads.
    await saveRom("testmachine:rom", UPLOADED);
    stubGlobal("fetch", mockFetch(SHIPPED));

    const sent: Uint8Array[] = [];
    await loadMachineRoms(CONFIG, (_id, data) => sent.push(data));

    expect(sent[0]).toEqual(UPLOADED);
    expect(await loadRom(romUserKey("testmachine", "rom"))).toEqual(UPLOADED);
    expect(await loadRom("testmachine:rom")).toBeNull();
  });

  it("keeps an override the user saved since, and only drops the legacy record", async () => {
    // The override is the newer decision; the legacy copy must not overwrite it.
    const STALE = new Uint8Array([5, 5, 5, 5]);
    await saveRom("testmachine:rom", STALE);
    await saveUserRom("testmachine", "rom", UPLOADED);
    stubGlobal("fetch", mockFetch(SHIPPED));

    const sent: Uint8Array[] = [];
    await loadMachineRoms(CONFIG, (_id, data) => sent.push(data));

    expect(sent[0]).toEqual(UPLOADED);
    expect(await loadRom(romUserKey("testmachine", "rom"))).toEqual(UPLOADED);
    expect(await loadRom("testmachine:rom")).toBeNull();
  });

  it("touches only the legacy `machineId:componentId` shape", async () => {
    // Namespaced keys, a future namespace and an unprefixed orphan are not legacy records;
    // the old exclusion list would have swept the last two into the user namespace.
    const OTHER = new Uint8Array([7, 7, 7, 7]);
    await saveRom("rom-cache:testmachine:rom", SHIPPED);
    await saveRom("future-ns:testmachine:rom", OTHER);
    await saveRom("orphan", OTHER);
    stubGlobal("fetch", mockFetch(SHIPPED));

    await loadMachineRoms(CONFIG, () => {});

    expect(await loadRom("rom-cache:testmachine:rom")).toEqual(SHIPPED);
    expect(await loadRom("future-ns:testmachine:rom")).toEqual(OTHER);
    expect(await loadRom("orphan")).toEqual(OTHER);
    expect(await loadRom("rom-user:future-ns:testmachine:rom")).toBeNull();
    expect(await loadRom("rom-user:orphan")).toBeNull();
  });

  it("makes a load that arrives mid-migration wait for it", async () => {
    // The once-flag used to flip before the copy finished, so a second load skipped the
    // migration, found no override yet, and fetched the shipped ROM over the user's.
    await saveRom("testmachine:rom", UPLOADED);
    const fetchSpy = mockFetch(SHIPPED);
    stubGlobal("fetch", fetchSpy);

    const first: Uint8Array[] = [];
    const second: Uint8Array[] = [];
    await Promise.all([
      loadMachineRoms(CONFIG, (_id, data) => first.push(data)),
      loadMachineRoms(CONFIG, (_id, data) => second.push(data)),
    ]);

    expect(first[0]).toEqual(UPLOADED);
    expect(second[0]).toEqual(UPLOADED);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(listRomKeysSpy).toHaveBeenCalledTimes(1);
  });

  it("remembers a completed migration across sessions instead of rescanning every load", async () => {
    stubGlobal("fetch", mockFetch(SHIPPED));
    await loadMachineRoms(CONFIG, () => {});
    expect(listRomKeysSpy).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem("retro-asm-ide:rom-migration")).toBe("1");

    // A later session: the in-memory state is gone, the marker is not.
    resetRomMigration();
    localStorage.setItem("retro-asm-ide:rom-migration", "1");
    await loadMachineRoms(CONFIG, () => {});
    expect(listRomKeysSpy).toHaveBeenCalledTimes(1);
  });
});
