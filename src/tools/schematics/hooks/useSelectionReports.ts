import { useMemo } from "react";
import { useViewer } from "@/tools/schematics/hooks/useViewer";
import type { LoadedProject } from "@/tools/schematics/lib/viewer/loadProject";
import { buildDeviceReport, buildNetReport, unitCounts, type NetReport } from "@/tools/schematics/lib/viewer/netReport";
import type { SelectedItem } from "@/tools/schematics/lib/viewer/selection";

/** A stable key for a selected item. */
export const itemKey = (item: SelectedItem) => (item.kind === "net" ? `${item.side}:${item.net}` : `device:${item.ref}`);

/** The selection and a report for each selected item, in pick order. */
export function useSelectionReports(loaded: LoadedProject) {
  const selection = useViewer((state) => state.selection);
  const units = useMemo(() => unitCounts(loaded), [loaded]);
  const reports = useMemo(
    () =>
      selection.items.map((item): { item: SelectedItem; report: NetReport } => ({
        item,
        report: item.kind === "net" ? buildNetReport(loaded, item, units) : buildDeviceReport(loaded, item.ref, units),
      })),
    [loaded, selection, units],
  );
  return { selection, reports };
}
