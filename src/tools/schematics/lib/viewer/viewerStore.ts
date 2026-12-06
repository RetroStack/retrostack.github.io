import { createStore, type StoreApi } from "zustand/vanilla";
import type { SheetInstance } from "@/tools/schematics/lib/kicad/schematic/sheetHierarchy";
import type { BoardSide } from "@/tools/schematics/lib/render/board/boardStyle";
import { pinPlacement, type DeviceIndex } from "@/tools/schematics/lib/viewer/devices";
import type { PartMarks } from "@/tools/schematics/lib/viewer/partMarks";
import { applyPick, boardNetItem, EMPTY_SELECTION, schematicNetItem, type PickMode, type Selection, type SelectionContext, type SelectionOrigin, type Side } from "@/tools/schematics/lib/viewer/selection";
import { sheetForSelection } from "@/tools/schematics/lib/viewer/sheetNavigation";

export type PaneId = "schematic" | "board";

/** Side panels: the inspector below the views, the sheet tree and the layer list. */
export type PanelId = "inspector" | "sheets" | "layers";

/** A pin to bring into view: on its sheet in the schematic, as a pad on the board. */
export interface FocusTarget {
  ref: string;
  pin: string;
  /** Sheet instance path and placed symbol uuid, for a schematic pin. */
  sheet?: string;
  symbol?: string;
}

/** What a pane's zoom buttons do: zoom in or out a step, or fit the whole view. */
export type ZoomAction = "in" | "out" | "fit";

/** A zoom asked of a pane from outside its canvas, applied once by the pane's view. */
export interface ZoomRequest {
  /** Increases with every request, so asking for the same zoom again zooms again. */
  id: number;
  action: ZoomAction;
}

export interface FocusRequest extends FocusTarget {
  /** Increases with every request, so locating the same pin again still moves the views. */
  id: number;
  /** A view the pin was clicked in, which then stays put; "external" for search, links, notes and the inspector. */
  origin: SelectionOrigin;
}

export interface ViewerState {
  /** Which panes are open; at least one always is. */
  panes: Record<PaneId, boolean>;
  panels: Record<PanelId, boolean>;
  hasBoard: boolean;
  /** The schematic's devices, for picking symbols and following devices. */
  devices: DeviceIndex;
  /** KIID path of the schematic sheet instance on screen. */
  sheetPath: string;
  /**
   * Per pane: follow what is picked in the other view, as KiCad's "Center view on
   * cross-probed items" (the schematic also switches sheets).
   */
  followSelection: Record<PaneId, boolean>;
  /** Per pane: fit followed items to the view, as KiCad's "Zoom to fit cross-probed items". */
  zoomToFit: Record<PaneId, boolean>;
  boardSide: BoardSide;
  /** Board layers switched off in the layer panel. */
  hiddenLayers: ReadonlySet<string>;
  selection: Selection;
  /** The pin just clicked or located: the views bring it into view; any other selection change forgets it. */
  focus: FocusRequest | undefined;
  /** The latest zoom asked of each pane from outside it. */
  zoomRequests: Partial<Record<PaneId, ZoomRequest>>;
  /** Parts coloured by a diagnosis, such as a test harness's (`mark` in a link); not a selection. */
  marks: PartMarks;
  togglePane(pane: PaneId): void;
  togglePanel(panel: PanelId): void;
  /** Shows a sheet instance by its path; unknown paths are ignored. */
  showSheet(path: string): void;
  /** Enters the sheet drawn by a sheet symbol (by its uuid) on the sheet on screen. */
  enterSheet(sheetUuid: string): void;
  /** Shows the parent of the sheet on screen. */
  leaveSheet(): void;
  setFollowSelection(pane: PaneId, follow: boolean): void;
  setZoomToFit(pane: PaneId, zoom: boolean): void;
  /** Views the board from the other side. */
  flipBoard(): void;
  toggleLayer(layer: string): void;
  /**
   * Picks a net: a schematic net id (-1: nothing) or a board net index (0: nothing), in
   * the view `side` unless the pick comes from elsewhere (`origin` "external").
   */
  pickNet(side: Side, net: number, mode?: PickMode, origin?: SelectionOrigin): void;
  /**
   * Picks the net of a pin clicked in view `side`, as `pickNet` does, and shows that pin in the
   * other view as KiCad cross-probes: the schematic opens the pin's own sheet. A Ctrl-click that
   * unselects the net shows nothing.
   */
  pickPin(side: Side, net: number, target: FocusTarget, mode?: PickMode): void;
  /** Picks a device by reference, from its symbol or its footprint. */
  pickDevice(side: Side, ref: string, mode?: PickMode, origin?: SelectionOrigin): void;
  clearSelection(): void;
  /** Shows a pin's sheet and centres the pin in both views. */
  locate(target: FocusTarget): void;
  /** Zooms a pane as its zoom buttons do. */
  zoomPane(pane: PaneId, action: ZoomAction): void;
  /** Replaces every mark; an empty map clears them. */
  setMarks(marks: PartMarks): void;
}

export type ViewerStore = StoreApi<ViewerState>;

/** The part of the viewer state a link can carry. */
export type LinkableState = Pick<ViewerState, "sheetPath" | "selection" | "boardSide" | "hiddenLayers" | "panes" | "panels" | "followSelection" | "zoomToFit" | "marks">;

/**
 * Whether a pane brings the latest pick into view: always for picks from outside both
 * views (search, links, annotations), for the other view's picks when it follows.
 */
export function followsSelection(state: Pick<ViewerState, "followSelection">, pane: PaneId, origin: SelectionOrigin): boolean {
  return origin === "external" || (origin !== pane && state.followSelection[pane]);
}

/**
 * Whether and how a pane brings a focused pin into view: always, zoomed in to read it, when it
 * was shown from outside both views; when clicked in the other view, if the pane follows, zoomed
 * as its Zoom to fit says; never when clicked in the pane itself.
 */
export function focusMove(state: Pick<ViewerState, "followSelection" | "zoomToFit">, pane: PaneId, focus: FocusRequest): { zoom: boolean } | undefined {
  if (!followsSelection(state, pane, focus.origin)) return undefined;
  return { zoom: focus.origin === "external" || state.zoomToFit[pane] };
}

/** State shared by the panes of one project view. */
export function createViewerStore({
  instances,
  devices,
  initial = {},
  ...context
}: SelectionContext & { instances: SheetInstance[]; devices: DeviceIndex; initial?: Partial<LinkableState> }): ViewerStore {
  const hasBoard = context.crossRef !== undefined;
  const byPath = new Map(instances.map((instance) => [instance.path, instance]));
  // Never restart, so a view that remembers the last id it applied never skips a new request.
  let focusId = 0;
  let zoomId = 0;
  const select = (state: ViewerState, selection: Selection) => ({
    selection,
    sheetPath: followsSelection(state, "schematic", selection.origin) ? sheetForSelection(context.netlist, instances, devices, selection, state.sheetPath) : state.sheetPath,
  });
  return createStore<ViewerState>()((set) => ({
    panes: { schematic: true, board: hasBoard },
    panels: { inspector: true, sheets: true, layers: false },
    hasBoard,
    devices,
    sheetPath: instances[0]!.path,
    followSelection: { schematic: true, board: true },
    zoomToFit: { schematic: true, board: true },
    boardSide: "front",
    hiddenLayers: new Set(),
    selection: EMPTY_SELECTION,
    focus: undefined,
    zoomRequests: {},
    marks: new Map(),
    ...initial,
    // A link's selection opens the sheet that shows it, unless the link names a sheet.
    ...(initial.selection && initial.sheetPath === undefined && { sheetPath: sheetForSelection(context.netlist, instances, devices, initial.selection, instances[0]!.path) }),
    ...(initial.panes && { panes: { schematic: initial.panes.schematic || !(initial.panes.board && hasBoard), board: initial.panes.board && hasBoard } }),
    togglePane: (pane) =>
      set((state) => {
        if (pane === "board" && !state.hasBoard) return state;
        const panes = { ...state.panes, [pane]: !state.panes[pane] };
        return panes.schematic || panes.board ? { panes } : state;
      }),
    togglePanel: (panel) => set((state) => ({ panels: { ...state.panels, [panel]: !state.panels[panel] } })),
    showSheet: (path) => set((state) => (byPath.has(path) ? { sheetPath: path } : state)),
    enterSheet: (sheetUuid) => set((state) => (byPath.has(`${state.sheetPath}/${sheetUuid}`) ? { sheetPath: `${state.sheetPath}/${sheetUuid}` } : state)),
    leaveSheet: () => set((state) => ({ sheetPath: byPath.get(state.sheetPath)?.parentPath ?? state.sheetPath })),
    setFollowSelection: (pane, follow) => set((state) => ({ followSelection: { ...state.followSelection, [pane]: follow } })),
    setZoomToFit: (pane, zoom) => set((state) => ({ zoomToFit: { ...state.zoomToFit, [pane]: zoom } })),
    flipBoard: () => set((state) => ({ boardSide: state.boardSide === "front" ? "back" : "front" })),
    toggleLayer: (layer) =>
      set((state) => {
        const hiddenLayers = new Set(state.hiddenLayers);
        if (!hiddenLayers.delete(layer)) hiddenLayers.add(layer);
        return { hiddenLayers };
      }),
    pickNet: (side, net, mode = "replace", origin = side) =>
      set((state) => {
        const picked = side === "schematic" ? schematicNetItem(context, net) : boardNetItem(context, net);
        const selection = applyPick(state.selection, picked, mode, origin);
        return selection === state.selection ? state : { ...select(state, selection), focus: undefined };
      }),
    pickPin: (side, net, target, mode = "replace") =>
      set((state) => {
        const picked = side === "schematic" ? schematicNetItem(context, net) : boardNetItem(context, net);
        const selection = applyPick(state.selection, picked, mode, side);
        if (mode === "toggle" && selection.items.length < state.selection.items.length) return { ...select(state, selection), focus: undefined };
        const placement =
          target.sheet !== undefined && target.symbol !== undefined
            ? { sheet: target.sheet, symbol: target.symbol }
            : ((picked && pinPlacement(context.netlist, target.ref, target.pin, picked.sch)) ?? pinPlacement(context.netlist, target.ref, target.pin));
        // Shown even when the net was selected already, as the pin itself was asked for.
        const moved = selection === state.selection ? {} : select(state, selection);
        const pinSheet = placement && byPath.has(placement.sheet) && followsSelection(state, "schematic", side) ? { sheetPath: placement.sheet } : {};
        return { ...moved, ...pinSheet, focus: { ...target, ...placement, origin: side, id: ++focusId } };
      }),
    pickDevice: (side, ref, mode = "replace", origin = side) =>
      set((state) => {
        const selection = applyPick(state.selection, { kind: "device", side, ref }, mode, origin);
        return selection === state.selection ? state : { ...select(state, selection), focus: undefined };
      }),
    clearSelection: () => set((state) => ({ selection: applyPick(state.selection, undefined, "replace", state.selection.origin === "board" ? "board" : "schematic"), focus: undefined })),
    locate: (target) =>
      set((state) => ({
        sheetPath: target.sheet !== undefined && byPath.has(target.sheet) ? target.sheet : state.sheetPath,
        focus: { ...target, origin: "external", id: ++focusId },
      })),
    zoomPane: (pane, action) => set((state) => ({ zoomRequests: { ...state.zoomRequests, [pane]: { id: ++zoomId, action } } })),
    setMarks: (marks) => set({ marks }),
  }));
}
