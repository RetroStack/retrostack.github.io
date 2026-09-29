/** @jest-environment node */
import type { AnnotationsFile } from "@/tools/schematics/lib/annotations/annotationTypes";
import { createAnchorResolver, findOrphans, type AnchorResolution } from "@/tools/schematics/lib/annotations/resolveAnchors";
import type { Anchor } from "@/tools/schematics/lib/annotations/annotationTypes";
import { buildBundle } from "@/tools/schematics/lib/kicad/bundle/buildBundle";
import { DEFAULT_DRAWING_SHEET } from "@/tools/schematics/lib/kicad/wks/defaultDrawingSheet";
import type { LoadedProject } from "@/tools/schematics/lib/viewer/loadProject";
import { loadMini, readMini } from "@/tools/schematics/lib/viewer/__tests__/miniProject";

const BOARD = `(kicad_pcb (version 20240108) (generator "pcbnew") (paper "A4")
  (layers (0 "F.Cu" signal) (31 "B.Cu" signal))
  (net 0 "") (net 1 "/D0") (net 2 "BOARD_ONLY")
  (footprint "Lib:X" (layer "F.Cu") (uuid "fp-j2") (at 10 10)
    (property "Reference" "J2" (at 0 0 0) (layer "F.SilkS") (uuid "r-j2") (effects (font (size 1 1) (thickness 0.15))))
    (pad "1" thru_hole circle (at 0 0) (size 1.6 1.6) (drill 0.8) (layers "*.Cu") (net 1 "/D0") (uuid "p1")))
  (footprint "Lib:X" (layer "F.Cu") (uuid "fp-h1") (at 20 10)
    (property "Reference" "H1" (at 0 0 0) (layer "F.SilkS") (uuid "r-h1") (effects (font (size 1 1) (thickness 0.15))))
    (pad "1" thru_hole circle (at 0 0) (size 3 3) (drill 2) (layers "*.Cu") (net 2 "BOARD_ONLY") (uuid "p2"))))`;

let loaded: LoadedProject;
let resolve: (anchor: Anchor) => AnchorResolution;
const sch = (name: string) => loaded.netlist.nets.findIndex((n) => n.name === name);

beforeAll(async () => {
  loaded = await loadMini({ "mini.kicad_pcb": BOARD });
  resolve = createAnchorResolver(loaded);
});

describe("createAnchorResolver", () => {
  it("lands a schematic pin on its net and its pad's board net", () => {
    expect(resolve({ ref: "J2", pin: "1" })).toEqual({ ok: true, target: { sch: sch("/D0"), pcb: 1 } });
    expect(resolve({ ref: "R11", pin: "1" })).toEqual({ ok: true, target: { sch: sch("/D0") } });
  });

  it("finds pads only the board has", () => {
    expect(resolve({ ref: "H1", pin: "1" })).toEqual({ ok: true, target: { pcb: 2 } });
  });

  it("matches a net by its schematic name, else by its board name", () => {
    expect(resolve({ net: "CLK" })).toEqual({ ok: true, target: { sch: sch("CLK") } });
    expect(resolve({ net: "/D0" })).toEqual({ ok: true, target: { sch: sch("/D0"), pcb: 1 } });
    expect(resolve({ net: "BOARD_ONLY" })).toEqual({ ok: true, target: { pcb: 2 } });
  });

  it("explains anchors that fit nothing", () => {
    expect(resolve({ ref: "Z99", pin: "1" })).toEqual({ ok: false, reason: "no pin Z99:1 in the schematic or on the board" });
    expect(resolve({ net: "/NOWHERE" })).toEqual({ ok: false, reason: "no net /NOWHERE" });
  });
});

const ANNOTATIONS: AnnotationsFile = {
  formatVersion: 1,
  kind: "annotations",
  items: [
    { id: "ok", kind: "note", title: "Fine", anchors: [{ ref: "U1", pin: "5" }] },
    { id: "scope", kind: "waveform", title: "Scope", capture: "captures/scope.json", provenance: "synthetic", channels: [{ name: "C1", anchor: { ref: "U1", pin: "5" } }, { name: "C2", anchor: { ref: "U9", pin: "1" } }] },
  ],
};

describe("findOrphans", () => {
  it("lists each anchor that does not resolve, with its channel", () => {
    expect(findOrphans(ANNOTATIONS, resolve)).toEqual([{ id: "scope", anchor: "U9:1", channel: "C2", reason: "no pin U9:1 in the schematic or on the board" }]);
  });
});

describe("buildBundle with annotations", () => {
  const input = {
    id: "mini",
    name: "mini",
    source: { kind: "directory" as const, name: "mini" },
    read: readMini,
    defaultDrawingSheet: DEFAULT_DRAWING_SHEET,
  };

  it("reports orphaned anchors in the import report", async () => {
    const { report } = await buildBundle({ ...input, annotations: JSON.stringify(ANNOTATIONS) });
    expect(report.annotations).toEqual({ items: 2, orphans: [expect.objectContaining({ id: "scope", anchor: "U9:1" })] });
  });

  it("warns about an annotations file it cannot read, and still imports", async () => {
    const { report, files } = await buildBundle({ ...input, annotations: "{ not json" });
    expect(report.warnings.some((w) => w.startsWith("annotations/index.json was not checked:"))).toBe(true);
    expect(report.annotations).toBeUndefined();
    expect(files.has("netlist.json")).toBe(true);
  });
});
