import { Fragment } from "react";
import { NetName } from "@/tools/schematics/components/viewer/NetName";
import type { LoadedProject } from "@/tools/schematics/lib/viewer/loadProject";
import { netDisplayName, padNote, type NetReport, type ReportRow } from "@/tools/schematics/lib/viewer/netReport";
import { netTableLayout } from "@/tools/schematics/lib/viewer/summaries";

/** The pins of a net report; clicking a row locates the pin. The row of the `marked` pin is outlined. */
export function NetTable({ loaded, report, onLocate, marked }: { loaded: LoadedProject; report: NetReport; onLocate?: (row: ReportRow) => void; marked?: { ref: string; pin: string } }) {
  const { showNet, showBoard, sheetName, differs } = netTableLayout(loaded, report);
  const cell = "px-2 py-0.5 text-left align-top";
  return (
    <table className="w-full border-collapse text-xs tabular-nums">
      <thead className="sticky top-0 bg-retro-navy text-text-muted print:static print:bg-white print:text-black">
        <tr className="border-b border-retro-grid print:border-black">
          {showNet && <th className={cell}>Net</th>}
          <th className={cell}>Ref</th>
          <th className={cell}>Pin</th>
          <th className={cell}>Pin name</th>
          <th className={cell}>Type</th>
          <th className={cell}>Sheet</th>
          {showBoard && <th className={cell}>PCB net</th>}
        </tr>
      </thead>
      <tbody>
        {report.rows.map((row, i) => {
          const note = padNote(row.pcbNet);
          const current = marked?.ref === row.ref && marked.pin === row.pin;
          return (
            <tr
              key={`${row.ref}:${row.pin}:${i}`}
              onClick={onLocate && (() => onLocate(row))}
              title={onLocate && "Show this pin"}
              aria-current={current || undefined}
              // An outline rather than a background, so a row that differs keeps its colour; the scroll margin clears the inspector's sticky bar.
              className={`border-b border-retro-grid/50 print:border-neutral-300 ${onLocate ? "cursor-pointer hover:bg-retro-grid/30" : ""} ${differs.has(row) ? "bg-retro-amber/10 print:bg-amber-100" : ""} ${current ? "scroll-mt-8 outline -outline-offset-1 outline-retro-cyan" : ""}`}
            >
              {showNet && <td className={cell}>{row.net === undefined ? <span className="opacity-60">board only</span> : <NetName name={netDisplayName(loaded, row.net)} />}</td>}
              <td className={`${cell} font-mono`}>
                {onLocate ? (
                  // The row's click, for the keyboard: a table row takes no Tab and no Enter.
                  <button
                    type="button"
                    aria-label={`Show pin ${row.pin} of ${row.ref}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      onLocate(row);
                    }}
                    className="rounded text-left hover:underline focus-visible:outline focus-visible:outline-1 focus-visible:outline-retro-cyan"
                  >
                    {row.ref}
                  </button>
                ) : (
                  row.ref
                )}
                {row.unit && <span className="opacity-60">{row.unit}</span>}
              </td>
              <td className={`${cell} font-mono`}>{row.pin}</td>
              <td className={cell}>{row.pinName && <NetName name={row.pinName} />}</td>
              <td className={cell}>{row.pinType}</td>
              <td className={cell}>{sheetName(row)}</td>
              {showBoard && (
                <td className={cell}>
                  {note ? (
                    <span className="text-status-error print:text-red-700">{note}</span>
                  ) : (
                    <Fragment>
                      <NetName name={loaded.board?.nets[row.pcbNet!]?.name ?? ""} />
                      {differs.has(row) && <span className="ml-1 text-retro-amber-text print:text-amber-700">differs</span>}
                    </Fragment>
                  )}
                </td>
              )}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
