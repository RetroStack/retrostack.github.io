/** @jest-environment node */
import { buildDeviceIndex, type DeviceIndex } from "@/tools/schematics/lib/viewer/devices";
import type { LoadedProject } from "@/tools/schematics/lib/viewer/loadProject";
import { buildDeviceReport, buildNetReport } from "@/tools/schematics/lib/viewer/netReport";
import { boardNetItem, schematicNetItem, type NetItem } from "@/tools/schematics/lib/viewer/selection";
import { deviceSummary, netIssueText, netSummary, selectionReportText, sourceLine } from "@/tools/schematics/lib/viewer/summaries";
import { loadMini } from "@/tools/schematics/lib/viewer/__tests__/miniProject";

const footprint = (ref: string, pads: [string, number, string][]) =>
  `(footprint "Lib:X" (layer "F.Cu") (uuid "fp-${ref}") (at 10 10)
    (property "Reference" "${ref}" (at 0 0 0) (layer "F.SilkS") (uuid "r-${ref}") (effects (font (size 1 1) (thickness 0.15))))
    ${pads.map(([pin, net, name], i) => `(pad "${pin}" thru_hole circle (at ${i * 2.54} 0) (size 1.6 1.6) (drill 0.8) (layers "*.Cu") (net ${net} "${name}") (uuid "p-${ref}-${pin}"))`).join("\n")})`;

/**
 * R21:1 sits on /D6, so the board splits the schematic's /D0. J2:3, /D1 in the schematic, sits
 * on GND, so the board's GND joins two schematic nets. J2 has no pad 4, and H1 is only on the
 * board.
 */
const BOARD = `(kicad_pcb (version 20240108) (generator "pcbnew") (paper "A4")
  (layers (0 "F.Cu" signal) (31 "B.Cu" signal))
  (net 0 "") (net 1 "/D0") (net 2 "/D6") (net 3 "GND")
  ${footprint("J2", [["1", 1, "/D0"], ["2", 0, ""], ["3", 3, "GND"]])}
  ${footprint("R11", [["1", 1, "/D0"], ["2", 3, "GND"]])}
  ${footprint("R21", [["1", 2, "/D6"], ["2", 3, "GND"]])}
  ${footprint("H1", [["1", 3, "GND"]])})`;

let loaded: LoadedProject;
let devices: DeviceIndex;
const net = (name: string) => loaded.netlist.nets.findIndex((n) => n.name === name);
const boardNet = (name: string) => loaded.board!.nets.findIndex((n) => n.name === name);
const summaryOf = (item: NetItem) => netSummary(loaded, item, buildNetReport(loaded, item));
const deviceOf = (ref: string, project = loaded) => deviceSummary(project, ref, buildDeviceIndex(project).byRef.get(ref), buildDeviceReport(project, ref));

beforeAll(async () => {
  loaded = await loadMini({ "mini.kicad_pcb": BOARD });
  devices = buildDeviceIndex(loaded);
});

describe("netSummary", () => {
  it("names a schematic net, its pins and sheets, the board nets it lands on and how the board splits it", () => {
    const summary = summaryOf(schematicNetItem(loaded, net("/D0"))!);
    expect(summary).toMatchObject({ kind: "Net", title: "/D0", pins: 3, otherSide: "Board", otherNames: ["/D0", "/D6"], members: [] });
    expect(summary.sheets.map((sheet) => sheet.humanPath)).toEqual(["/", "/ChanA/", "/ChanB/"]);
    expect(summary.issues).toEqual([{ kind: "split", net: "/D0", parts: [{ name: "/D0", pins: 2 }, { name: "/D6", pins: 1 }] }]);
  });

  it("names a board net by the board's name, with the schematic nets it joins", () => {
    const summary = summaryOf(boardNetItem(loaded, boardNet("GND"))!);
    expect(summary).toMatchObject({ kind: "Board net", title: "GND", otherSide: "Schematic" });
    expect([...summary.otherNames].sort()).toEqual(["/D1", "GND"]);
    expect(summary.issues).toEqual([{ kind: "merge", net: "GND", nets: expect.arrayContaining(["/D1", "GND"]) }]);
  });

  it("lists a bus's members, and no board names for it", () => {
    const summary = summaryOf(schematicNetItem(loaded, net("/D[0..1]"))!);
    expect(summary).toMatchObject({ kind: "Bus", title: "/D[0..1]", members: ["/D0", "/D1"], otherNames: [] });
  });
});

describe("deviceSummary", () => {
  it("gives the board's footprint and side, and the pin its footprint has no pad for", () => {
    expect(deviceOf("J2")).toMatchObject({ ref: "J2", value: "CONN", footprint: "Lib:X", side: "front", pins: 4, warning: "The footprint has no pad for pin 4." });
  });

  it("says when the board has no footprint for a part, and lists every sheet its units sit on", () => {
    const summary = deviceOf("U1");
    expect(summary).toMatchObject({ ref: "U1", value: "NAND", warning: "The board has no footprint for this part." });
    expect(summary.footprint).toBeUndefined();
    expect(summary.sheets.length).toBeGreaterThan(1);
  });

  it("says when only the board has a part", () => {
    expect(deviceOf("H1")).toMatchObject({ ref: "H1", pins: 1, warning: "Only the board has this part; the schematic does not." });
  });

  it("warns of nothing for a project without a board", async () => {
    expect(deviceOf("U1", await loadMini()).warning).toBeUndefined();
  });
});

describe("netIssueText", () => {
  it("words a split and a join as the inspector does, with KiCad's escapes resolved", () => {
    expect(netIssueText({ kind: "split", net: "/A{slash}B", parts: [{ name: "/A", pins: 2 }, { pins: 1 }] })).toBe(
      "The board splits schematic net /A/B over 2 board nets: /A (2), pads without a net (1). Pins marked “differs” are not on the first.",
    );
    expect(netIssueText({ kind: "merge", net: "GND", nets: ["GND", "/D1"] })).toBe("The board joins 2 schematic nets on GND: GND, /D1.");
  });
});

describe("sourceLine", () => {
  it("names a repository's commit and path, or the folder a project came from", () => {
    expect(sourceLine({ kind: "git", repository: "github.com/x/y", commit: "0123456789abcdef", path: "board" })).toBe("github.com/x/y @ 0123456789ab · board");
    expect(sourceLine({ kind: "directory", name: "mini.zip" })).toBe("mini.zip");
  });
});

describe("selectionReportText", () => {
  const report = () =>
    selectionReportText(loaded, "Mini fixture", devices.byRef, [
      { item: { kind: "device", side: "schematic", ref: "J2" }, report: buildDeviceReport(loaded, "J2") },
      { item: schematicNetItem(loaded, net("/D0"))!, report: buildNetReport(loaded, schematicNetItem(loaded, net("/D0"))!) },
    ]);
  const sections = () => report().trimEnd().split("\n\n");
  const cells = (section: string, ref: string, pin: string) => section.split("\n").find((line) => line.split("\t").slice(0, 3).join(" ").includes(`${ref} ${pin}`))?.split("\t");

  it("opens with the project and its source, then one section per selected item", () => {
    expect(sections()[0]).toBe("Mini fixture\nmini");
    expect(sections()).toHaveLength(3);
  });

  it("prints a device's summary and its pins, with the board's note for each pad it lacks", () => {
    const [, device] = sections();
    expect(device!.split("\n").slice(0, 4)).toEqual(["Device J2 · CONN · 4 pins", "Footprint: Lib:X · front", expect.stringMatching(/^Sheets: /), "The footprint has no pad for pin 4."]);
    // A part's pins are on several nets, so its table names each pin's net.
    expect(device).toContain("Net\tRef\tPin\tPin name\tType\tSheet\tPCB net");
    expect(cells(device!, "J2", "1")?.at(-1)).toBe("/D0");
    expect(cells(device!, "J2", "2")?.at(-1)).toBe("no net");
    expect(cells(device!, "J2", "4")?.at(-1)).toBe("no pad");
  });

  it("prints a net's summary, the board's split, and marks the pin the board moved", () => {
    const [, , netSection] = sections();
    expect(netSection!.split("\n").slice(0, 4)).toEqual([
      "Net /D0 · 3 pins · 3 sheets",
      "Board: /D0, /D6",
      "Sheets: Root, /ChanA/, /ChanB/",
      "The board splits schematic net /D0 over 2 board nets: /D0 (2), /D6 (1). Pins marked “differs” are not on the first.",
    ]);
    expect(netSection).toContain("Ref\tPin\tPin name\tType\tSheet\tPCB net");
    expect(cells(netSection!, "R11", "1")?.at(-1)).toBe("/D0");
    expect(cells(netSection!, "R21", "1")?.at(-1)).toBe("/D6 (differs)");
  });
});
