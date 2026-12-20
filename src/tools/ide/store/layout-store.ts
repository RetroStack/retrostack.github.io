import { create } from "zustand";
import { Model, Actions, DockLocation, TabSetNode } from "flexlayout-react";
import type { IJsonModel } from "flexlayout-react";
import { reportDiscarded, reportStorageFailure } from "@/tools/ide/lib/storage-report";
import { storageFailure } from "@/core/lib/storage/storageErrors";
import { isRecord, readJson, readJsonList } from "@/tools/ide/lib/persistence";
import { useToastStore } from "@/tools/ide/store/toast-store";
import { panelLabel } from "@/tools/ide/components/emulator/panel-registry";
import {
  defaultLayoutJson,
  LAYOUT_STORAGE_KEY,
  LAYOUT_VERSION,
  ALL_PANEL_IDS,
  DEBUG_PANEL_IDS,
  ASSEMBLY_PANEL_IDS,
  BASIC_PANEL_IDS,
  EMULATOR_PANEL_IDS,
  PANEL_LABELS,
} from "@/tools/ide/lib/default-layout";

const CONFIGS_STORAGE_KEY = "retro-asm-ide:layout-configs";

/**
 * Where each hidden panel group came from.
 *
 * Versioned with the layout itself: it names panels and tabsets, so a record
 * written by another build describes a layout this one does not have.
 */
const STASH_STORAGE_KEY = `retro-asm-ide:layout-stash:v${LAYOUT_VERSION}`;

/** One panel, remembered well enough to put it back roughly where it was. */
interface StashedPanel {
  id: string;
  /** The tabset it lived in. Gone by the time it is restored? Falls back to the first. */
  tabsetId: string;
  /** Its position within that tabset. */
  index: number;
  /** Whether it was the selected tab, so restoring does not silently change focus. */
  selected: boolean;
}

/**
 * A hidden panel group.
 *
 * Two layout snapshots and a panel list, because putting a group back exactly
 * where it was cannot be done panel by panel: flexlayout removes a tabset when
 * its last tab goes, so a Debug-only tabset does not exist any more by the time
 * the group is shown again, and its id is unusable.
 *
 * So the common case — hide, then show with nothing else touched in between —
 * simply restores `before` wholesale. `after` is what the layout looked like
 * immediately after hiding; if the live layout still matches it, nothing else
 * has happened and the snapshot is safe to reinstate. If it does not match, the
 * user has moved something since and `panels` drives a per-panel restore that
 * keeps their changes.
 */
interface StashedGroup {
  before: IJsonModel;
  after: IJsonModel;
  panels: StashedPanel[];
}

/** Hidden groups, keyed by group name. */
type PanelStash = Record<string, StashedGroup>;

/**
 * Group names. Exported because the toolbar shows and hides these same groups
 * when switching editor mode, and it has to use the same key or it would be
 * writing to a second, unrelated stash.
 */
export const GROUP_DEBUG = "debug";
export const GROUP_EMULATOR = "emulator";
export const GROUP_ASSEMBLY = "assembly";
export const GROUP_BASIC = "basic";

function isStashedPanel(v: unknown): v is StashedPanel {
  return (
    isRecord(v) &&
    typeof v.id === "string" &&
    typeof v.tabsetId === "string" &&
    typeof v.index === "number" &&
    typeof v.selected === "boolean"
  );
}

function isStashedGroup(v: unknown): v is StashedGroup {
  return (
    isRecord(v) &&
    isRecord(v.before) &&
    isRecord(v.after) &&
    Array.isArray(v.panels) &&
    v.panels.every(isStashedPanel)
  );
}

function isPanelStash(v: unknown): v is PanelStash {
  return isRecord(v) && Object.values(v).every(isStashedGroup);
}

function loadStash(): PanelStash {
  return readJson(STASH_STORAGE_KEY, isPanelStash) ?? {};
}

function persistStash(stash: PanelStash) {
  try {
    localStorage.setItem(STASH_STORAGE_KEY, JSON.stringify(stash));
  } catch (e) {
    reportStorageFailure(storageFailure(e), "your panel layout");
  }
}

interface SavedConfig {
  name: string;
  json: IJsonModel;
  /** LAYOUT_VERSION at save time; absent on configurations saved before it was stamped. */
  version?: number;
}

interface ConfigsStorage {
  configs: SavedConfig[];
  activeConfig: string | null;
}

function isSavedConfig(v: unknown): v is SavedConfig {
  return (
    isRecord(v) &&
    typeof v.name === "string" &&
    isRecord(v.json) &&
    (v.version === undefined || typeof v.version === "number")
  );
}

/**
 * A corrupt record becomes "no configurations"; the View menu maps over this unguarded.
 *
 * Read layout by layout, so one damaged entry does not cost the others. The
 * active name is kept only when the layout it names was read.
 */
function loadConfigsFromStorage(): ConfigsStorage {
  let active: unknown = null;
  const stored = readJsonList(CONFIGS_STORAGE_KEY, isSavedConfig, (record) => {
    if (!isRecord(record)) return null;
    active = record.activeConfig;
    return record.configs;
  });
  reportDiscarded(stored, "saved layout", "saved layouts");

  const activeConfig = stored.items.some((config) => config.name === active) ? (active as string) : null;
  return { configs: stored.items, activeConfig };
}

function persistConfigs(data: ConfigsStorage) {
  try {
    localStorage.setItem(CONFIGS_STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    reportStorageFailure(storageFailure(e), "your saved layouts");
  }
}

/** The key carries LAYOUT_VERSION, so a layout is only ever read by the version that wrote it. */
function writeLayout(model: Model) {
  try {
    localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(model.toJson()));
  } catch (e) {
    reportStorageFailure(storageFailure(e), "your panel layout");
  }
}

/**
 * Other versions' layouts are left where they are: pruning them is what made two tabs on
 * different builds discard each other's layout on every save, and a rollback lost its own.
 */
function createModel(): Model {
  try {
    const saved = localStorage.getItem(LAYOUT_STORAGE_KEY);
    if (saved) return Model.fromJson(JSON.parse(saved));
  } catch {
    // Corrupted or incompatible layout — fall back to default
  }
  return Model.fromJson(defaultLayoutJson);
}

/** An explicit reset is the one place other versions' layouts and the old stamp are dropped. */
function removeOtherLayoutVersions(): void {
  try {
    const stale = Object.keys(localStorage).filter(
      (k) => k !== LAYOUT_STORAGE_KEY && /^retro-asm-ide:layout(-version|:v\d+)?$/.test(k),
    );
    for (const k of stale) localStorage.removeItem(k);
  } catch {
    // Nothing stored, nothing to drop.
  }
}

interface LayoutState {
  model: Model;
  /**
   * Counts the changes made to `model`. The model is changed in place, so it
   * is the same object before and after; this is what tells a reader of it
   * that there is something new to read.
   */
  revision: number;
  configs: SavedConfig[];
  activeConfigName: string | null;
  /** Panel groups that are currently hidden, and where their panels were. */
  stash: PanelStash;
  saveLayout: () => void;
  resetLayout: () => void;
  toggleDebugPanels: () => void;
  toggleEmulatorPanels: () => void;
  toggleAssemblyPanels: () => void;
  toggleBasicPanels: () => void;
  /** Show a group without hiding it when it is already up. */
  showPanelGroup: (groupKey: string, panelIds: readonly string[]) => void;
  /** Hide a group, remembering what was open so showing it restores just that. */
  hidePanelGroup: (groupKey: string, panelIds: readonly string[]) => void;
  /** Bring a panel to the front of whichever tabset holds it. */
  selectPanel: (componentId: string) => void;
  addPanel: (componentId: string, targetTabsetId?: string, index?: number) => void;
  getVisiblePanelIds: () => string[];
  getHiddenPanels: () => string[];
  /** False, with a toast, for the name that means the built-in layout. */
  saveConfigAs: (name: string) => boolean;
  loadConfig: (name: string) => void;
  deleteConfig: (name: string) => void;
}



/**
 * Where a panel currently sits, so it can be put back there.
 *
 * Returns null for a panel that is not in the layout at all.
 */
function locatePanel(model: Model, id: string): StashedPanel | null {
  const node = model.getNodeById(id);
  if (!node) return null;
  const parent = node.getParent();
  if (!parent) return null;
  const siblings = parent.getChildren();
  return {
    id,
    tabsetId: parent.getId(),
    index: Math.max(0, siblings.findIndex((child) => child.getId() === id)),
    // Only a tabset has a selected tab; a panel docked in a border does not.
    selected: parent instanceof TabSetNode ? parent.getSelectedNode()?.getId() === id : false,
  };
}

/**
 * Hide a panel group, remembering what was open and what the layout looked like.
 *
 * Hiding used to be a plain delete, and showing re-added every panel the group
 * defines. Debug defines thirteen; a typical layout has seven of them open, so
 * one off/on round trip conjured six panels the user had closed. And because
 * `addPanel` drops everything into the first tabset it finds, they all landed
 * together — after one round trip of each toggle the whole workspace collapsed
 * into a single tabset with the editor and emulator buried in an overflow menu,
 * recoverable only through View - Reset Layout.
 */
function hidePanelGroupFn(
  groupKey: string,
  panelIds: readonly string[],
  get: () => LayoutState,
  set: (partial: Partial<LayoutState>) => void,
) {
  const { model, stash, saveLayout } = get();
  const panels = panelIds
    .map((id) => locatePanel(model, id))
    .filter((entry): entry is StashedPanel => entry !== null);

  if (panels.length === 0) return;

  const before = model.toJson() as IJsonModel;
  for (const entry of panels) {
    model.doAction(Actions.deleteTab(entry.id));
  }
  const after = model.toJson() as IJsonModel;

  const updated = { ...stash, [groupKey]: { before, after, panels } };
  set({ stash: updated });
  persistStash(updated);
  saveLayout();
}

/**
 * Show a panel group again.
 *
 * Three paths, most exact first: reinstate the snapshot when the layout has not
 * been touched since hiding; otherwise put the remembered panels back one at a
 * time, keeping whatever the user has since rearranged; and failing both, add
 * the group's full list, which is all a first-ever "show" can do.
 */
function showPanelGroupFn(
  groupKey: string,
  panelIds: readonly string[],
  get: () => LayoutState,
  set: (partial: Partial<LayoutState>) => void,
) {
  const { model, stash, addPanel, saveLayout } = get();
  const group = stash[groupKey];

  if (group === undefined) {
    for (const id of panelIds) {
      if (!model.getNodeById(id)) addPanel(id);
    }
    saveLayout();
    return;
  }

  const untouched = JSON.stringify(model.toJson()) === JSON.stringify(group.after);

  if (untouched) {
    const restored = Model.fromJson(group.before);
    set({ model: restored });
    writeLayout(restored);
  } else {
    for (const entry of group.panels) {
      if (!model.getNodeById(entry.id)) {
        addPanel(entry.id, entry.tabsetId, entry.index);
      }
    }
    // Selection last: adding a tab selects it, so doing this inside the loop
    // would leave whichever panel was added last on top.
    for (const entry of group.panels) {
      if (entry.selected && model.getNodeById(entry.id)) {
        model.doAction(Actions.selectTab(entry.id));
      }
    }
    saveLayout();
  }

  const updated = { ...stash };
  delete updated[groupKey];
  set({ stash: updated });
  persistStash(updated);
}

/** Toggle visibility of a panel group (show all / hide all) */
function togglePanelGroupFn(
  groupKey: string,
  panelIds: readonly string[],
  get: () => LayoutState,
  set: (partial: Partial<LayoutState>) => void,
) {
  const visible = get().getVisiblePanelIds();
  const anyVisible = panelIds.some((id) => visible.includes(id));

  if (anyVisible) {
    hidePanelGroupFn(groupKey, panelIds, get, set);
  } else {
    showPanelGroupFn(groupKey, panelIds, get, set);
  }
}

/**
 * "Default" is not a layout that can be saved: loading that name resets the
 * layout, so one stored under it could never be loaded.
 */
export function isReservedLayoutName(name: string): boolean {
  return name.trim().toLowerCase() === "default";
}

export const useLayoutStore = create<LayoutState>((set, get) => {
  const togglePanelGroup = (groupKey: string, panelIds: readonly string[]) =>
    togglePanelGroupFn(groupKey, panelIds, get, set);

  return ({
  // Deliberately the defaults, not what is in localStorage — see hydrateLayoutStore().
  model: Model.fromJson(defaultLayoutJson),
  configs: [],
  activeConfigName: null,
  stash: {},
  revision: 0,

  // Every action that changes the model ends here.
  saveLayout: () => {
    const { model } = get();
    writeLayout(model);
    set((state) => ({ revision: state.revision + 1 }));
  },

  resetLayout: () => {
    const model = Model.fromJson(defaultLayoutJson);
    // The stash describes panels in the layout being thrown away, so it goes
    // with it — otherwise a later "show" would restore into tabsets that the
    // default layout does not have.
    set({ model, activeConfigName: null, stash: {} });
    writeLayout(model);
    persistStash({});
    removeOtherLayoutVersions();
    const { configs } = get();
    persistConfigs({ configs, activeConfig: null });
  },

  toggleDebugPanels: () => togglePanelGroup(GROUP_DEBUG, DEBUG_PANEL_IDS),
  toggleEmulatorPanels: () => togglePanelGroup(GROUP_EMULATOR, EMULATOR_PANEL_IDS),
  toggleAssemblyPanels: () => togglePanelGroup(GROUP_ASSEMBLY, ASSEMBLY_PANEL_IDS),
  toggleBasicPanels: () => togglePanelGroup(GROUP_BASIC, BASIC_PANEL_IDS),

  showPanelGroup: (groupKey, panelIds) => showPanelGroupFn(groupKey, panelIds, get, set),
  hidePanelGroup: (groupKey, panelIds) => hidePanelGroupFn(groupKey, panelIds, get, set),

  selectPanel: (componentId: string) => {
    const { model, saveLayout } = get();
    if (!model.getNodeById(componentId)) return;
    model.doAction(Actions.selectTab(componentId));
    saveLayout();
  },

  addPanel: (componentId: string, requestedTabsetId?: string, index?: number) => {
    const { model, saveLayout } = get();
    if (model.getNodeById(componentId)) return; // already visible

    const label = PANEL_LABELS[componentId] ?? panelLabel(componentId) ?? componentId;

    // Prefer the tabset the caller asked for — that is how a restored panel gets
    // back to where it was rather than piling into whichever tabset comes first.
    let targetTabsetId: string | null = null;
    if (requestedTabsetId) {
      const requested = model.getNodeById(requestedTabsetId);
      if (requested && requested.getType() === "tabset") targetTabsetId = requestedTabsetId;
    }

    // Fall back to the first tabset: either no tabset was named, or the one that
    // was has since been removed from the layout.
    if (!targetTabsetId) {
      model.visitNodes((node) => {
        if (!targetTabsetId && node.getType() === "tabset") {
          targetTabsetId = node.getId();
        }
      });
    }

    if (targetTabsetId) {
      model.doAction(
        Actions.addNode(
          {
            type: "tab",
            name: label,
            component: componentId,
            id: componentId,
          },
          targetTabsetId,
          DockLocation.CENTER,
          index ?? -1
        )
      );
    }
    saveLayout();
  },

  getVisiblePanelIds: () => {
    const { model } = get();
    const ids: string[] = [];
    model.visitNodes((node) => {
      if (node.getType() === "tab") {
        ids.push(node.getId());
      }
    });
    return ids;
  },

  getHiddenPanels: () => {
    const visible = get().getVisiblePanelIds();
    return ALL_PANEL_IDS.filter((id) => !visible.includes(id));
  },

  saveConfigAs: (name: string) => {
    if (isReservedLayoutName(name)) {
      useToastStore.getState().addToast('"Default" is the built-in layout. Save yours under another name.', "error");
      return false;
    }
    const { model, configs } = get();
    const json = model.toJson() as IJsonModel;
    const updated = configs.filter((c) => c.name !== name);
    updated.push({ name, json, version: LAYOUT_VERSION });
    set({ configs: updated, activeConfigName: name });
    persistConfigs({ configs: updated, activeConfig: name });
    return true;
  },

  loadConfig: (name: string) => {
    if (name === "Default") {
      get().resetLayout();
      return;
    }
    const { configs } = get();
    const cfg = configs.find((c) => c.name === name);
    if (!cfg) return;
    // A configuration stamped with another version names panels this build may not have;
    // one saved before stamping is given the benefit of the doubt.
    if (cfg.version !== undefined && cfg.version !== LAYOUT_VERSION) {
      useToastStore
        .getState()
        .addToast(`Layout "${name}" was saved by another version of the app and cannot be loaded.`, "error");
      return;
    }
    let model: Model;
    try {
      model = Model.fromJson(cfg.json);
    } catch {
      useToastStore.getState().addToast(`Layout "${name}" is damaged and cannot be loaded.`, "error");
      return;
    }
    // Same reasoning as resetLayout: the stash belongs to the layout it was
    // taken from, not to the one being loaded.
    set({ model, activeConfigName: name, stash: {} });
    // Persist it as the current layout too, or it is gone on the very next reload.
    writeLayout(model);
    persistStash({});
    persistConfigs({ configs, activeConfig: name });
  },

  deleteConfig: (name: string) => {
    const { configs, activeConfigName } = get();
    const updated = configs.filter((c) => c.name !== name);
    const newActive = activeConfigName === name ? null : activeConfigName;
    set({ configs: updated, activeConfigName: newActive });
    persistConfigs({ configs: updated, activeConfig: newActive });
  },
})});

let hydrated = false;

/**
 * Load the saved layout and saved configurations out of localStorage.
 *
 * Called explicitly by DockableLayout, which is a browser-only module. This used to happen
 * at THIS module's scope, which meant merely importing the store touched localStorage — so
 * the store could not be reset between tests without first deciding what the browser had
 * stored, and the DOM test helper had to leave it out of its snapshot entirely.
 */
export function hydrateLayoutStore(): void {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  const stored = loadConfigsFromStorage();
  useLayoutStore.setState({
    model: createModel(),
    configs: stored.configs,
    activeConfigName: stored.activeConfig,
    // Read back too, or a hidden group forgets what was open the moment the page
    // reloads and showing it again conjures every panel the group defines.
    stash: loadStash(),
  });
}

/** Test seam: let a test hydrate again after seeding different localStorage contents. */
export function resetLayoutHydration(): void {
  hydrated = false;
}
