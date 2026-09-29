import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { ViewerStoreContext } from "@/tools/schematics/hooks/useViewer";
import { buildDeviceIndex } from "@/tools/schematics/lib/viewer/devices";
import type { LoadedProject } from "@/tools/schematics/lib/viewer/loadProject";
import { createViewerStore, type LinkableState, type ViewerStore } from "@/tools/schematics/lib/viewer/viewerStore";
import { loadMini } from "@/tools/schematics/lib/viewer/__tests__/miniProject";

/** A board with one net: enough for the mini project to open a PCB pane. */
export const MINI_BOARD = `(kicad_pcb (version 20240108) (generator "pcbnew") (net 0 "") (net 1 "GND"))`;

/** The mini fixture project as the viewer loads it, optionally with a board. */
export const loadMiniProject = (withBoard = false) => loadMini(withBoard ? { "mini.kicad_pcb": MINI_BOARD } : {});

/** A project view's store, as the viewer page creates it. */
export function storeFor(loaded: LoadedProject, initial?: Partial<LinkableState>): ViewerStore {
  return createViewerStore({ instances: loaded.project.instances, netlist: loaded.netlist, crossRef: loaded.crossRef, devices: buildDeviceIndex(loaded), initial });
}

/** Renders inside a project view, as every viewer component is. */
export function renderInView(ui: ReactElement, store: ViewerStore) {
  return render(<ViewerStoreContext value={store}>{ui}</ViewerStoreContext>);
}
