/** @jest-environment node */
import { annotationsOnNets } from "@/tools/schematics/lib/annotations/attachedAnnotations";
import type { Anchor, AnnotationsFile } from "@/tools/schematics/lib/annotations/annotationTypes";
import type { AnchorResolution } from "@/tools/schematics/lib/annotations/resolveAnchors";

const FILE: AnnotationsFile = {
  formatVersion: 1,
  kind: "annotations",
  items: [
    { id: "clock", kind: "waveform", title: "Clock", capture: "captures/clock.json", provenance: "synthetic", channels: [{ name: "C1", anchor: { ref: "Z40", pin: "6" } }, { name: "C2", anchor: { ref: "Z1", pin: "1" } }] },
    { id: "note", kind: "note", title: "Note", anchors: [{ net: "/RESET" }, { ref: "Z9", pin: "9" }] },
    { id: "board", kind: "note", title: "Board only", anchors: [{ ref: "H1", pin: "1" }] },
  ],
};

/** Z40:6 is on schematic net 1, Z1:1 on net 2, /RESET is net 3, H1:1 only on board net 7; Z9:9 is gone. */
const resolve = (anchor: Anchor): AnchorResolution => {
  const key = "net" in anchor ? anchor.net : `${anchor.ref}:${anchor.pin}`;
  const targets: Record<string, { sch?: number; pcb?: number }> = { "Z40:6": { sch: 1, pcb: 4 }, "Z1:1": { sch: 2 }, "/RESET": { sch: 3 }, "H1:1": { pcb: 7 } };
  return targets[key] ? { ok: true, target: targets[key] } : { ok: false, reason: "gone" };
};

describe("annotationsOnNets", () => {
  it("finds annotations by any anchor on the nets, keeping only the anchors that are", () => {
    expect(annotationsOnNets(FILE, resolve, new Set([1]), new Set())).toEqual([{ annotation: FILE.items[0], anchors: [{ anchor: { ref: "Z40", pin: "6" }, channel: "C1" }] }]);
    expect(annotationsOnNets(FILE, resolve, new Set([3]), new Set()).map((a) => a.annotation.id)).toEqual(["note"]);
  });

  it("matches board nets for pads only the board has, and ignores orphaned anchors", () => {
    expect(annotationsOnNets(FILE, resolve, new Set(), new Set([7])).map((a) => a.annotation.id)).toEqual(["board"]);
    expect(annotationsOnNets(FILE, resolve, new Set([99]), new Set([99]))).toEqual([]);
  });

  it("finds annotations on any pin of a selected device", () => {
    expect(annotationsOnNets(FILE, resolve, new Set(), new Set(), new Set(["Z40"])).map((a) => [a.annotation.id, a.anchors.map((x) => x.channel)])).toEqual([["clock", ["C1"]]]);
  });
});
