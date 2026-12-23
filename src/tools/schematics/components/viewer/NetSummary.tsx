import { Fragment, type ReactNode } from "react";
import { NetName } from "@/tools/schematics/components/viewer/NetName";
import type { LoadedProject } from "@/tools/schematics/lib/viewer/loadProject";
import type { NetReport } from "@/tools/schematics/lib/viewer/netReport";
import type { NetItem } from "@/tools/schematics/lib/viewer/selection";
import { netSummary, sheetLabel } from "@/tools/schematics/lib/viewer/summaries";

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
  const { kind, title, pins, sheets, otherSide, otherNames, members, issues } = netSummary(loaded, item, report);
  return (
    <div className="space-y-1 text-xs">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-text-muted print:text-neutral-600">{kind}</span>
        <span className="text-sm font-medium">
          <NetName name={title} />
        </span>
        <span className="text-text-muted print:text-neutral-600">
          {pins} {pins === 1 ? "pin" : "pins"} · {sheets.length} {sheets.length === 1 ? "sheet" : "sheets"}
        </span>
      </div>
      {otherNames.some((name) => name !== title) && (
        <div>
          <span className="text-text-muted print:text-neutral-600">{otherSide}: </span>
          {list(otherNames.map((name, i) => <NetName key={i} name={name} />))}
        </div>
      )}
      {report.bus !== undefined && (
        <div>
          <span className="text-text-muted print:text-neutral-600">Members: </span>
          {list(members.map((name, i) => <NetName key={i} name={name} />))}
        </div>
      )}
      {sheets.length > 0 && (
        <div>
          <span className="text-text-muted print:text-neutral-600">Sheets: </span>
          {list(
            sheets.map((instance) =>
              onShowSheet ? (
                <button key={instance.path} type="button" onClick={() => onShowSheet(instance.path)} className="text-retro-cyan hover:underline">
                  {sheetLabel(instance)}
                </button>
              ) : (
                sheetLabel(instance)
              ),
            ),
          )}
        </div>
      )}
      {issues.map((issue, i) => (
        <p key={i} role="status" className="rounded border border-retro-amber/40 bg-retro-amber/10 px-2 py-1 text-retro-amber-text print:border-amber-700 print:bg-amber-50 print:text-amber-900">
          {issue.kind === "split" ? (
            <>
              The board splits schematic net <NetName name={issue.net} /> over {issue.parts.length} board nets:{" "}
              {list(
                issue.parts.map((part, j) => (
                  <Fragment key={j}>
                    {part.name === undefined ? "pads without a net" : <NetName name={part.name} />} ({part.pins})
                  </Fragment>
                )),
              )}
              . Pins marked “differs” are not on the first.
            </>
          ) : (
            <>
              The board joins {issue.nets.length} schematic nets on <NetName name={issue.net} />: {list(issue.nets.map((name, j) => <NetName key={j} name={name} />))}.
            </>
          )}
        </p>
      ))}
    </div>
  );
}
