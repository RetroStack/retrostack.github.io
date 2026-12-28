"use client";

import { useEffect, useRef } from "react";
import { useCopyFeedback } from "@/core/hooks/useCopyFeedback";
import { AnnotationIndex, AttachedAnnotations } from "@/tools/schematics/components/viewer/AnnotationsPanel";
import { SelectionSection } from "@/tools/schematics/components/viewer/SelectionSection";
import { useAnnotations } from "@/tools/schematics/hooks/useAnnotations";
import { itemKey, useSelectionReports } from "@/tools/schematics/hooks/useSelectionReports";
import { useViewer } from "@/tools/schematics/hooks/useViewer";
import { reportLines } from "@/tools/schematics/lib/import/reportSummary";
import type { LoadedProject } from "@/tools/schematics/lib/viewer/loadProject";
import { netReportTsv } from "@/tools/schematics/lib/viewer/netReport";

const BUTTON = "rounded border border-retro-grid px-2 py-0.5 text-xs text-text-secondary hover:bg-retro-grid/30 hover:text-text-primary";

/**
 * What the import skipped, and where the schematic and the board disagree: the lines the import
 * page shows once, kept where the project is read. Nothing where the import had nothing to say.
 */
function ImportNotes({ loaded }: { loaded: LoadedProject }) {
  const lines = loaded.importReport ? reportLines(loaded.importReport) : [];
  if (lines.length === 0) return null;
  return (
    <details className="border-t border-retro-grid/50 px-3 py-2 text-xs">
      <summary className="cursor-pointer text-text-secondary">Import notes ({lines.length})</summary>
      <ul className="mt-2 list-inside list-disc space-y-1 text-retro-amber-text">
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </details>
  );
}

/** Every pin of each selected net or device, with where each one lands on the board. */
export function Inspector({ loaded }: { loaded: LoadedProject }) {
  const { reports } = useSelectionReports(loaded);
  const { resolve, attached } = useAnnotations(loaded);
  const locate = useViewer((state) => state.locate);
  const showSheet = useViewer((state) => state.showSheet);
  const focus = useViewer((state) => state.focus);
  const { state: copyState, copy: copyTables } = useCopyFeedback();
  const tables = useRef<HTMLDivElement>(null);
  // Each pin shown brings its row into view; where several sections list it, the first.
  useEffect(() => {
    tables.current?.querySelector('tr[aria-current="true"]')?.scrollIntoView({ block: "nearest" });
  }, [focus?.id]);
  if (reports.length === 0) {
    return (
      <div className="h-full overflow-auto">
        <p className="p-3 text-xs text-text-muted">
          Click a pin, wire, label, pad or track to list every pin on its net, or a symbol or footprint for its device. Shift+click adds to the selection, Ctrl+click (Cmd+click on a Mac) toggles.
        </p>
        <ImportNotes loaded={loaded} />
        <AnnotationIndex loaded={loaded} resolve={resolve} />
      </div>
    );
  }
  const copy = () => void copyTables(netReportTsv(loaded, reports.map(({ report }) => report)));
  return (
    <section aria-label="Net inspector" className="flex h-full flex-col lg:flex-row">
      <div ref={tables} className="min-w-0 flex-1 overflow-auto">
        <div className="sticky top-0 z-10 flex items-center gap-2 border-b border-retro-grid/50 bg-retro-dark px-3 py-1 text-xs text-text-muted">
          <span className="flex-1">{reports.length === 1 ? "1 item selected" : `${reports.length} items selected`}</span>
          <button type="button" onClick={copy} title="Copy the tables as tab-separated text" className={BUTTON}>
            {copyState === "copied" ? "Copied" : copyState === "failed" ? "Copy failed" : "Copy"}
          </button>
          {/* Said as well as shown: a button whose words change under the focus is not read out again. */}
          <span role="status" className="sr-only">
            {copyState === "copied" ? "The tables were copied." : copyState === "failed" ? "The tables could not be copied." : ""}
          </span>
          <button type="button" onClick={() => window.print()} className={BUTTON}>
            Print
          </button>
        </div>
        {reports.map(({ item, report }) => (
          <div key={itemKey(item)} className="border-b border-retro-grid/50">
            <SelectionSection loaded={loaded} item={item} report={report} onShowSheet={showSheet} onLocate={(row) => locate({ ref: row.ref, pin: row.pin, sheet: row.sheet, symbol: row.symbol })} marked={focus} />
          </div>
        ))}
      </div>
      {attached.length > 0 && (
        <aside className="max-h-[50%] shrink-0 overflow-auto border-t border-retro-grid/50 lg:max-h-none lg:w-[26rem] lg:border-t-0 lg:border-l">
          <AttachedAnnotations loaded={loaded} attached={attached} resolve={resolve} />
        </aside>
      )}
    </section>
  );
}
