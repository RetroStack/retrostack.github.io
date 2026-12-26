/**
 * Layout persistence, and the props DockableLayout hands its panels.
 */
import "@/tools/ide/testing/dom-setup";
import { render, renderHook, screen, act } from "@testing-library/react";
import { memo, useState } from "react";
import { Model, Actions } from "flexlayout-react";
import type { IJsonModel } from "flexlayout-react";
import {
  useLayoutStore,
  isPanelInFront,
  hydrateLayoutStore,
  resetLayoutHydration,
  GROUP_DEBUG,
  GROUP_ASSEMBLY,
  GROUP_BASIC,
} from "@/tools/ide/store/layout-store";
import { useToastStore } from "@/tools/ide/store/toast-store";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { useDebugPanelInFront } from "@/tools/ide/components/layout/useDebugPanelInFront";
import {
  LAYOUT_STORAGE_KEY,
  LAYOUT_VERSION,
  PANEL_IDS,
  defaultLayoutJson,
  DEBUG_PANEL_IDS,
  ASSEMBLY_PANEL_IDS,
  ASSEMBLY_ONLY_PANEL_IDS,
  BASIC_PANEL_IDS,
} from "@/tools/ide/lib/default-layout";
import { MachineProvider, useMachineContext } from "@/tools/ide/components/layout/machine-context";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";

/** A layout with one panel closed, distinguishable from the default. */
function layoutWithoutMemory(): IJsonModel {
  const model = Model.fromJson(defaultLayoutJson);
  model.doAction(Actions.deleteTab(PANEL_IDS.MEMORY));
  return model.toJson();
}

beforeEach(() => {
  resetLayoutHydration();
});

describe("layout store hydration", () => {
  it("does not read localStorage when the module is imported", async () => {
    // The store used to call createModel() at module-evaluation time, so importing it bound
    // it to whatever the browser happened to have stored. That is why the DOM test helper
    // could not include it in its reset snapshot at all.
    useLayoutStore.getState().model.doAction(Actions.deleteTab(PANEL_IDS.MEMORY));
    useLayoutStore.getState().saveLayout();

    jest.resetModules();
    const fresh = await import("@/tools/ide/store/layout-store");

    // A saved layout is sitting in localStorage; a freshly imported store must not have it.
    expect(fresh.useLayoutStore.getState().model.getNodeById(PANEL_IDS.MEMORY)).toBeDefined();

    fresh.hydrateLayoutStore();
    expect(fresh.useLayoutStore.getState().model.getNodeById(PANEL_IDS.MEMORY)).toBeUndefined();
  });

  it("picks up a saved layout when explicitly hydrated", () => {
    // Save a layout with a panel removed, then hydrate into a fresh store and check the
    // panel is still gone — the saved layout won, not the default.
    useLayoutStore.getState().model.doAction(Actions.deleteTab(PANEL_IDS.MEMORY));
    useLayoutStore.getState().saveLayout();
    useLayoutStore.setState({ model: Model.fromJson(defaultLayoutJson) });
    expect(useLayoutStore.getState().model.getNodeById(PANEL_IDS.MEMORY)).toBeDefined();

    hydrateLayoutStore();

    expect(useLayoutStore.getState().model.getNodeById(PANEL_IDS.MEMORY)).toBeUndefined();
    expect(useLayoutStore.getState().model.getNodeById(PANEL_IDS.EDITOR)).toBeDefined();
  });

  it("hydrates only once", () => {
    hydrateLayoutStore();
    const model = useLayoutStore.getState().model;
    hydrateLayoutStore();
    expect(useLayoutStore.getState().model).toBe(model);
  });

  it("ignores a layout saved under another version and leaves it in place", () => {
    // The key carries the version, so builds on different versions read and write different
    // keys. Neither discards the other's: two tabs on different builds used to clobber each
    // other's layout on every save, and a rollback lost its own.
    const other = `retrostack-ide-layout:v${LAYOUT_VERSION - 1}`;
    localStorage.setItem(other, JSON.stringify(layoutWithoutMemory()));
    localStorage.setItem("retrostack-ide-layout", JSON.stringify(layoutWithoutMemory()));

    hydrateLayoutStore();

    expect(useLayoutStore.getState().model.getNodeById(PANEL_IDS.MEMORY)).toBeDefined();
    expect(localStorage.getItem(other)).not.toBeNull();
    expect(localStorage.getItem("retrostack-ide-layout")).not.toBeNull();
  });

  it("writes the layout under a key that carries the version", () => {
    localStorage.clear();
    useLayoutStore.getState().saveLayout();
    expect(LAYOUT_STORAGE_KEY).toBe(`retrostack-ide-layout:v${LAYOUT_VERSION}`);
    expect(localStorage.getItem(LAYOUT_STORAGE_KEY)).not.toBeNull();
  });

  it("drops other versions' layouts only on an explicit reset", () => {
    const other = `retrostack-ide-layout:v${LAYOUT_VERSION - 1}`;
    localStorage.setItem(other, "{}");
    localStorage.setItem("retrostack-ide-layout-version", "3");
    localStorage.setItem("retrostack-ide-layout-configs", "{}");

    useLayoutStore.getState().resetLayout();

    expect(localStorage.getItem(other)).toBeNull();
    expect(localStorage.getItem("retrostack-ide-layout-version")).toBeNull();
    expect(localStorage.getItem(LAYOUT_STORAGE_KEY)).not.toBeNull();
    // Named configurations are not layouts of another version; they stay.
    expect(localStorage.getItem("retrostack-ide-layout-configs")).not.toBeNull();
  });
});

describe("saved configurations", () => {
  const CONFIGS_KEY = "retrostack-ide-layout-configs";
  const lastError = () => useToastStore.getState().toasts.filter((t) => t.type === "error").at(-1)?.message;

  // The store reset restores the initial Model *instance*, which earlier tests mutate in
  // place; start each case from a fresh default so "Memory is present" means something.
  beforeEach(() => {
    useLayoutStore.setState({ model: Model.fromJson(defaultLayoutJson), configs: [], activeConfigName: null });
  });

  it("treats a corrupt configurations record as empty instead of throwing at render", () => {
    // ToolbarViewMenu maps over `configs` unconditionally; a non-array here crashed it.
    localStorage.setItem(CONFIGS_KEY, JSON.stringify({ configs: "nope", activeConfig: 3 }));
    const quiet = jest.spyOn(console, "warn").mockImplementation(() => {});
    try {
      hydrateLayoutStore();
    } finally {
      quiet.mockRestore();
    }
    expect(useLayoutStore.getState().configs).toEqual([]);
    expect(useLayoutStore.getState().activeConfigName).toBeNull();
  });

  it("keeps the saved layouts it can read when one of them is damaged, and says so", () => {
    const good = { name: "mine", json: layoutWithoutMemory(), version: LAYOUT_VERSION };
    const raw = JSON.stringify({ configs: [good, { name: 7 }], activeConfig: "mine" });
    localStorage.setItem(CONFIGS_KEY, raw);
    const quiet = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      hydrateLayoutStore();
    } finally {
      quiet.mockRestore();
    }

    expect(useLayoutStore.getState().configs.map((config) => config.name)).toEqual(["mine"]);
    expect(useLayoutStore.getState().activeConfigName).toBe("mine");
    expect(localStorage.getItem(`${CONFIGS_KEY}-corrupt`)).toBe(raw);
    expect(lastError()).toBe("1 saved layout could not be read and was set aside.");
  });

  it("does not stay on a saved layout that could not be read", () => {
    localStorage.setItem(CONFIGS_KEY, JSON.stringify({ configs: [{ name: 7 }], activeConfig: "gone" }));
    const quiet = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      hydrateLayoutStore();
    } finally {
      quiet.mockRestore();
    }

    expect(useLayoutStore.getState().configs).toEqual([]);
    expect(useLayoutStore.getState().activeConfigName).toBeNull();
  });

  it.each(["Default", "default", " DEFAULT "])("refuses to save a layout as %j, the name that means a reset", (name) => {
    // `loadConfig("Default")` resets the layout, so one saved under that name
    // could never be loaded - and the View menu listed two entries called Default.
    expect(useLayoutStore.getState().saveConfigAs(name)).toBe(false);

    expect(useLayoutStore.getState().configs).toEqual([]);
    expect(useLayoutStore.getState().activeConfigName).toBeNull();
    expect(localStorage.getItem(CONFIGS_KEY)).toBeNull();
    expect(useToastStore.getState().toasts.map((t) => [t.type, t.message])).toEqual([
      ["error", '"Default" is the built-in layout. Save yours under another name.'],
    ]);
  });

  it("says a layout was saved by answering true", () => {
    expect(useLayoutStore.getState().saveConfigAs("mine")).toBe(true);
  });

  it("stamps the layout version into a saved configuration", () => {
    useLayoutStore.getState().saveConfigAs("mine");
    expect(useLayoutStore.getState().configs[0]).toMatchObject({ name: "mine", version: LAYOUT_VERSION });
    expect(JSON.parse(localStorage.getItem(CONFIGS_KEY)!).configs[0].version).toBe(LAYOUT_VERSION);
  });

  it("refuses a configuration saved under another version, and says so", () => {
    useLayoutStore.setState({ configs: [{ name: "old", json: layoutWithoutMemory(), version: LAYOUT_VERSION - 1 }] });

    useLayoutStore.getState().loadConfig("old");

    expect(useLayoutStore.getState().model.getNodeById(PANEL_IDS.MEMORY)).toBeDefined();
    expect(useLayoutStore.getState().activeConfigName).toBeNull();
    expect(lastError()).toMatch(/"old".*version/);
  });

  it("refuses a damaged configuration rather than throwing", () => {
    useLayoutStore.setState({ configs: [{ name: "broken", json: null as unknown as IJsonModel, version: LAYOUT_VERSION }] });
    expect(() => useLayoutStore.getState().loadConfig("broken")).not.toThrow();
    expect(useLayoutStore.getState().activeConfigName).toBeNull();
    expect(lastError()).toMatch(/"broken"/);
  });

  it("still loads a configuration saved before versions were stamped", () => {
    useLayoutStore.setState({ configs: [{ name: "legacy", json: layoutWithoutMemory() }] });
    useLayoutStore.getState().loadConfig("legacy");
    expect(useLayoutStore.getState().model.getNodeById(PANEL_IDS.MEMORY)).toBeUndefined();
    expect(useLayoutStore.getState().activeConfigName).toBe("legacy");
  });
});

describe("machine context", () => {
  function Probe() {
    const { machineId, machineConfig } = useMachineContext();
    return <span data-testid="probe">{machineId}:{machineConfig?.name ?? "none"}</span>;
  }

  /** Stands in for the memoised factory: a child whose own props never change, so React
   *  skips re-rendering it when its parent re-renders. */
  const MemoChild = memo(function MemoChild() {
    return <Probe />;
  });

  it("delivers updated machine props to a child that does not re-render on its own", () => {
    // The panels used to receive machineConfig through the factory's closure, so memoising
    // the factory would have frozen them on the config that existed when the layout first
    // mounted. Context is what makes the memoisation safe.
    function Host() {
      const [config, setConfig] = useState<MachineConfig | null>(null);
      return (
        <MachineProvider
          value={{
            machineId: "trs80-model1",
            machineConfig: config,
            charRomOverride: null,
            lowercaseMod: false,
            onConfigRomChange: () => {},
            onLowercaseModChange: () => {},
          }}
        >
          <button onClick={() => setConfig({ name: "TRS-80 Model I" } as MachineConfig)}>load</button>
          <MemoChild />
        </MachineProvider>
      );
    }

    render(<Host />);
    expect(screen.getByTestId("probe")).toHaveTextContent("trs80-model1:none");

    act(() => {
      screen.getByText("load").click();
    });
    expect(screen.getByTestId("probe")).toHaveTextContent("trs80-model1:TRS-80 Model I");
  });

  it("refuses to be used outside a provider", () => {
    const quiet = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(() => render(<Probe />)).toThrow(/MachineProvider/);
    } finally {
      quiet.mockRestore();
    }
  });
});


/**
 * Toggling a panel group off and on again.
 *
 * Hiding was a plain delete and showing re-added every panel the group defines.
 * Debug defines thirteen and a default layout has seven of them open, so one
 * round trip conjured six panels the user had closed — and `addPanel` drops
 * everything into the first tabset it finds, so they all landed in one pile.
 * After one round trip of each toggle the whole workspace had collapsed into a
 * single tabset, with the editor and emulator pushed into an overflow menu and
 * no way back except View - Reset Layout.
 */
describe("panel group toggles", () => {
  /** Which of a group's panels are currently in the layout. */
  function visibleFrom(groupIds: readonly string[]): string[] {
    const visible = useLayoutStore.getState().getVisiblePanelIds();
    return groupIds.filter((id) => visible.includes(id));
  }

  /** The id of the tabset a panel lives in. */
  function tabsetOf(panelId: string): string | undefined {
    return useLayoutStore.getState().model.getNodeById(panelId)?.getParent()?.getId();
  }

  /** Every tabset in the layout, so a collapse into one is visible. */
  function tabsetCount(): number {
    let count = 0;
    useLayoutStore.getState().model.visitNodes((node) => {
      if (node.getType() === "tabset") count += 1;
    });
    return count;
  }

  beforeEach(() => {
    localStorage.clear();
    useLayoutStore.setState({ model: Model.fromJson(defaultLayoutJson), stash: {} });
  });

  it("restores only the panels that were open, not every panel the group defines", () => {
    const before = visibleFrom(DEBUG_PANEL_IDS);
    // The premise: the default layout opens some of the group, not all of it.
    expect(before.length).toBeGreaterThan(0);
    expect(before.length).toBeLessThan(DEBUG_PANEL_IDS.length);

    useLayoutStore.getState().toggleDebugPanels();
    expect(visibleFrom(DEBUG_PANEL_IDS)).toEqual([]);

    useLayoutStore.getState().toggleDebugPanels();
    expect(visibleFrom(DEBUG_PANEL_IDS)).toEqual(before);
  });

  it("puts each panel back in the tabset it came from", () => {
    const before = new Map(
      visibleFrom(DEBUG_PANEL_IDS).map((id) => [id, tabsetOf(id)] as const),
    );
    const tabsetsBefore = tabsetCount();

    useLayoutStore.getState().toggleDebugPanels();
    useLayoutStore.getState().toggleDebugPanels();

    for (const [id, tabsetId] of before) {
      expect(tabsetOf(id)).toBe(tabsetId);
    }
    // The symptom users saw: everything piled into one tabset.
    expect(tabsetCount()).toBe(tabsetsBefore);
  });

  it("remembers what was open across a reload", () => {
    const before = visibleFrom(DEBUG_PANEL_IDS);

    useLayoutStore.getState().toggleDebugPanels();

    // Reload: a fresh store reading back what was persisted.
    resetLayoutHydration();
    useLayoutStore.setState({ model: Model.fromJson(defaultLayoutJson), stash: {} });
    hydrateLayoutStore();

    useLayoutStore.getState().toggleDebugPanels();
    expect(visibleFrom(DEBUG_PANEL_IDS)).toEqual(before);
  });

  it("falls back to the whole group when it has never been hidden", () => {
    // Nothing stashed, so showing has nothing else to go on.
    for (const id of DEBUG_PANEL_IDS) {
      const node = useLayoutStore.getState().model.getNodeById(id);
      if (node) useLayoutStore.getState().model.doAction(Actions.deleteTab(id));
    }
    expect(visibleFrom(DEBUG_PANEL_IDS)).toEqual([]);

    useLayoutStore.getState().toggleDebugPanels();
    expect(visibleFrom(DEBUG_PANEL_IDS)).toEqual([...DEBUG_PANEL_IDS]);
  });

  it("keeps a rearrangement made while the group was hidden", () => {
    const before = visibleFrom(DEBUG_PANEL_IDS);

    useLayoutStore.getState().toggleDebugPanels();

    // Something else changes while Debug is away, so the snapshot taken at hide
    // time no longer describes the layout and reinstating it would undo this.
    useLayoutStore.getState().model.doAction(Actions.deleteTab(PANEL_IDS.PROJECT_TREE));

    useLayoutStore.getState().toggleDebugPanels();

    expect(visibleFrom(DEBUG_PANEL_IDS).sort()).toEqual([...before].sort());
    expect(useLayoutStore.getState().model.getNodeById(PANEL_IDS.PROJECT_TREE)).toBeUndefined();
  });

  it("drops the stash on reset, so a later show cannot restore into a gone tabset", () => {
    useLayoutStore.getState().toggleDebugPanels();
    expect(Object.keys(useLayoutStore.getState().stash)).toContain(GROUP_DEBUG);

    useLayoutStore.getState().resetLayout();
    expect(useLayoutStore.getState().stash).toEqual({});
  });
});

/**
 * Switching between assembly and BASIC.
 *
 * The toolbar toggled the mode's panel group only when *none* of it was
 * visible, never withdrew the other mode's panels, and never selected a tab —
 * so clicking Basic landed on "BASIC Variables" rather than the source, and
 * clicking Assembly back left the BASIC panels in place with the editor present
 * but hidden behind them. These exercise the store operations the toolbar now
 * calls; the toolbar itself is covered by the IDE e2e spec.
 */
describe("editor mode panel groups", () => {
  beforeEach(() => {
    localStorage.clear();
    useLayoutStore.setState({ model: Model.fromJson(defaultLayoutJson), stash: {} });
  });

  function isVisible(id: string): boolean {
    return useLayoutStore.getState().getVisiblePanelIds().includes(id);
  }

  it("shows a group that is already partly visible instead of hiding it", () => {
    const { showPanelGroup } = useLayoutStore.getState();

    // One BASIC panel up, the rest not — the state where a toggle did nothing.
    showPanelGroup(GROUP_BASIC, [PANEL_IDS.BASIC_OUTPUT]);
    expect(isVisible(PANEL_IDS.BASIC_OUTPUT)).toBe(true);

    showPanelGroup(GROUP_BASIC, BASIC_PANEL_IDS);

    for (const id of BASIC_PANEL_IDS) expect(isVisible(id)).toBe(true);
  });

  it("withdraws the other mode's panels", () => {
    const { showPanelGroup, hidePanelGroup } = useLayoutStore.getState();

    showPanelGroup(GROUP_BASIC, BASIC_PANEL_IDS);
    hidePanelGroup(GROUP_ASSEMBLY, ASSEMBLY_ONLY_PANEL_IDS);

    for (const id of BASIC_PANEL_IDS) expect(isVisible(id)).toBe(true);
    for (const id of ASSEMBLY_ONLY_PANEL_IDS) expect(isVisible(id)).toBe(false);

    // Going the other way puts the assembly panels back and takes BASIC away.
    useLayoutStore.getState().showPanelGroup(GROUP_ASSEMBLY, ASSEMBLY_PANEL_IDS);
    useLayoutStore.getState().hidePanelGroup(GROUP_BASIC, BASIC_PANEL_IDS);

    for (const id of ASSEMBLY_PANEL_IDS) expect(isVisible(id)).toBe(true);
    for (const id of BASIC_PANEL_IDS) expect(isVisible(id)).toBe(false);
  });

  it("keeps the editor through a switch to BASIC, because both modes use it", () => {
    const { showPanelGroup, hidePanelGroup } = useLayoutStore.getState();

    showPanelGroup(GROUP_BASIC, BASIC_PANEL_IDS);
    hidePanelGroup(GROUP_ASSEMBLY, ASSEMBLY_ONLY_PANEL_IDS);

    expect(isVisible(PANEL_IDS.EDITOR)).toBe(true);
  });

  it("brings the editor to the front of its tabset", () => {
    const { model, selectPanel } = useLayoutStore.getState();
    const tabset = model.getNodeById(PANEL_IDS.EDITOR)?.getParent();

    // Put something else on top first.
    const sibling = tabset?.getChildren().find((c) => c.getId() !== PANEL_IDS.EDITOR);
    if (sibling) model.doAction(Actions.selectTab(sibling.getId()));

    selectPanel(PANEL_IDS.EDITOR);

    const selected = (tabset as { getSelectedNode?: () => { getId(): string } | undefined })
      ?.getSelectedNode?.()
      ?.getId();
    expect(selected).toBe(PANEL_IDS.EDITOR);
  });
});

/*
 * Step is one BASIC line while the BASIC Debug panel is in front. The
 * debugger has a place to be told which panel that is, and nothing told it:
 * it was null from the first render to the last.
 */
describe("the debug panel in front", () => {
  const inFront = () => useDebuggerStore.getState().activeDebugPanel;
  /** The page's layout watching the store's model, as the docked layout does. */
  const watch = (watching = true) => renderHook(() => useDebugPanelInFront(useLayoutStore((state) => state.model), watching));

  beforeEach(() => {
    act(() => useLayoutStore.getState().resetLayout());
    useDebuggerStore.setState({ activeDebugPanel: null });
  });

  it("is the BASIC Debug panel while that is the selected tab of its tabset", () => {
    watch();
    expect(inFront()).toBeNull();

    act(() => useLayoutStore.getState().showPanelGroup(GROUP_BASIC, BASIC_PANEL_IDS));
    act(() => useLayoutStore.getState().selectPanel(PANEL_IDS.BASIC_DEBUG));

    expect(isPanelInFront(useLayoutStore.getState().model, PANEL_IDS.BASIC_DEBUG)).toBe(true);
    expect(inFront()).toBe(PANEL_IDS.BASIC_DEBUG);
  });

  it("is none once another tab of that tabset is picked, or the panel is hidden", () => {
    watch();
    act(() => useLayoutStore.getState().showPanelGroup(GROUP_BASIC, BASIC_PANEL_IDS));
    act(() => useLayoutStore.getState().selectPanel(PANEL_IDS.BASIC_DEBUG));
    const tabset = useLayoutStore.getState().model.getNodeById(PANEL_IDS.BASIC_DEBUG)!.getParent()!;
    const other = tabset.getChildren().find((tab) => tab.getId() !== PANEL_IDS.BASIC_DEBUG)!;

    act(() => useLayoutStore.getState().selectPanel(other.getId()));
    expect(inFront()).toBeNull();

    act(() => useLayoutStore.getState().selectPanel(PANEL_IDS.BASIC_DEBUG));
    expect(inFront()).toBe(PANEL_IDS.BASIC_DEBUG);
    act(() => useLayoutStore.getState().hidePanelGroup(GROUP_BASIC, BASIC_PANEL_IDS));
    expect(inFront()).toBeNull();
  });

  // On a small screen the strip of tabs keeps its own selection, and says so itself.
  it("leaves it to the small-screen strip while that is what is shown", () => {
    useDebuggerStore.setState({ activeDebugPanel: PANEL_IDS.BASIC_DEBUG });
    watch(false);

    act(() => useLayoutStore.getState().showPanelGroup(GROUP_BASIC, BASIC_PANEL_IDS));

    expect(inFront()).toBe(PANEL_IDS.BASIC_DEBUG);
  });
});
