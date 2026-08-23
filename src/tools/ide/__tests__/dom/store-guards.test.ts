/**
 * Referential-stability guards on the stores the worker drives per frame, plus the
 * display-store key migration.
 */
import "./setup";
import { useDiskStore } from "@/tools/ide/store/disk-store";
import { useCassetteStore } from "@/tools/ide/store/cassette-store";

describe("disk store", () => {
  it("returns identical references when nothing changed", () => {
    // The worker posts diskState every frame. Allocating a new array and new drive
    // objects unconditionally re-rendered all four FloppyDrivePanels at 60Hz.
    const payload = [
      { drive: 0, track: 3, loaded: true },
      { drive: 1, track: 0, loaded: false },
    ];
    useDiskStore.getState().setDrives(payload);

    const first = useDiskStore.getState().drives;
    useDiskStore.getState().setDrives(payload);
    const second = useDiskStore.getState().drives;

    expect(second).toBe(first);
    expect(second[0]).toBe(first[0]);
  });

  it("does not notify subscribers on an unchanged update", () => {
    useDiskStore.getState().setDrives([{ drive: 0, track: 1, loaded: true }]);
    const listener = jest.fn();
    const unsub = useDiskStore.subscribe(listener);
    useDiskStore.getState().setDrives([{ drive: 0, track: 1, loaded: true }]);
    unsub();
    expect(listener).not.toHaveBeenCalled();
  });

  it("still updates when a value genuinely changes, and only for that drive", () => {
    useDiskStore.getState().setDrives([
      { drive: 0, track: 1, loaded: true },
      { drive: 1, track: 5, loaded: true },
    ]);
    const before = useDiskStore.getState().drives;

    useDiskStore.getState().setDrives([
      { drive: 0, track: 2, loaded: true },
      { drive: 1, track: 5, loaded: true },
    ]);
    const after = useDiskStore.getState().drives;

    expect(after).not.toBe(before);
    expect(after[0].track).toBe(2);
    // Untouched drives keep their identity, so their panels do not re-render.
    expect(after[1]).toBe(before[1]);
  });

  it("guards setFileName the same way", () => {
    useDiskStore.getState().setFileName(0, "disk.dsk");
    const before = useDiskStore.getState().drives;
    useDiskStore.getState().setFileName(0, "disk.dsk");
    expect(useDiskStore.getState().drives).toBe(before);
  });
});

describe("cassette store", () => {
  it("applies a transport update in a single notification pass", () => {
    // This used to be two separate set() calls per worker message, each notifying every
    // subscriber.
    const listener = jest.fn();
    const unsub = useCassetteStore.subscribe(listener);
    useCassetteStore.getState().setTransport("playing", 100, 5000);
    unsub();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("skips the pass entirely when nothing moved", () => {
    useCassetteStore.getState().setTransport("playing", 100, 5000);
    const listener = jest.fn();
    const unsub = useCassetteStore.subscribe(listener);
    useCassetteStore.getState().setTransport("playing", 100, 5000);
    unsub();
    expect(listener).not.toHaveBeenCalled();
  });
});

describe("display-store key migration", () => {
  it("adopts preferences stored under the old unprefixed key", async () => {
    // A plain rename would silently reset everyone's display settings: zustand's
    // `migrate` only runs when a record already exists under the NEW name.
    localStorage.setItem(
      "display-settings",
      JSON.stringify({ state: { crtEffects: false, screenScale: 4, phosphorType: "amber", fontSize: 20 }, version: 0 }),
    );

    jest.resetModules();
    const { useDisplayStore } = await import("@/tools/ide/store/display-store");

    expect(useDisplayStore.getState().phosphorType).toBe("amber");
    expect(useDisplayStore.getState().screenScale).toBe(4);
    // ...and the legacy key is cleaned up so this happens once.
    expect(localStorage.getItem("display-settings")).toBeNull();
    expect(localStorage.getItem("retro-asm-ide:display-settings")).not.toBeNull();
  });

  it("uses the namespaced key for new writes", async () => {
    jest.resetModules();
    const { useDisplayStore } = await import("@/tools/ide/store/display-store");
    useDisplayStore.getState().setPhosphorType("white");
    expect(localStorage.getItem("retro-asm-ide:display-settings")).toContain("white");
  });
});

describe("display-store version migration", () => {
  const KEY = "retro-asm-ide:display-settings";

  it("passes a version-0 record through, since only the key changed", async () => {
    localStorage.setItem(KEY, JSON.stringify({ state: { phosphorType: "amber" }, version: 0 }));
    jest.resetModules();
    const { useDisplayStore } = await import("@/tools/ide/store/display-store");
    expect(useDisplayStore.getState().phosphorType).toBe("amber");
  });

  it("gives a record from a version this build does not know the defaults", async () => {
    // A rollback after a future shape change: the blind cast used to accept anything.
    localStorage.setItem(KEY, JSON.stringify({ state: { phosphorType: "amber" }, version: 7 }));
    jest.resetModules();
    const { useDisplayStore } = await import("@/tools/ide/store/display-store");
    expect(useDisplayStore.getState().phosphorType).toBe("green");
  });
});
