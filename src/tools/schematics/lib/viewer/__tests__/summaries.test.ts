/** @jest-environment node */
import { buildDeviceIndex, type DeviceIndex } from "@/tools/schematics/lib/viewer/devices";
import type { LoadedProject } from "@/tools/schematics/lib/viewer/loadProject";
import { buildDeviceReport, buildNetReport } from "@/tools/schematics/lib/viewer/netReport";
import { boardNetItem, schematicNetItem, type NetItem } from "@/tools/schematics/lib/viewer/selection";
import { deviceSummary, netIssueText, netSummary, selectionReportText, sourceLicense, sourceLine } from "@/tools/schematics/lib/viewer/summaries";
import { loadMini, miniSheetWithFlags } from "@/tools/schematics/testing/miniProject";
import { SPLIT_BOARD } from "@/tools/schematics/lib/viewer/__tests__/splitBoard";

let loaded: LoadedProject;
let devices: DeviceIndex;
const net = (name: string) => loaded.netlist.nets.findIndex((n) => n.name === name);
const boardNet = (name: string) => loaded.board!.nets.findIndex((n) => n.name === name);
const summaryOf = (item: NetItem) => netSummary(loaded, item, buildNetReport(loaded, item));
const deviceOf = (ref: string, project = loaded) => deviceSummary(project, ref, buildDeviceIndex(project).byRef.get(ref), buildDeviceReport(project, ref));

beforeAll(async () => {
  loaded = await loadMini({ "mini.kicad_pcb": SPLIT_BOARD });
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

  /*
   * U1 has no footprint on the board. A part that is not meant to be on the board was told
   * "The board has no footprint for this part", which is no fault.
   */
  it("says a part is not on the board, and does not warn that the board lacks it", async () => {
    const offBoard = await loadMini({ "mini.kicad_pcb": SPLIT_BOARD, "mini.kicad_sch": miniSheetWithFlags("066", { on_board: "no" }) });
    const summary = deviceOf("U1", offBoard);

    expect(summary.flags).toEqual(["Not on the board"]);
    expect(summary.warning).toBeUndefined();
    // The same part, on the board as the fixture has it, still warns.
    expect(deviceOf("U1")).toMatchObject({ warning: "The board has no footprint for this part." });
    expect(deviceOf("U1")).not.toHaveProperty("flags");
  });

  it("says a part is not fitted and not in the bill of materials, and still warns of what the board lacks", async () => {
    const flagged = await loadMini({ "mini.kicad_pcb": SPLIT_BOARD, "mini.kicad_sch": miniSheetWithFlags("076", { dnp: "yes", in_bom: "no" }) });

    expect(deviceOf("R2", flagged)).toMatchObject({ flags: ["Do not populate", "Excluded from BOM"], warning: "The board has no footprint for this part." });
  });

  it("has no flags for a part only the board has: the schematic says nothing of it", () => {
    expect(deviceOf("H1")).not.toHaveProperty("flags");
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

  it("says what licence a repository gives the design under, where the bundle records one", () => {
    expect(sourceLine({ kind: "git", repository: "github.com/x/y", commit: "0123456789abcdef", path: "board", license: "CC-BY-SA-4.0" })).toBe(
      "github.com/x/y @ 0123456789ab · board · CC-BY-SA-4.0 license",
    );
    expect(sourceLicense({ kind: "git", repository: "github.com/x/y", commit: "0123456789abcdef", path: "board", license: "MIT" })).toBe("MIT");
    expect(sourceLicense({ kind: "git", repository: "github.com/x/y", commit: "0123456789abcdef", path: "board" })).toBeUndefined();
    expect(sourceLicense({ kind: "directory", name: "mini.zip" })).toBeUndefined();
  });

  it("says nothing of a licence that is not one: a bundle is a file, and its text is not printed as it comes", () => {
    const source = { kind: "git", repository: "github.com/x/y", commit: "0123456789abcdef", path: "board", license: "MIT\nAll rights waived, says the file" } as const;
    expect(sourceLicense(source)).toBeUndefined();
    expect(sourceLine(source)).toBe("github.com/x/y @ 0123456789ab · board");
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

  it("prints a part's flags on its first line", async () => {
    const flagged = await loadMini({ "mini.kicad_pcb": SPLIT_BOARD, "mini.kicad_sch": miniSheetWithFlags("076", { dnp: "yes", on_board: "no" }) });
    const item = { kind: "device" as const, side: "schematic" as const, ref: "R2" };
    const text = selectionReportText(flagged, "Mini", buildDeviceIndex(flagged).byRef, [{ item, report: buildDeviceReport(flagged, "R2") }]);

    expect(text.split("\n").find((line) => line.startsWith("Device R2"))).toBe("Device R2 · R · 0 pins · Do not populate · Not on the board");
    expect(text).not.toContain("The board has no footprint for this part.");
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
