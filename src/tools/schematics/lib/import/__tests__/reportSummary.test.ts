import type { ImportReportFile } from "@/tools/schematics/lib/kicad/bundle/bundleFormat";
import { reportLines } from "@/tools/schematics/lib/import/reportSummary";

const report = (overrides: Partial<ImportReportFile>): ImportReportFile => ({ formatVersion: 1, kind: "import-report", warnings: [], skipped: {}, hierarchy: [], crossref: [], ...overrides });

describe("reportLines", () => {
  it("has nothing to say about a clean import", () => {
    expect(reportLines(report({}))).toEqual([]);
  });

  it("passes on warnings and sheets that could not be followed", () => {
    expect(reportLines(report({ warnings: ["The drawing sheet x.kicad_wks is missing"], hierarchy: [{ code: "missing-file", message: "Sheet CPU names cpu.kicad_sch, which is not there" }] }))).toEqual([
      "The drawing sheet x.kicad_wks is missing",
      "Sheet CPU names cpu.kicad_sch, which is not there",
    ]);
  });

  it("says where the schematic and the board disagree, in the singular where it is one", () => {
    const lines = reportLines(
      report({
        crossref: [
          { kind: "missing-footprint", ref: "R5" },
          { kind: "extra-footprint", ref: "H1" },
          { kind: "extra-footprint", ref: "H2" },
          { kind: "missing-pad", ref: "U1", pin: "15" },
          { kind: "split", sch: 84, pcb: [76, 69] },
          { kind: "merge", pcb: 3, sch: [1, 2] },
          { kind: "merge", pcb: 4, sch: [5, 6] },
        ],
      }),
    );
    expect(lines).toEqual([
      "1 part has no footprint on the board: R5",
      "2 footprints are not in the schematic: H1, H2",
      "1 pin has no pad on the board: U1:15",
      "1 schematic net is split across board nets; selecting one in the viewer shows where",
      "2 board nets join schematic nets; selecting one in the viewer shows where",
    ]);
  });

  it("keeps a long list short", () => {
    const crossref = Array.from({ length: 11 }, (_, i) => ({ kind: "missing-footprint" as const, ref: `R${i + 1}` }));
    expect(reportLines(report({ crossref }))).toEqual(["11 parts have no footprint on the board: R1, R2, R3, R4, R5, R6, R7, R8 and 3 more"]);
  });

  it("lists what was not drawn, per file", () => {
    expect(reportLines(report({ skipped: { "keyboard.kicad_sch": { image: 2, bus_alias: 1 } } }))).toEqual(["Not drawn from keyboard.kicad_sch: image ×2, bus_alias ×1"]);
  });
});
