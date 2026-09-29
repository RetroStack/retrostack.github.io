import { Fragment } from "react";
import type { Device } from "@/tools/schematics/lib/viewer/devices";
import type { LoadedProject } from "@/tools/schematics/lib/viewer/loadProject";
import type { NetReport } from "@/tools/schematics/lib/viewer/netReport";

/** A selected device: value, footprint, where its units sit, and what the board lacks. */
export function DeviceSummary({ loaded, reference, device, report, onShowSheet }: { loaded: LoadedProject; reference: string; device?: Device; report: NetReport; onShowSheet?: (path: string) => void }) {
  const footprint = loaded.board?.footprints.find((fp) => fp.reference === reference);
  const instances = new Map(loaded.project.instances.map((instance) => [instance.path, instance]));
  const sheets = [...new Set(device?.units.map((unit) => unit.sheet))].flatMap((path) => instances.get(path) ?? []);
  const missingPads = report.issues.flatMap((issue) => (issue.kind === "missing-pad" ? [issue.pin] : []));
  const muted = "text-text-muted print:text-neutral-600";
  return (
    <div className="space-y-1 text-xs">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className={muted}>Device</span>
        <span className="font-mono text-sm font-medium">{reference}</span>
        {(device?.value ?? footprint?.value) && <span>{device?.value ?? footprint?.value}</span>}
        <span className={muted}>
          {report.rows.length} {report.rows.length === 1 ? "pin" : "pins"}
        </span>
      </div>
      {(device?.footprint || footprint) && (
        <div>
          <span className={muted}>Footprint: </span>
          <span className="font-mono">{footprint?.libId ?? device?.footprint}</span>
          {footprint && <span className={muted}> · {footprint.layer === "B.Cu" ? "back" : "front"}</span>}
        </div>
      )}
      {sheets.length > 0 && (
        <div>
          <span className={muted}>Sheets: </span>
          {sheets.map((instance, i) => (
            <Fragment key={instance.path}>
              {i > 0 && ", "}
              {onShowSheet ? (
                <button type="button" onClick={() => onShowSheet(instance.path)} className="text-retro-cyan hover:underline">
                  {instance.depth === 0 ? "Root" : instance.humanPath}
                </button>
              ) : instance.depth === 0 ? (
                "Root"
              ) : (
                instance.humanPath
              )}
            </Fragment>
          ))}
        </div>
      )}
      {loaded.board && (!footprint || !device || missingPads.length > 0) && (
        <p role="status" className="rounded border border-retro-amber/40 bg-retro-amber/10 px-2 py-1 text-retro-amber print:bg-amber-50 print:text-amber-900">
          {!device ? "Only the board has this part; the schematic does not." : !footprint ? "The board has no footprint for this part." : `The footprint has no pad for pin ${missingPads.join(", ")}.`}
        </p>
      )}
    </div>
  );
}
