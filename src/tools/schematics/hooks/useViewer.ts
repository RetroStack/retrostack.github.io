import { createContext, useContext } from "react";
import { useStore } from "zustand";
import type { ViewerState, ViewerStore } from "@/tools/schematics/lib/viewer/viewerStore";

export const ViewerStoreContext = createContext<ViewerStore | null>(null);

/** Selects from the store of the project view around the calling component. */
export function useViewer<T>(selector: (state: ViewerState) => T): T {
  const store = useContext(ViewerStoreContext);
  if (!store) throw new Error("useViewer is used outside a project view");
  return useStore(store, selector);
}
