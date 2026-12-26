/**
 * The IDE's storage, from the names it had as a standalone app to the site's.
 *
 * A browser that used the IDE before the names changed holds its programs,
 * projects, settings and layouts under `retro-asm-ide:`. A key that is not
 * moved is work that is not there any more as far as the IDE can tell, so
 * every key family has its case here, and so has every reader: each of them
 * has to find what was stored under the old name without knowing it.
 */
import "@/tools/ide/testing/dom-setup";
import { Model, Actions } from "flexlayout-react";
import { adoptLegacyKeys, ideStorage, resetIdeStorageAdoption } from "@/tools/ide/lib/storage/adoption";
import { LAYOUT_VERSION, PANEL_IDS, defaultLayoutJson } from "@/tools/ide/lib/default-layout";
import { getEnabledPeripherals } from "@/tools/ide/lib/peripherals";
import { listSavedSources, loadNamedSource, saveSource } from "@/tools/ide/lib/persistence";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { hydrateLayoutStore, resetLayoutHydration, useLayoutStore } from "@/tools/ide/store/layout-store";
import { useProjectStore } from "@/tools/ide/store/project-store";

const OLD = "retro-asm-ide:";
const NEW = "retrostack-ide-";
const stored = () => Object.fromEntries(Object.keys(localStorage).map((key) => [key, localStorage.getItem(key)]));

describe("the keys an earlier build wrote", () => {
  it.each([
    ["the settings", "settings"],
    ["the projects", "projects"],
    ["the projects set aside as unreadable", "projects-corrupt"],
    ["the peripherals plugged in", "peripherals"],
    ["the display settings", "display-settings"],
    ["the layouts saved under a name", "layout-configs"],
    ["a program saved under a name", "saved:Blinker"],
    ["a program saved under a name with a colon and a space in it", "saved:demo: part 2"],
    ["a machine's assembly program", "source:trs80-model1"],
    ["a machine's BASIC program", "basic-source:c64"],
    ["the panel layout of a version", "layout:v7"],
    ["the hidden panels of a version", "layout-stash:v7"],
    ["the layout from before it carried a version", "layout"],
    ["the version stamp from before that", "layout-version"],
    ["a key this build does not know", "something-later:x"],
  ])("moves %s to the same name under the site's prefix", (_what, name) => {
    localStorage.setItem(OLD + name, `value of ${name}`);

    adoptLegacyKeys(localStorage);

    expect(stored()).toEqual({ [NEW + name]: `value of ${name}` });
  });

  it("moves them all in one go, and leaves every other key alone", () => {
    const others = { "retrostack-theme": "dark", "retro-asm-ide": "not a key of the IDE's", "retro-asm-idea:x": "nor this", "x-retro-asm-ide:settings": "nor this" };
    for (const [key, value] of Object.entries(others)) localStorage.setItem(key, value);
    localStorage.setItem(`${OLD}settings`, "{}");
    localStorage.setItem(`${OLD}saved:one`, "1");
    localStorage.setItem(`${OLD}saved:two`, "2");

    adoptLegacyKeys(localStorage);

    expect(stored()).toEqual({ ...others, [`${NEW}settings`]: "{}", [`${NEW}saved:one`]: "1", [`${NEW}saved:two`]: "2" });
  });

  it("does nothing the second time", () => {
    localStorage.setItem(`${OLD}settings`, "{}");
    adoptLegacyKeys(localStorage);
    const after = stored();

    adoptLegacyKeys(localStorage);

    expect(stored()).toEqual(after);
  });

  // An older build still open in another tab goes on writing the old names. Nothing says which is the later.
  it("leaves both where this build has already written the new name", () => {
    localStorage.setItem(`${OLD}source:kim1`, "; FROM THE OLD BUILD'S TAB");
    localStorage.setItem(`${NEW}source:kim1`, "; WRITTEN BY THIS BUILD");

    adoptLegacyKeys(localStorage);

    expect(stored()).toEqual({ [`${OLD}source:kim1`]: "; FROM THE OLD BUILD'S TAB", [`${NEW}source:kim1`]: "; WRITTEN BY THIS BUILD" });
  });
});

/** A store with room for so many characters of keys and values, as a browser's has. */
function storageWithRoomFor(capacity: number): Storage {
  const items = new Map<string, string>();
  const used = () => [...items].reduce((sum, [key, value]) => sum + key.length + value.length, 0);
  return {
    get length() {
      return items.size;
    },
    key: (index: number) => [...items.keys()][index] ?? null,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => {
      const without = used() - (items.has(key) ? key.length + items.get(key)!.length : 0);
      if (without + key.length + value.length > capacity) throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
      items.set(key, value);
    },
    removeItem: (key: string) => void items.delete(key),
    clear: () => items.clear(),
  };
}

describe("where there is no room for a key twice", () => {
  const PROJECTS = "p".repeat(600);

  it("moves it all the same: the old one makes way for the new", () => {
    const storage = storageWithRoomFor(1000);
    storage.setItem(`${OLD}projects`, PROJECTS);

    adoptLegacyKeys(storage);

    expect(storage.getItem(`${NEW}projects`)).toBe(PROJECTS);
    expect(storage.getItem(`${OLD}projects`)).toBeNull();
  });

  it("keeps it under its old name where the new one does not fit at all, and moves the rest", () => {
    const errors = jest.spyOn(console, "error").mockImplementation(() => {});
    // Full to the last character, and the new name is one character longer.
    const storage = storageWithRoomFor(`${OLD}projects`.length + PROJECTS.length);
    storage.setItem(`${OLD}projects`, PROJECTS);

    adoptLegacyKeys(storage);

    expect(storage.getItem(`${OLD}projects`)).toBe(PROJECTS);
    expect(storage.getItem(`${NEW}projects`)).toBeNull();
    expect(errors).toHaveBeenCalledTimes(1);
    errors.mockRestore();
  });

  it("does not throw on a store that cannot be read", () => {
    const refused = new Proxy({} as Storage, {
      get: () => {
        throw new DOMException("The operation is insecure.", "SecurityError");
      },
    });

    expect(() => adoptLegacyKeys(refused)).not.toThrow();
  });
});

/*
 * Every reader of the IDE's storage, on a browser that holds the old names.
 * Each case seeds what the earlier build wrote and asks the reader for it.
 */
describe("what an earlier build stored is there for", () => {
  const MACHINE = "kim1";
  const seed = (name: string, value: unknown) => localStorage.setItem(OLD + name, typeof value === "string" ? value : JSON.stringify(value));
  const oldKeys = () => Object.keys(localStorage).filter((key) => key.startsWith(OLD));

  it("the editor: the machine it was on, and that machine's two programs", () => {
    seed("settings", { cpu: "m6502", syntaxVariant: "m6502-standard", machineId: MACHINE });
    seed(`source:${MACHINE}`, "; MY KIM PROGRAM");
    seed(`basic-source:${MACHINE}`, "10 REM MY BASIC");

    useEditorStore.getState().hydrate();

    expect(useEditorStore.getState()).toMatchObject({ machineId: MACHINE, source: "; MY KIM PROGRAM", basicSource: "10 REM MY BASIC" });
    expect(oldKeys()).toEqual([]);
  });

  it("the Load dialog: the programs saved under a name", () => {
    seed("saved:Blinker", { source: "; BLINK", machineId: MACHINE });
    seed("saved:Counter", { source: "10 PRINT", machineId: "c64", mode: "basic" });

    expect(listSavedSources()).toEqual(["Blinker", "Counter"]);
    expect(loadNamedSource("Blinker")).toEqual({ source: "; BLINK", machineId: MACHINE });
    expect(oldKeys()).toEqual([]);
  });

  it("the Projects panel", () => {
    const project = { id: "p1", name: "Demo", machineId: MACHINE, files: [{ name: "main.asm", content: "NOP" }], mainFile: "main.asm", createdAt: 1, updatedAt: 2 };
    seed("projects", [project]);

    useProjectStore.getState().hydrate();

    expect(useProjectStore.getState().projects).toEqual([project]);
    expect(oldKeys()).toEqual([]);
  });

  it("the panel layout, the layouts saved under a name, and the panels a hidden group had open", () => {
    const withoutMemory = Model.fromJson(defaultLayoutJson);
    withoutMemory.doAction(Actions.deleteTab(PANEL_IDS.MEMORY));
    seed(`layout:v${LAYOUT_VERSION}`, withoutMemory.toJson());
    seed("layout-configs", { configs: [{ name: "Mine", json: withoutMemory.toJson() }], activeConfig: "Mine" });
    seed(`layout-stash:v${LAYOUT_VERSION}`, {});

    resetLayoutHydration();
    hydrateLayoutStore();

    expect(useLayoutStore.getState().model.getNodeById(PANEL_IDS.MEMORY)).toBeUndefined();
    expect(useLayoutStore.getState()).toMatchObject({ configs: [{ name: "Mine" }], activeConfigName: "Mine" });
    expect(oldKeys()).toEqual([]);
  });

  it("the peripherals a machine had plugged in", () => {
    seed("peripherals", { [MACHINE]: ["epson-mx80"] });

    expect([...getEnabledPeripherals(MACHINE)]).toEqual(["epson-mx80"]);
    expect(oldKeys()).toEqual([]);
  });

  it("the display settings, which are read as their module is evaluated", async () => {
    seed("display-settings", { state: { phosphorType: "amber" }, version: 1 });
    jest.resetModules();

    const { useDisplayStore } = await import("@/tools/ide/store/display-store");

    expect(useDisplayStore.getState().phosphorType).toBe("amber");
    expect(oldKeys()).toEqual([]);
  });

  it("a write that comes before any read: it is the later, and what was stored is moved under it first", () => {
    seed(`source:${MACHINE}`, "; WHAT WAS STORED");
    seed("saved:Kept", { source: "; KEPT", machineId: MACHINE });

    saveSource(MACHINE, "; TYPED NOW");

    expect(localStorage.getItem(`${NEW}source:${MACHINE}`)).toBe("; TYPED NOW");
    expect(listSavedSources()).toEqual(["Kept"]);
    expect(oldKeys()).toEqual([]);
  });

  it("is looked for once in a page load, not at every read", () => {
    ideStorage();
    seed("saved:Late", { source: ";", machineId: MACHINE });

    expect(listSavedSources()).toEqual([]);

    // The next page load finds it.
    resetIdeStorageAdoption();
    expect(listSavedSources()).toEqual(["Late"]);
  });
});
