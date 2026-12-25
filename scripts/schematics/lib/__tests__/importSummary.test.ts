/** @jest-environment node */
import type { ImportReportFile, ProjectIndexEntry } from "@/tools/schematics/lib/kicad/bundle/bundleFormat";
import { importSummaryLines } from "../importSummary";

const entry = (stats: Record<string, number>): ProjectIndexEntry => ({ id: "demo", name: "Demo", source: { kind: "directory", name: "demo" }, stats });
const report = (overrides: Partial<ImportReportFile> = {}): ImportReportFile => ({
  formatVersion: 1,
  kind: "import-report",
  warnings: [],
  skipped: {},
  hierarchy: [],
  crossref: [],
  ...overrides,
});

/*
 * The importer printed "1 sheets, 3 schematicFiles, 21 nets": the keys of
 * its statistics as they are spelled in the code. The browser's import says
 * the same things in words, and now the command line prints those.
 */
describe("what the importer prints", () => {
  it("counts the project as its card does, in words and in the singular where it is one", () => {
    expect(importSummaryLines(entry({ sheets: 1, schematicFiles: 1, parts: 3, nets: 21 }), report())).toEqual(["  1 sheet · 3 parts · 21 nets"]);
    expect(importSummaryLines(entry({ sheets: 2, parts: 3, nets: 21, footprints: 3 }), report())[0]).toBe("  2 sheets · 3 parts · 21 nets · 3 footprints");
  });

  it("prints the lines the browser's import report shows, as they are", () => {
    const found = report({
      warnings: ["mini.kicad_pcb not found; the project has no board view"],
      crossref: [{ kind: "missing-footprint", ref: "R1" } as ImportReportFile["crossref"][number]],
      skipped: { "mini.kicad_sch": { image: 2 } },
    });

    expect(importSummaryLines(entry({ sheets: 1, parts: 1, nets: 2 }), found).slice(1)).toEqual([
      "  mini.kicad_pcb not found; the project has no board view",
      "  1 part has no footprint on the board: R1",
      "  Not drawn from mini.kicad_sch: image ×2",
    ]);
  });

  it("keeps what only the command line reports: the annotations checked and the anchors that no longer fit", () => {
    const found = report({ annotations: { items: 4, orphans: [{ id: "n1", anchor: "net:/CLK", reason: "the net is gone" } as NonNullable<ImportReportFile["annotations"]>["orphans"][number]] } });

    expect(importSummaryLines(entry({ sheets: 1, parts: 1, nets: 2 }), found).slice(1)).toEqual([
      "  4 annotations checked",
      "  orphaned anchor: n1 → net:/CLK: the net is gone",
    ]);
  });
});
