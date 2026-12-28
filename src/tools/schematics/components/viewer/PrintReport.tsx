"use client";

import { SelectionSection } from "@/tools/schematics/components/viewer/SelectionSection";
import { itemKey, useSelectionReports } from "@/tools/schematics/hooks/useSelectionReports";
import type { LoadedProject } from "@/tools/schematics/lib/viewer/loadProject";
import { sourceLine } from "@/tools/schematics/lib/viewer/summaries";

/** The selected nets' and devices' pins as printed pages, or what to select where nothing is; only shown when printing. */
export function PrintReport({ loaded, title }: { loaded: LoadedProject; title: string }) {
  const { reports } = useSelectionReports(loaded);
  // The report is all that prints. With nothing selected that was a blank page: it says whose page it is, and what to do.
  if (reports.length === 0) {
    return (
      <section className="hidden bg-white p-4 font-sans text-black print:block">
        <p className="text-base font-semibold">{title}</p>
        <p className="mt-2 text-sm">Nothing is selected. Select a net or a part to print its pins.</p>
      </section>
    );
  }
  return (
    <section className="hidden bg-white p-4 font-sans text-black print:block">
      <h1 className="text-base font-semibold">{title}</h1>
      <p className="mb-3 text-xs text-neutral-600">{sourceLine(loaded.project.source)}</p>
      {reports.map(({ item, report }) => (
        <div key={itemKey(item)} className="mb-4 break-inside-avoid-page">
          <SelectionSection loaded={loaded} item={item} report={report} />
        </div>
      ))}
    </section>
  );
}
