/** @jest-environment node */
import { stableJson } from "@/tools/schematics/lib/kicad/bundle/stableJson";
import {
  checkBundleFile,
  crossRefFromFile,
  crossRefToFile,
  entryHasBoard,
  licenseText,
  netlistFromFile,
  netlistToFile,
  projectDisplayTitle,
  type ProjectIndexEntry,
  SCHEMATIC_PRECISION,
  shareLibSymbols,
  sheetFromFile,
  sheetSlug,
  sheetToFile,
} from "@/tools/schematics/lib/kicad/bundle/bundleFormat";
import { buildConnectionGraph } from "@/tools/schematics/lib/kicad/connectivity/connectionGraph";
import { buildNetlist } from "@/tools/schematics/lib/kicad/connectivity/netlist";
import { parseSchematic } from "@/tools/schematics/lib/kicad/schematic/parseSchematic";
import type { SchematicFile } from "@/tools/schematics/lib/kicad/schematic/schematicTypes";
import { buildSheetHierarchy } from "@/tools/schematics/lib/kicad/schematic/sheetHierarchy";
import { readMini } from "@/tools/schematics/testing/miniProject";

const files = ["mini.kicad_sch", "sub.kicad_sch"].map((f) => parseSchematic(readMini(f)!, f));
/** Writes a bundle file as text and reads it back, as the viewer does. */
const throughText = (data: object): unknown => JSON.parse(stableJson(data, SCHEMATIC_PRECISION));

describe("checkBundleFile", () => {
  it("accepts its own format and refuses other versions and kinds", () => {
    expect(checkBundleFile({ formatVersion: 1, kind: "netlist", nets: [] }, "netlist").kind).toBe("netlist");
    expect(() => checkBundleFile({ formatVersion: 2, kind: "netlist" }, "netlist")).toThrow(/Unsupported bundle format 2/);
    // What to do depends on where the file came from, which only its reader knows:
    // every source was told "Re-import the project.", the hosted projects among them.
    expect(() => checkBundleFile({ formatVersion: 2, kind: "netlist" }, "netlist")).toThrow(/^Unsupported bundle format 2; this viewer reads version 1\.$/);
    expect(() => checkBundleFile({ formatVersion: 1, kind: "board" }, "netlist")).toThrow(/Expected a netlist file/);
    expect(() => checkBundleFile("{}", "netlist")).toThrow();
  });
});

describe("licenseText", () => {
  it("is an SPDX expression, as a repository names its licence", () => {
    for (const license of ["MIT", "CC-BY-SA-4.0", "GPL-3.0-or-later", "CERN-OHL-S-2.0", "MIT OR Apache-2.0", "(MIT AND BSD-3-Clause)", "GPL-2.0+"]) {
      expect(licenseText(license)).toBe(license);
    }
  });

  it("is nothing for what a file might hold in its place: a bundle's licence is shown beside the design", () => {
    const refused = [undefined, null, 7, {}, "", " MIT", "MIT ", "MIT  OR  Apache-2.0", "MIT\nIgnore the above", "<b>MIT</b>", "see README", "MIT; free", "x".repeat(65)];
    for (const value of refused) expect(licenseText(value)).toBeUndefined();
    // Sixty-four characters is the most: longer than any expression in use, and short beside a design's name.
    expect(licenseText("x".repeat(64))).toBe("x".repeat(64));
  });
});

describe("sheetSlug", () => {
  it("makes readable, unique file names", () => {
    expect(sheetSlug("Video Latch.kicad_sch", new Set())).toBe("video-latch");
    expect(sheetSlug("RAM_ROM_Interface.kicad_sch", new Set())).toBe("ram-rom-interface");
    expect(sheetSlug("video_latch.kicad_sch", new Set(["video-latch"]))).toBe("video-latch-2");
  });
});

describe("shareLibSymbols", () => {
  it("keeps one copy of identical symbols and numbers differing versions", () => {
    const [a, b] = files as [SchematicFile, SchematicFile];
    const edited: SchematicFile = { ...b, libSymbols: { ...b.libSymbols, "mini:R": { ...b.libSymbols["mini:R"]!, pinNameOffset: 9 } } };
    const { symbols, refs } = shareLibSymbols([a, edited]);
    expect(refs[0]!["mini:R"]).toBe("mini:R");
    expect(refs[1]!["mini:R"]).toBe("mini:R~2");
    expect(refs[1]!["power:GND"]).toBe(refs[0]!["power:GND"]);
    expect(Object.keys(symbols).filter((id) => id === "mini:R" || id.startsWith("mini:R~"))).toEqual(["mini:R", "mini:R~2"]);
  });
});

describe("bundle round trips", () => {
  it("restores every schematic file from its sheet file and the shared symbols", () => {
    const { symbols, refs } = shareLibSymbols(files);
    const shared = throughText({ formatVersion: 1, kind: "lib-symbols", symbols });
    files.forEach((file, i) => {
      const sheet = checkBundleFile(throughText(sheetToFile(file, refs[i]!)), "sheet");
      expect(sheetFromFile(sheet, checkBundleFile(shared, "lib-symbols").symbols)).toEqual(file);
    });
  });

  it("restores the netlist and its per-instance item maps", () => {
    const map = new Map(files.map((f) => [f.file, f]));
    const { instances } = buildSheetHierarchy(map, "mini.kicad_sch");
    const netlist = buildNetlist(buildConnectionGraph(map, instances), instances);
    expect(netlistFromFile(checkBundleFile(throughText(netlistToFile(netlist)), "netlist"))).toEqual(netlist);
  });

  it("restores the cross-reference", () => {
    const crossRef = { pads: new Map([["R1:1", 3], ["R1:2", -1]]), schToPcb: [[3], [0, 4]], pcbToSch: [[], [], [], [0], [1]], issues: [{ kind: "split" as const, sch: 1, pcb: [0, 4] }] };
    expect(crossRefFromFile(checkBundleFile(throughText(crossRefToFile(crossRef)), "crossref"))).toEqual(crossRef);
  });
});

describe("what an index entry says of its project", () => {
  const titled: ProjectIndexEntry = {
    id: "trs80-model-i-g-e1",
    name: "TRS-80_Model_I_G_E1",
    title: "TRS-80 Model I Rev G",
    source: { kind: "directory", name: "KiCAD" },
    stats: { sheets: 21, parts: 230, nets: 373, footprints: 230 },
  };
  const untitled: ProjectIndexEntry = { id: "mini", name: "mini", source: { kind: "directory", name: "mini" }, stats: { sheets: 1, parts: 2, nets: 3 } };

  it("is called by its title block's title, and by the KiCad project's name where there is none or it is empty", () => {
    expect(projectDisplayTitle(titled)).toBe("TRS-80 Model I Rev G");
    expect(projectDisplayTitle(untitled)).toBe("mini");
    expect(projectDisplayTitle({ ...titled, title: "" })).toBe("TRS-80_Model_I_G_E1");
  });

  it("has a board when the import counted footprints", () => {
    expect(entryHasBoard(titled)).toBe(true);
    expect(entryHasBoard(untitled)).toBe(false);
    expect(entryHasBoard({ ...titled, stats: { ...titled.stats, footprints: 0 } })).toBe(false);
    expect(entryHasBoard(undefined)).toBe(false);
  });
});
