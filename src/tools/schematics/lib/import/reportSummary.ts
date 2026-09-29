import type { ImportReportFile } from "@/tools/schematics/lib/kicad/bundle/bundleFormat";
import { countOf } from "@/tools/schematics/lib/library/projectItems";

/** Up to eight names, then how many more. */
const list = (names: string[]) => (names.length > 8 ? `${names.slice(0, 8).join(", ")} and ${names.length - 8} more` : names.join(", "));

/** "1 part has", "3 parts have". */
const subject = (count: number, noun: string, singular: string, plural: string) => `${countOf(count, noun)} ${count === 1 ? singular : plural}`;

/**
 * What an import found worth telling the user, a line each: warnings, sheets that could not be
 * followed, where the schematic and the board disagree, and what was not drawn. Empty when the
 * import had nothing to say.
 */
export function reportLines(report: ImportReportFile): string[] {
  const lines = [...report.warnings, ...report.hierarchy.map((issue) => issue.message)];
  const refs = (kind: "missing-footprint" | "extra-footprint") => report.crossref.flatMap((issue) => (issue.kind === kind ? [issue.ref] : []));
  const missing = refs("missing-footprint");
  if (missing.length > 0) lines.push(`${subject(missing.length, "part", "has", "have")} no footprint on the board: ${list(missing)}`);
  const extra = refs("extra-footprint");
  if (extra.length > 0) lines.push(`${subject(extra.length, "footprint", "is", "are")} not in the schematic: ${list(extra)}`);
  const pads = report.crossref.flatMap((issue) => (issue.kind === "missing-pad" ? [`${issue.ref}:${issue.pin}`] : []));
  if (pads.length > 0) lines.push(`${subject(pads.length, "pin", "has", "have")} no pad on the board: ${list(pads)}`);
  const splits = report.crossref.filter((issue) => issue.kind === "split").length;
  if (splits > 0) lines.push(`${subject(splits, "schematic net", "is", "are")} split across board nets; selecting one in the viewer shows where`);
  const merges = report.crossref.filter((issue) => issue.kind === "merge").length;
  if (merges > 0) lines.push(`${subject(merges, "board net", "joins", "join")} schematic nets; selecting one in the viewer shows where`);
  for (const [file, tokens] of Object.entries(report.skipped)) {
    lines.push(`Not drawn from ${file}: ${Object.entries(tokens).map(([token, count]) => `${token} ×${count}`).join(", ")}`);
  }
  return lines;
}
