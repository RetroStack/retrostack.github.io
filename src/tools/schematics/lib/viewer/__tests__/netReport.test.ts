/** @jest-environment node */
import type { LoadedProject } from "@/tools/schematics/lib/viewer/loadProject";
import { buildDeviceReport, buildNetReport, differingRows, netDisplayName, netReportTsv, padNote } from "@/tools/schematics/lib/viewer/netReport";
import { boardNetItem, schematicNetItem } from "@/tools/schematics/lib/viewer/selection";
import { loadMini } from "@/tools/schematics/lib/viewer/__tests__/miniProject";

const footprint = (ref: string, pads: [string, number, string][]) =>
  `(footprint "Lib:X" (layer "F.Cu") (uuid "fp-${ref}") (at 10 10)
    (property "Reference" "${ref}" (at 0 0 0) (layer "F.SilkS") (uuid "r-${ref}") (effects (font (size 1 1) (thickness 0.15))))
    ${pads.map(([pin, net, name], i) => `(pad "${pin}" thru_hole circle (at ${i * 2.54} 0) (size 1.6 1.6) (drill 0.8) (layers "*.Cu") (net ${net} "${name}") (uuid "p-${ref}-${pin}"))`).join("\n")})`;

/**
 * J2:1 and R11:1 share /D0 on the board, but R21:1 sits on /D6: the board splits the
 * schematic's /D0. J2:3 alone carries /D1 under the board's own name. H1 is only on
 * the board.
 */
const BOARD = `(kicad_pcb (version 20240108) (generator "pcbnew") (paper "A4")
  (layers (0 "F.Cu" signal) (31 "B.Cu" signal))
  (net 0 "") (net 1 "/D0") (net 2 "/D6") (net 3 "GND") (net 4 "/D1{slash}BOARD")
  ${footprint("J2", [["1", 1, "/D0"], ["2", 0, ""], ["3", 4, "/D1{slash}BOARD"]])}
  ${footprint("R11", [["1", 1, "/D0"], ["2", 3, "GND"]])}
  ${footprint("R21", [["1", 2, "/D6"], ["2", 3, "GND"]])}
  ${footprint("H1", [["1", 3, "GND"]])})`;

let loaded: LoadedProject;
const net = (name: string) => loaded.netlist.nets.findIndex((n) => n.name === name);
const boardNet = (name: string) => loaded.board!.nets.findIndex((n) => n.name === name);

beforeAll(async () => {
  loaded = await loadMini({ "mini.kicad_pcb": BOARD });
});

describe("buildNetReport", () => {
  it("lists every pin of a schematic net with the board net of its pad", () => {
    const report = buildNetReport(loaded, schematicNetItem(loaded, net("/D0"))!);
    expect(report.rows.map((row) => [row.ref, row.pin, row.pcbNet])).toEqual([
      ["J2", "1", boardNet("/D0")],
      ["R11", "1", boardNet("/D0")],
      ["R21", "1", boardNet("/D6")],
    ]);
    expect(report.issues).toEqual([{ kind: "split", sch: net("/D0"), pcb: [boardNet("/D0"), boardNet("/D6")] }]);
  });

  it("marks the pins the board moved off the net most of its pads share", () => {
    const report = buildNetReport(loaded, schematicNetItem(loaded, net("/D0"))!);
    expect([...differingRows(loaded, report)].map((row) => `${row.ref}:${row.pin}`)).toEqual(["R21:1"]);
  });

  it("adds pads only the board has, after the schematic's pins", () => {
    const report = buildNetReport(loaded, boardNetItem(loaded, boardNet("GND"))!);
    const rows = report.rows.map((row) => `${row.ref}:${row.pin}${row.net === undefined ? " (board)" : ""}`);
    expect(rows.at(-1)).toBe("H1:1 (board)");
    expect(rows.filter((row) => row.endsWith("(board)"))).toEqual(["H1:1 (board)"]);
    expect(report.rows.find((row) => row.ref === "R12")?.pcbNet).toBeUndefined();
  });

  it("names the unit of multi-unit parts only", () => {
    const rows = buildNetReport(loaded, schematicNetItem(loaded, net("CLK"))!).rows;
    expect(rows.map((row) => `${row.ref}${row.unit}:${row.pin}`)).toEqual(["U1B:5", "U2:1", "U3A:2"]);
  });

  it("reports a bus as its member nets' pins", () => {
    const bus = loaded.netlist.nets.findIndex((n) => n.members);
    const report = buildNetReport(loaded, schematicNetItem(loaded, bus)!);
    expect(report.bus).toBe(bus);
    expect(report.nets.map((id) => loaded.netlist.nets[id]!.name)).toEqual(["/D0", "/D1"]);
    expect(report.rows.map((row) => row.ref)).toEqual(["J2", "R11", "R21", "J2", "R12", "R22"]);
  });
});

describe("buildDeviceReport", () => {
  it("lists a device's pins in pin order with their nets on both sides, missing pads included", () => {
    const report = buildDeviceReport(loaded, "J2");
    expect(report.rows.map((row) => [row.pin, loaded.netlist.nets[row.net!]?.name, row.pcbNet])).toEqual([
      ["1", "/D0", boardNet("/D0")],
      ["2", "unconnected-(J2-Pin_2-Pad2)", 0],
      ["3", "/D1", boardNet("/D1{slash}BOARD")],
      ["4", "/VOUT", -1],
    ]);
    expect(report.issues).toContainEqual({ kind: "missing-pad", ref: "J2", pin: "4" });
    expect(report.issues).toContainEqual(expect.objectContaining({ kind: "split", sch: net("/D0") }));
  });

  it("adds pads only the board has, and lists a part only the board has", () => {
    expect(buildDeviceReport(loaded, "H1").rows.map((row) => [row.pin, row.net, row.pcbNet])).toEqual([["1", undefined, boardNet("GND")]]);
  });
});

describe("netDisplayName", () => {
  it("uses the board's name for a net that maps one to one, else the schematic's", () => {
    expect(netDisplayName(loaded, net("/D1"))).toBe("/D1{slash}BOARD");
    expect(netDisplayName(loaded, net("/D0"))).toBe("/D0");
  });
});

describe("netReportTsv", () => {
  it("writes a header and one line per pin, names unescaped and missing pads explained", () => {
    const tsv = netReportTsv(loaded, [buildNetReport(loaded, schematicNetItem(loaded, net("/D1"))!)]);
    expect(tsv.split("\n")).toEqual([
      "Net\tRef\tUnit\tPin\tPin name\tType\tSheet\tPCB net",
      "/D1/BOARD\tJ2\t\t3\tPin_3\tpassive\t/\t/D1/BOARD",
      "/D1/BOARD\tR12\t\t1\t\tpassive\t/ChanA/\tno footprint",
      "/D1/BOARD\tR22\t\t1\t\tpassive\t/ChanB/\tno footprint",
      "",
    ]);
  });
});

describe("padNote", () => {
  it("explains pins without a board net", () => {
    expect([padNote(undefined), padNote(-1), padNote(0), padNote(4)]).toEqual(["no footprint", "no pad", "no net", undefined]);
  });
});
