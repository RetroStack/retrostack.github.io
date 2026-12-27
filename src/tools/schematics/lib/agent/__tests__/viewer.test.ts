/** @jest-environment node */
import {
  describeAnnotation,
  describeCapture,
  describeLayers,
  describeResult,
  describeSelected,
  describeSheet,
  describeView,
  findSheet,
  resolveItem,
} from "@/tools/schematics/lib/agent/viewer";
import type { Annotation } from "@/tools/schematics/lib/annotations/annotationTypes";
import { createAnchorResolver } from "@/tools/schematics/lib/annotations/resolveAnchors";
import type { CaptureFile } from "@/tools/schematics/lib/scope/captureTypes";
import { buildDeviceIndex, type DeviceIndex } from "@/tools/schematics/lib/viewer/devices";
import type { LoadedProject } from "@/tools/schematics/lib/viewer/loadProject";
import { buildDeviceReport, buildNetReport } from "@/tools/schematics/lib/viewer/netReport";
import { buildSearchIndex, searchIndex, type SearchEntry } from "@/tools/schematics/lib/viewer/netSearch";
import { schematicNetItem } from "@/tools/schematics/lib/viewer/selection";
import { createViewerStore } from "@/tools/schematics/lib/viewer/viewerStore";
import { loadMini } from "@/tools/schematics/testing/miniProject";
import { SPLIT_BOARD } from "@/tools/schematics/lib/viewer/__tests__/splitBoard";

let loaded: LoadedProject;
let devices: DeviceIndex;
let index: SearchEntry[];
const net = (name: string) => loaded.netlist.nets.findIndex((n) => n.name === name);
const boardNet = (name: string) => loaded.board!.nets.findIndex((n) => n.name === name);
const sheet = (humanPath: string) => loaded.project.instances.find((instance) => instance.humanPath === humanPath)!;
const resolve = (token: string) => resolveItem(loaded, devices, index, token);
const failure = (run: () => unknown) => {
  try {
    run();
  } catch (error) {
    return error;
  }
  throw new Error("expected a failure");
};

beforeAll(async () => {
  loaded = await loadMini({ "mini.kicad_pcb": SPLIT_BOARD });
  devices = buildDeviceIndex(loaded);
  index = buildSearchIndex(loaded, devices);
});

describe("findSheet", () => {
  it("finds a sheet by its path, with or without its slashes, or by its name, in any case", () => {
    const { instances } = loaded.project;
    expect(findSheet(instances, "/ChanA/", "").humanPath).toBe("/ChanA/");
    expect(findSheet(instances, "chana", "").humanPath).toBe("/ChanA/");
    expect(findSheet(instances, "ChanB/", "").humanPath).toBe("/ChanB/");
    expect(findSheet(instances, "root", "").depth).toBe(0);
    expect(findSheet(instances, "/", "").depth).toBe(0);
  });

  it("goes up from a sub-sheet to its parent, but not from the root", () => {
    const { instances } = loaded.project;
    expect(findSheet(instances, "up", sheet("/ChanA/").path).depth).toBe(0);
    expect(failure(() => findSheet(instances, "up", instances[0]!.path))).toMatchObject({ code: "conflict" });
  });

  it("names the sheets there are for one it does not have", () => {
    expect(failure(() => findSheet(loaded.project.instances, "Video", ""))).toMatchObject({ code: "not-found", message: "No sheet Video. The sheets are Root, /ChanA/, /ChanB/." });
  });
});

describe("resolveItem", () => {
  it("finds a net, a part and a pin as the search box matches them exactly", () => {
    expect(resolve("/D0")).toEqual({ kind: "net", net: net("/D0") });
    expect(resolve("clk")).toEqual({ kind: "net", net: net("CLK") });
    expect(resolve("U1")).toEqual({ kind: "device", ref: "U1" });
    expect(resolve("u1 5")).toMatchObject({ kind: "pin", ref: "U1", pin: "5", side: "schematic", net: net("CLK"), sheet: expect.any(String), symbol: expect.any(String) });
  });

  it("refuses a name two nets share, with the tokens that tell them apart", () => {
    expect(failure(() => resolve("OUT"))).toMatchObject({ code: "invalid-input", message: expect.stringContaining("net:/ChanA/OUT, net:/ChanB/OUT") });
    expect(failure(() => resolve("net:OUT"))).toMatchObject({ code: "invalid-input" });
  });

  it("takes the tokens links and kicad_find_items write", () => {
    expect(resolve("net:/D0")).toEqual({ kind: "net", net: net("/D0") });
    expect(resolve("pcb:GND")).toEqual({ kind: "board-net", net: boardNet("GND") });
    expect(resolve("ref:R11")).toEqual({ kind: "device", ref: "R11" });
    expect(resolve("pin:J2:3")).toMatchObject({ kind: "pin", ref: "J2", pin: "3", net: net("/D1") });
  });

  it("finds what only the board has: a part by its reference, and its pad's board net", () => {
    expect(resolve("H1")).toEqual({ kind: "device", ref: "H1" });
    expect(resolve("pin:H1:1")).toEqual({ kind: "pin", ref: "H1", pin: "1", side: "board", net: boardNet("GND") });
  });

  /*
   * The search box now lists the board's nets beside the schematic's. A bare name still means
   * what it meant: the schematic's net where there is one, and the board's only where not.
   */
  it("takes a bare name for the schematic's net where both sides have one, and for the board's where only the board does", () => {
    expect(resolve("/D0")).toEqual({ kind: "net", net: net("/D0") });
    expect(resolve("GND")).toEqual({ kind: "net", net: net("GND") });
    expect(resolve("net:/D0")).toEqual({ kind: "net", net: net("/D0") });
    expect(resolve("/D6")).toEqual({ kind: "board-net", net: boardNet("/D6") });
    // The schematic has no net called /D6: its token names nothing.
    expect(failure(() => resolve("net:/D6"))).toMatchObject({ code: "not-found" });
  });

  it("says so for what the design does not have", () => {
    for (const token of ["Z99", "pcb:/D7", "ref:Z9", "pin:U1:99", "net:/NOPE"]) expect(failure(() => resolve(token))).toMatchObject({ code: "not-found" });
  });
});

describe("describeResult", () => {
  it("gives each search result the token that selects it", () => {
    const results = (query: string) => searchIndex(index, query).map((result) => describeResult(loaded, result));
    expect(results("u1:5")).toEqual([expect.objectContaining({ kind: "pin", pin: "U1:5", net: "CLK", select: "pin:U1:5" })]);
    expect(results("R1").slice(0, 2)).toEqual([
      { kind: "part", ref: "R10", value: "R", select: "ref:R10" },
      { kind: "part", ref: "R11", value: "R", select: "ref:R11" },
    ]);
    expect(results("clk")[0]).toEqual({ kind: "net", name: "CLK", select: "net:CLK" });
  });

  it("names a board net and a part only the board has as what they are, with the tokens that select them", () => {
    const results = (query: string) => searchIndex(index, query).map((result) => describeResult(loaded, result));

    expect(results("D6")).toEqual([{ kind: "board net", name: "/D6", select: "pcb:/D6" }]);
    expect(results("H1")).toEqual([{ kind: "part", ref: "H1", boardOnly: true, select: "ref:H1" }]);
    // Each token selects what it was given for.
    expect(resolve("pcb:/D6")).toEqual({ kind: "board-net", net: boardNet("/D6") });
    expect(resolve("ref:H1")).toEqual({ kind: "device", ref: "H1" });
  });
});

describe("describeSelected", () => {
  it("summarises a net and lists its pins, marking the one the board moved", () => {
    const item = schematicNetItem(loaded, net("/D0"))!;
    const described = describeSelected(loaded, devices, item, buildNetReport(loaded, item), 50);
    expect(described).toMatchObject({
      kind: "net",
      name: "/D0",
      select: "net:/D0",
      sheets: ["Root", "/ChanA/", "/ChanB/"],
      boardNames: ["/D0", "/D6"],
      issues: [expect.stringContaining("The board splits schematic net /D0 over 2 board nets")],
      pins: 3,
    });
    if (!("rows" in described)) throw new Error("expected the net's pins");
    expect(described.rows.map((row) => [row.pin, row.pcbNet, "differs" in row])).toEqual([
      ["J2:1", "/D0", false],
      ["R11:1", "/D0", false],
      ["R21:1", "/D6", true],
    ]);
  });

  it("summarises a part and says how many pins it leaves out, or lists none at a limit of 0", () => {
    const item = { kind: "device", side: "schematic", ref: "J2" } as const;
    const report = buildDeviceReport(loaded, "J2");
    expect(describeSelected(loaded, devices, item, report, 2)).toMatchObject({
      kind: "part",
      ref: "J2",
      select: "ref:J2",
      value: "CONN",
      footprint: "Lib:X",
      side: "front",
      warning: "The footprint has no pad for pin 4.",
      pins: 4,
      morePins: 2,
      rows: [{ pin: "J2:1" }, { pin: "J2:2", pcbNet: "no net" }],
    });
    expect(describeSelected(loaded, devices, item, report, 0)).not.toHaveProperty("rows");
  });

  it("names a bus's members", () => {
    const item = schematicNetItem(loaded, net("/D[0..1]"))!;
    expect(describeSelected(loaded, devices, item, buildNetReport(loaded, item), 0)).toMatchObject({ kind: "bus", name: "/D[0..1]", members: ["/D0", "/D1"] });
  });
});

describe("describeSheet", () => {
  it("reads the root sheet's title block and its sub-sheets", () => {
    expect(describeSheet(loaded, devices, loaded.project.instances[0]!)).toMatchObject({ sheet: "Root", name: "Root", titleBlock: { title: "Mini fixture" }, sheets: ["/ChanA/", "/ChanB/"] });
  });

  it("reads a sub-sheet's parent, the parts placed on it and the nets drawn on it, in KiCad's name order", () => {
    const described = describeSheet(loaded, devices, sheet("/ChanA/"));
    expect(described).toMatchObject({ sheet: "/ChanA/", name: "ChanA", parent: "Root", sheets: [] });
    expect(described.nets).toContain("/ChanA/OUT");
    expect(described.nets).not.toContain("/D[0..1]");
    const refs = described.parts.map((part) => part.ref);
    expect(refs).toEqual([...devices.byRef.values()].filter((device) => device.units.some((unit) => unit.sheet === sheet("/ChanA/").path)).map((device) => device.ref).sort((a, b) => a.localeCompare(b, "en", { numeric: true })));
  });
});

describe("describeView and describeLayers", () => {
  const store = () => createViewerStore({ instances: loaded.project.instances, netlist: loaded.netlist, crossRef: loaded.crossRef, devices });

  it("reports the switches, the sheet, the selection's tokens and the link", () => {
    const viewer = store();
    viewer.getState().pickNet("schematic", net("/D0"));
    viewer.getState().flipBoard();
    viewer.getState().toggleLayer("F.Cu");
    expect(describeView(loaded, viewer.getState(), "https://x/?a")).toEqual({
      sheet: "Root",
      panes: { schematic: true, board: true },
      panels: { inspector: true, sheets: true, layers: false },
      follow: { schematic: true, board: true },
      zoomToFit: { schematic: true, board: true },
      boardSide: "back",
      hiddenLayers: ["F.Cu"],
      selected: ["net:/D0"],
      link: "https://x/?a",
    });
    expect(describeLayers(loaded, viewer.getState().hiddenLayers)).toEqual([
      { name: "F.Cu", visible: false },
      { name: "B.Cu", visible: true },
    ]);
  });

  it("leaves the board's switches out for a project without one", async () => {
    const plain = await loadMini();
    const viewer = createViewerStore({ instances: plain.project.instances, netlist: plain.netlist, devices: buildDeviceIndex(plain) });
    const view = describeView(plain, viewer.getState(), "");
    expect(view.panes).toEqual({ schematic: true });
    expect(view.panels).toEqual({ inspector: true, sheets: true });
    expect(view).not.toHaveProperty("boardSide");
  });
});

describe("describeAnnotation and describeCapture", () => {
  const NOTE: Annotation = {
    id: "clock",
    kind: "note",
    title: "Clock source",
    date: "2026-09-26",
    text: "Divided by six",
    anchors: [{ ref: "U1", pin: "5" }, { net: "/D6" }, { ref: "H1", pin: "1" }, { ref: "Z99", pin: "1" }],
  };

  it("says where each anchor lands, with the token that selects it, and why one does not", () => {
    expect(describeAnnotation(loaded, createAnchorResolver(loaded), NOTE)).toEqual({
      id: "clock",
      kind: "note",
      title: "Clock source",
      date: "2026-09-26",
      text: "Divided by six",
      anchors: [
        { anchor: "U1:5", net: "CLK", select: "pin:U1:5" },
        // Only the board names /D6, and its one pad is a pin of the schematic's /D0: clicking it selects /D0.
        { anchor: "/D6", net: "/D0", select: "net:/D0" },
        // Only the board has H1, so its pad's net is the board's.
        { anchor: "H1:1", net: "GND", select: "pin:H1:1" },
        { anchor: "Z99:1", missing: "no pin Z99:1 in the schematic or on the board" },
      ],
    });
  });

  it("gives a picture's address, and a capture's file and channels", () => {
    const withPictures = { ...loaded, reader: { ...loaded.reader, annotations: { read: async () => undefined, url: (path: string) => `/data/schematics/mini/annotations/${path}` } } };
    const picture: Annotation = { id: "p", kind: "image", title: "Screen", image: "images/p.png", provenance: "measured", anchors: [] };
    expect(describeAnnotation(withPictures, createAnchorResolver(loaded), picture)).toMatchObject({ kind: "picture", provenance: "measured", picture: "/data/schematics/mini/annotations/images/p.png" });
    const capture: Annotation = { id: "c", kind: "waveform", title: "D0", capture: "captures/c.json", provenance: "synthetic", channels: [{ name: "C1", anchor: { ref: "J2", pin: "1" } }] };
    expect(describeAnnotation(loaded, createAnchorResolver(loaded), capture)).toMatchObject({ kind: "capture", capture: "captures/c.json", anchors: [{ anchor: "J2:1", channel: "C1", net: "/D0" }] });
  });

  it("reads a capture's timing and each channel's range, raw or as an envelope", () => {
    const capture: CaptureFile = {
      formatVersion: 1,
      kind: "capture",
      instrument: { vendor: "Siglent", model: "SDS1104X-E" },
      start: -2e-8,
      sampleInterval: 1e-8,
      recordLength: 8,
      channels: [
        { name: "C1", unit: "V", voltsPerDiv: 2, samples: { kind: "raw", values: [0, 5, 0.25, 4.75] } },
        { name: "C2", unit: "V", samples: { kind: "envelope", bucket: 4, min: [-1, 0], max: [1, 3] } },
      ],
    };
    expect(describeCapture(capture)).toEqual({
      instrument: "Siglent SDS1104X-E",
      start: -2e-8,
      sampleInterval: 1e-8,
      recordLength: 8,
      channels: [
        { name: "C1", unit: "V", voltsPerDiv: 2, samples: 4, min: 0, max: 5 },
        { name: "C2", unit: "V", samples: 8, envelopeOf: 4, min: -1, max: 3 },
      ],
    });
  });
});
