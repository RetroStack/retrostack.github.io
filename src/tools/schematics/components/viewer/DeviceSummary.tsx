import { Fragment } from "react";
import type { Device } from "@/tools/schematics/lib/viewer/devices";
import type { LoadedProject } from "@/tools/schematics/lib/viewer/loadProject";
import type { NetReport } from "@/tools/schematics/lib/viewer/netReport";
import { deviceSummary, sheetLabel } from "@/tools/schematics/lib/viewer/summaries";

/** A selected device: value, footprint, where its units sit, and what the board lacks. */
export function DeviceSummary({ loaded, reference, device, report, onShowSheet }: { loaded: LoadedProject; reference: string; device?: Device; report: NetReport; onShowSheet?: (path: string) => void }) {
  const { value, footprint, side, pins, sheets, flags, warning } = deviceSummary(loaded, reference, device, report);
  const muted = "text-text-muted print:text-neutral-600";
  return (
    <div className="space-y-1 text-xs">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className={muted}>Device</span>
        <span className="font-mono text-sm font-medium">{reference}</span>
        {value && <span>{value}</span>}
        <span className={muted}>
          {pins} {pins === 1 ? "pin" : "pins"}
        </span>
        {flags?.map((flag) => (
          <span key={flag} className="rounded border border-retro-grid px-1.5 text-text-secondary print:border-neutral-400 print:text-neutral-700">
            {flag}
          </span>
        ))}
      </div>
      {footprint && (
        <div>
          <span className={muted}>Footprint: </span>
          <span className="font-mono">{footprint}</span>
          {side && <span className={muted}> · {side}</span>}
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
                  {sheetLabel(instance)}
                </button>
              ) : (
                sheetLabel(instance)
              )}
            </Fragment>
          ))}
        </div>
      )}
      {warning && (
        <p role="status" className="rounded border border-retro-amber/40 bg-retro-amber/10 px-2 py-1 text-retro-amber-text print:bg-amber-50 print:text-amber-900">
          {warning}
        </p>
      )}
    </div>
  );
}
