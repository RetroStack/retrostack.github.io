import { create } from "zustand";
import { Model, Actions, DockLocation } from "flexlayout-react";
import type { IJsonModel } from "flexlayout-react";
import { reportStorageFailure } from "@/tools/ide/lib/storage-report";
import { storageFailure } from "@/tools/ide/lib/storage-result";
import { isRecord, readJson } from "@/tools/ide/lib/persistence";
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

function isConfigsStorage(v: unknown): v is ConfigsStorage {
  return (
    isRecord(v) &&
    Array.isArray(v.configs) &&
    v.configs.every(isSavedConfig) &&
    (v.activeConfig === null || typeof v.activeConfig === "string")
  );
}

/** A corrupt record becomes "no configurations"; the View menu maps over this unguarded. */
function loadConfigsFromStorage(): ConfigsStorage {
  return readJson(CONFIGS_STORAGE_KEY, isConfigsStorage) ?? { configs: [], activeConfig: null };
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
  configs: SavedConfig[];
  activeConfigName: string | null;
  saveLayout: () => void;
  resetLayout: () => void;
  toggleDebugPanels: () => void;
  toggleEmulatorPanels: () => void;
  toggleAssemblyPanels: () => void;
  toggleBasicPanels: () => void;
  addPanel: (componentId: string) => void;
  getVisiblePanelIds: () => string[];
  getHiddenPanels: () => string[];
  saveConfigAs: (name: string) => void;
  loadConfig: (name: string) => void;
  deleteConfig: (name: string) => void;
}



/** Toggle visibility of a panel group (show all / hide all) */
function togglePanelGroupFn(panelIds: readonly string[], get: () => LayoutState) {
  const { model, getVisiblePanelIds, addPanel, saveLayout } = get();
  const visible = getVisiblePanelIds();
  const anyVisible = panelIds.some((id) => visible.includes(id));

  if (anyVisible) {
    for (const id of panelIds) {
      const node = model.getNodeById(id);
      if (node) {
        model.doAction(Actions.deleteTab(id));
      }
    }
  } else {
    for (const id of panelIds) {
      if (!model.getNodeById(id)) {
        addPanel(id);
      }
    }
  }
  saveLayout();
}

export const useLayoutStore = create<LayoutState>((set, get) => {
  const togglePanelGroup = (panelIds: readonly string[]) => togglePanelGroupFn(panelIds, get);

  return ({
  // Deliberately the defaults, not what is in localStorage — see hydrateLayoutStore().
  model: Model.fromJson(defaultLayoutJson),
  configs: [],
  activeConfigName: null,

  saveLayout: () => {
    const { model } = get();
    writeLayout(model);
  },

  resetLayout: () => {
    const model = Model.fromJson(defaultLayoutJson);
    set({ model, activeConfigName: null });
    writeLayout(model);
    removeOtherLayoutVersions();
    const { configs } = get();
    persistConfigs({ configs, activeConfig: null });
  },

  toggleDebugPanels: () => togglePanelGroup(DEBUG_PANEL_IDS),
  toggleEmulatorPanels: () => togglePanelGroup(EMULATOR_PANEL_IDS),
  toggleAssemblyPanels: () => togglePanelGroup(ASSEMBLY_PANEL_IDS),
  toggleBasicPanels: () => togglePanelGroup(BASIC_PANEL_IDS),

  addPanel: (componentId: string) => {
    const { model, saveLayout } = get();
    if (model.getNodeById(componentId)) return; // already visible

    const label = PANEL_LABELS[componentId] ?? panelLabel(componentId) ?? componentId;

    // Find the first tabset to add to
    let targetTabsetId: string | null = null;
    model.visitNodes((node) => {
      if (!targetTabsetId && node.getType() === "tabset") {
        targetTabsetId = node.getId();
      }
    });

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
          -1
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
    const { model, configs } = get();
    const json = model.toJson() as IJsonModel;
    const updated = configs.filter((c) => c.name !== name);
    updated.push({ name, json, version: LAYOUT_VERSION });
    set({ configs: updated, activeConfigName: name });
    persistConfigs({ configs: updated, activeConfig: name });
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
    set({ model, activeConfigName: name });
    // Persist it as the current layout too, or it is gone on the very next reload.
    writeLayout(model);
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
  });
}

/** Test seam: let a test hydrate again after seeding different localStorage contents. */
export function resetLayoutHydration(): void {
  hydrated = false;
}
