"use client";

import { SelectionSection } from "@/tools/schematics/components/viewer/SelectionSection";
import { itemKey, useSelectionReports } from "@/tools/schematics/hooks/useSelectionReports";
import type { LoadedProject } from "@/tools/schematics/lib/viewer/loadProject";

/** The selected nets' and devices' pins as printed pages; only shown when printing. */
export function PrintReport({ loaded, title }: { loaded: LoadedProject; title: string }) {
  const { reports } = useSelectionReports(loaded);
  if (reports.length === 0) return null;
  const { source } = loaded.project;
  return (
    <section className="hidden bg-white p-4 font-sans text-black print:block">
      <h1 className="text-base font-semibold">{title}</h1>
      <p className="mb-3 text-xs text-neutral-600">{source.kind === "git" ? `${source.repository} @ ${source.commit.slice(0, 12)} · ${source.path}` : source.name}</p>
      {reports.map(({ item, report }) => (
        <div key={itemKey(item)} className="mb-4 break-inside-avoid-page">
          <SelectionSection loaded={loaded} item={item} report={report} />
        </div>
      ))}
    </section>
  );
}
