import { useMemo } from "react";
import { annotationsOnNets } from "@/tools/schematics/lib/annotations/attachedAnnotations";
import { createAnchorResolver } from "@/tools/schematics/lib/annotations/resolveAnchors";
import { useViewer } from "@/tools/schematics/hooks/useViewer";
import type { LoadedProject } from "@/tools/schematics/lib/viewer/loadProject";
import { selectedDevices, selectedNets } from "@/tools/schematics/lib/viewer/selection";

/** The anchor resolver for a project, and the annotations on the selected nets and devices. */
export function useAnnotations(loaded: LoadedProject) {
  const selection = useViewer((state) => state.selection);
  const resolve = useMemo(() => createAnchorResolver(loaded), [loaded]);
  const attached = useMemo(() => {
    const { sch, pcb } = selectedNets(selection);
    return annotationsOnNets(loaded.annotations, resolve, sch, pcb, selectedDevices(selection));
  }, [loaded.annotations, resolve, selection]);
  return { resolve, attached };
}
