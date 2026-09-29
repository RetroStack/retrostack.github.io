import { Fragment, type ReactNode } from "react";
import { NetName } from "@/tools/schematics/components/viewer/NetName";
import type { LoadedProject } from "@/tools/schematics/lib/viewer/loadProject";
import { netDisplayName, type NetReport } from "@/tools/schematics/lib/viewer/netReport";
import type { NetItem } from "@/tools/schematics/lib/viewer/selection";

function list(items: ReactNode[]): ReactNode {
  return items.map((item, i) => (
    <Fragment key={i}>
      {i > 0 && ", "}
      {item}
    </Fragment>
  ));
}

/** A selected net: its name, pin and sheet counts, the other view's names, and board differences. */
export function NetSummary({ loaded, item, report, onShowSheet }: { loaded: LoadedProject; item: NetItem; report: NetReport; onShowSheet?: (path: string) => void }) {
  const { netlist, board, project } = loaded;
  const boardName = (net: number) => board?.nets[net]?.name ?? "";
  const title = item.side === "board" ? boardName(item.net) : report.bus !== undefined ? netlist.nets[report.bus]!.name : netDisplayName(loaded, report.nets[0]!);
  const kind = item.side === "board" ? "Board net" : report.bus !== undefined ? "Bus" : "Net";
  const onSheets = new Set(item.sch.flatMap((id) => netlist.nets[id]?.sheets ?? []));
  const sheets = project.instances.filter((instance) => onSheets.has(instance.path));
  const otherNames = item.side === "board" ? report.nets.map((id) => netlist.nets[id]!.name) : report.bus === undefined ? item.pcb.map(boardName) : [];
  const pinsOn = (net: number, pcb: number) => report.rows.filter((row) => row.net === net && row.pcbNet === pcb).length;
  return (
    <div className="space-y-1 text-xs">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-text-muted print:text-neutral-600">{kind}</span>
        <span className="text-sm font-medium">
          <NetName name={title} />
        </span>
        <span className="text-text-muted print:text-neutral-600">
          {report.rows.length} {report.rows.length === 1 ? "pin" : "pins"} · {sheets.length} {sheets.length === 1 ? "sheet" : "sheets"}
        </span>
      </div>
      {otherNames.some((name) => name !== title) && (
        <div>
          <span className="text-text-muted print:text-neutral-600">{item.side === "board" ? "Schematic: " : "Board: "}</span>
          {list(otherNames.map((name, i) => <NetName key={i} name={name} />))}
        </div>
      )}
      {report.bus !== undefined && (
        <div>
          <span className="text-text-muted print:text-neutral-600">Members: </span>
          {list(report.nets.map((id) => <NetName key={id} name={netlist.nets[id]!.name} />))}
        </div>
      )}
      {sheets.length > 0 && (
        <div>
          <span className="text-text-muted print:text-neutral-600">Sheets: </span>
          {list(
            sheets.map((instance) => {
              const name = instance.depth === 0 ? "Root" : instance.humanPath;
              return onShowSheet ? (
                <button key={instance.path} type="button" onClick={() => onShowSheet(instance.path)} className="text-retro-cyan hover:underline">
                  {name}
                </button>
              ) : (
                name
              );
            }),
          )}
        </div>
      )}
      {report.issues.map((issue, i) => (
        <p key={i} role="status" className="rounded border border-retro-amber/40 bg-retro-amber/10 px-2 py-1 text-retro-amber print:border-amber-700 print:bg-amber-50 print:text-amber-900">
          {issue.kind === "split" ? (
            <>
              The board splits schematic net <NetName name={netlist.nets[issue.sch]!.name} /> over {issue.pcb.length} board nets:{" "}
              {list(issue.pcb.map((pcb) => (
                <Fragment key={pcb}>
                  {pcb === 0 ? "pads without a net" : <NetName name={boardName(pcb)} />} ({pinsOn(issue.sch, pcb)})
                </Fragment>
              )))}
              . Pins marked “differs” are not on the first.
            </>
          ) : issue.kind === "merge" ? (
            <>
              The board joins {issue.sch.length} schematic nets on <NetName name={boardName(issue.pcb)} />: {list(issue.sch.map((id) => <NetName key={id} name={netlist.nets[id]!.name} />))}.
            </>
          ) : null}
        </p>
      ))}
    </div>
  );
}
