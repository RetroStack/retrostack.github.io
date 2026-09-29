import { DeviceSummary } from "@/tools/schematics/components/viewer/DeviceSummary";
import { NetSummary } from "@/tools/schematics/components/viewer/NetSummary";
import { NetTable } from "@/tools/schematics/components/viewer/NetTable";
import { useViewer } from "@/tools/schematics/hooks/useViewer";
import type { LoadedProject } from "@/tools/schematics/lib/viewer/loadProject";
import type { NetReport, ReportRow } from "@/tools/schematics/lib/viewer/netReport";
import type { SelectedItem } from "@/tools/schematics/lib/viewer/selection";

/** One selected net or device: its summary and its pins, the `marked` one outlined. */
export function SelectionSection({ loaded, item, report, onShowSheet, onLocate, marked }: { loaded: LoadedProject; item: SelectedItem; report: NetReport; onShowSheet?: (path: string) => void; onLocate?: (row: ReportRow) => void; marked?: { ref: string; pin: string } }) {
  const devices = useViewer((state) => state.devices);
  return (
    <>
      <div className="px-3 py-2 print:px-0">
        {item.kind === "net" ? (
          <NetSummary loaded={loaded} item={item} report={report} onShowSheet={onShowSheet} />
        ) : (
          <DeviceSummary loaded={loaded} reference={item.ref} device={devices.byRef.get(item.ref)} report={report} onShowSheet={onShowSheet} />
        )}
      </div>
      <NetTable loaded={loaded} report={report} onLocate={onLocate} marked={marked} />
    </>
  );
}
