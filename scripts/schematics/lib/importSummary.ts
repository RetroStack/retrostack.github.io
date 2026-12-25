import { formatCount } from "@/core/lib/utils/formatting";
import { entryHasBoard, type ImportReportFile, type ProjectIndexEntry } from "@/tools/schematics/lib/kicad/bundle/bundleFormat";
import { reportLines } from "@/tools/schematics/lib/import/reportSummary";
import { projectStatsLine } from "@/tools/schematics/lib/library/projectItems";

/**
 * What the importer prints under "Imported …": the project's size as its card
 * gives it, the lines the browser's import report shows, and what only the
 * command line reports (the annotations it checked, the anchors that no
 * longer fit). It printed the statistics by their keys ("3 schematicFiles")
 * and its own wording for the rest.
 */
export function importSummaryLines(entry: ProjectIndexEntry, report: ImportReportFile): string[] {
  const stats = projectStatsLine({ stats: entry.stats, hasBoard: entryHasBoard(entry) });
  const { annotations } = report;
  return [
    ...(stats ? [stats] : []),
    ...reportLines(report),
    ...(annotations ? [`${formatCount(annotations.items, "annotation")} checked`] : []),
    ...(annotations?.orphans ?? []).map((orphan) => `orphaned anchor: ${orphan.id}${orphan.channel ? ` ${orphan.channel}` : ""} → ${orphan.anchor}: ${orphan.reason}`),
  ].map((line) => `  ${line}`);
}
