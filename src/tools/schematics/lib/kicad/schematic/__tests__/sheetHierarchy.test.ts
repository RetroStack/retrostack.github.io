/** @jest-environment node */
import { parseSchematic } from "@/tools/schematics/lib/kicad/schematic/parseSchematic";
import type { SchematicFile } from "@/tools/schematics/lib/kicad/schematic/SchematicTypes";
import { buildSheetHierarchy, legacyInstanceMap, resolveSymbolInstance } from "@/tools/schematics/lib/kicad/schematic/sheetHierarchy";

const sheet = (uuid: string, name: string, file: string, parentPath: string, page: string) =>
  `(sheet (at 0 0) (size 10 10) (uuid "${uuid}")
     (property "Sheetname" "${name}" (at 0 0 0)) (property "Sheetfile" "${file}" (at 0 0 0))
     (instances (project "P" (path "${parentPath}" (page "${page}")))))`;

function project(docs: Record<string, string>): Map<string, SchematicFile> {
  return new Map(Object.entries(docs).map(([file, text]) => [file, parseSchematic(text, file)]));
}

describe("buildSheetHierarchy", () => {
  const files = project({
    "root.kicad_sch": `(kicad_sch (version 20231120) (uuid "R")
      ${sheet("V", "Video", "video.kicad_sch", "/R", "11")}
      ${sheet("C", "Clock", "clock.kicad_sch", "/R", "2")}
      (sheet_instances (path "/" (page "1"))))`,
    "video.kicad_sch": `(kicad_sch (version 20231120) (uuid "VF") ${sheet("L", "Video Latch", "Video Latch.kicad_sch", "/R/V", "15")})`,
    "Video Latch.kicad_sch": `(kicad_sch (version 20231120) (uuid "LF"))`,
    "clock.kicad_sch": `(kicad_sch (version 20231120) (uuid "CF"))`,
  });

  it("builds KIID and human paths, pages and parents in page order", () => {
    const { instances, issues } = buildSheetHierarchy(files, "root.kicad_sch");
    expect(issues).toEqual([]);
    expect(instances.map((i) => [i.page, i.path, i.humanPath, i.file, i.depth, i.parentPath])).toEqual([
      ["1", "/R", "/", "root.kicad_sch", 0, undefined],
      ["2", "/R/C", "/Clock/", "clock.kicad_sch", 1, "/R"],
      ["11", "/R/V", "/Video/", "video.kicad_sch", 1, "/R"],
      ["15", "/R/V/L", "/Video/Video Latch/", "Video Latch.kicad_sch", 2, "/R/V"],
    ]);
  });

  it("reports missing files and recursive sheets instead of failing", () => {
    const broken = project({
      "root.kicad_sch": `(kicad_sch (version 20231120) (uuid "R")
        ${sheet("A", "Missing", "missing.kicad_sch", "/R", "2")}
        ${sheet("B", "Loop", "loop.kicad_sch", "/R", "3")})`,
      "loop.kicad_sch": `(kicad_sch (version 20231120) (uuid "LF") ${sheet("B2", "Again", "loop.kicad_sch", "/R/B", "4")})`,
    });
    const { instances, issues } = buildSheetHierarchy(broken, "root.kicad_sch");
    expect(instances.map((i) => i.humanPath)).toEqual(["/", "/Loop/"]);
    expect(issues.map((i) => i.code)).toEqual(["missing-file", "recursive-sheet"]);
  });
});

describe("a KiCad 6 project's pages", () => {
  // KiCad 6 keeps every sheet's page in the root file's sheet_instances,
  // keyed by the sheet's path without the root's uuid ("/" for the root,
  // "/<sheet>" for a child, "/<sheet>/<sheet>" below that); from KiCad 7 on
  // each sheet symbol carries its own. Only "/" was read from the root, so
  // every child of a KiCad 6 project had no page and they were ordered by uuid.
  const bare = (uuid: string, name: string, file: string) =>
    `(sheet (at 0 0) (size 10 10) (uuid "${uuid}") (property "Sheet name" "${name}" (at 0 0 0)) (property "Sheet file" "${file}" (at 0 0 0)))`;
  const kicad6 = project({
    "root.kicad_sch": `(kicad_sch (version 20211123) (uuid "R")
      ${bare("V", "Video", "video.kicad_sch")}
      ${bare("C", "Clock", "clock.kicad_sch")}
      (sheet_instances (path "/" (page "1")) (path "/V" (page "3")) (path "/C" (page "2")) (path "/V/L" (page "4"))))`,
    "video.kicad_sch": `(kicad_sch (version 20211123) (uuid "VF") ${bare("L", "Latch", "latch.kicad_sch")})`,
    "latch.kicad_sch": `(kicad_sch (version 20211123) (uuid "LF"))`,
    "clock.kicad_sch": `(kicad_sch (version 20211123) (uuid "CF"))`,
  });

  it("are read from the root's sheet_instances, at every depth, and order the sheets", () => {
    const { instances } = buildSheetHierarchy(kicad6, "root.kicad_sch");

    expect(instances.map((i) => [i.page, i.humanPath])).toEqual([
      ["1", "/"],
      ["2", "/Clock/"],
      ["3", "/Video/"],
      ["4", "/Video/Latch/"],
    ]);
  });

  it("are not taken from there by a newer file, whose sheets carry their own", () => {
    // A KiCad 7 file may still hold an old sheet_instances block; its sheet symbols decide.
    const newer = project({
      "root.kicad_sch": `(kicad_sch (version 20231120) (uuid "R")
        ${sheet("V", "Video", "video.kicad_sch", "/R", "7")}
        ${bare("C", "Clock", "clock.kicad_sch")}
        (sheet_instances (path "/" (page "1")) (path "/V" (page "3")) (path "/C" (page "2"))))`,
      "video.kicad_sch": `(kicad_sch (version 20231120) (uuid "VF"))`,
      "clock.kicad_sch": `(kicad_sch (version 20231120) (uuid "CF"))`,
    });

    const { instances } = buildSheetHierarchy(newer, "root.kicad_sch");

    expect(Object.fromEntries(instances.map((i) => [i.humanPath, i.page]))).toEqual({ "/": "1", "/Video/": "7", "/Clock/": "" });
  });
});

describe("a project whose sheets are reused at every level", () => {
  // Each file places the next one `width` times, so the instances multiply
  // with the depth: thirteen wide and three deep is 2,379 sheets from four
  // small files, and twenty wide and five deep is three million.
  const nested = (width: number) => {
    const uses = (file: string) => Array.from({ length: width }, (_, i) => sheet(`${file}-${i}`, `S${i}`, file, "/R", "")).join("\n");
    return project({
      "root.kicad_sch": `(kicad_sch (version 20231120) (uuid "R") ${uses("a.kicad_sch")})`,
      "a.kicad_sch": `(kicad_sch (version 20231120) (uuid "A") ${uses("b.kicad_sch")})`,
      "b.kicad_sch": `(kicad_sch (version 20231120) (uuid "B") ${uses("c.kicad_sch")})`,
      "c.kicad_sch": `(kicad_sch (version 20231120) (uuid "C"))`,
    });
  };

  it("is refused past 2,000 sheet instances, which no project has", () => {
    expect(() => buildSheetHierarchy(nested(13), "root.kicad_sch")).toThrow("This project has more than 2,000 sheet instances");
  });

  it("is refused the same when most of what it places is not there", () => {
    // A placement of a missing file is not an instance, but it is a line in the report: 183 sheets and 2,197 of those.
    const files = nested(13);
    files.delete("c.kicad_sch");

    expect(() => buildSheetHierarchy(files, "root.kicad_sch")).toThrow("This project has more than 2,000 sheet instances");
  });

  it("is read as before when it stays under", () => {
    // Twelve wide: 1 + 12 + 144 + 1,728.
    expect(buildSheetHierarchy(nested(12), "root.kicad_sch").instances).toHaveLength(1885);
  });
});

describe("resolveSymbolInstance", () => {
  const doc = parseSchematic(
    `(kicad_sch (version 20231120) (uuid "R")
      (symbol (lib_id "74xx:74LS00") (at 0 0 0) (unit 5) (uuid "S")
        (property "Reference" "Z53" (at 0 0 0))
        (instances
          (project "Replica" (path "/1de60626" (reference "Z24") (unit 5)))
          (project "TRS80" (path "/R/CPU" (reference "Z53") (unit 1))))))`,
    "cpu.kicad_sch",
  );
  const symbol = doc.symbols[0]!;

  it("selects the entry for the exact sheet path, ignoring other projects", () => {
    expect(resolveSymbolInstance(symbol, "/R/CPU")).toEqual({ reference: "Z53", unit: 1 });
    expect(resolveSymbolInstance(symbol, "/1de60626")).toEqual({ reference: "Z24", unit: 5 });
  });

  it("falls back to KiCad 6 symbol_instances, then to the Reference field", () => {
    const legacy = new Map([["/CPU/S", { reference: "U7", unit: 2 }]]);
    expect(resolveSymbolInstance(symbol, "/R/CPU2", new Map([["/CPU2/S", { reference: "U7", unit: 2 }]]))).toEqual({ reference: "U7", unit: 2 });
    expect(resolveSymbolInstance(symbol, "/X/Y", legacy)).toEqual({ reference: "Z53", unit: 5 });
  });
});

describe("legacyInstanceMap", () => {
  const root = (version: number) =>
    parseSchematic(`(kicad_sch (version ${version}) (uuid "R") (symbol_instances (path "/CPU/S" (reference "U7") (unit 2) (value "Z80") (footprint ""))))`, "root.kicad_sch");

  it("uses the root's symbol_instances only for files older than KiCad 7", () => {
    expect(legacyInstanceMap(root(20211123))).toEqual(new Map([["/CPU/S", { reference: "U7", unit: 2 }]]));
    expect(legacyInstanceMap(root(20231120))).toBeUndefined();
  });
});
