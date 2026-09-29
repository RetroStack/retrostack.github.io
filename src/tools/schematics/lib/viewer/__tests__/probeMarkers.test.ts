/** @jest-environment node */
import type { Anchor, Annotation, AnnotationsFile } from "@/tools/schematics/lib/annotations/annotationTypes";
import { probeMarkers } from "@/tools/schematics/lib/viewer/probeMarkers";

const file = (...items: Annotation[]): AnnotationsFile => ({ formatVersion: 1, kind: "annotations", items });
const note = (id: string, ...anchors: Anchor[]): Annotation => ({ id, kind: "note", title: id, anchors });
const capture = (id: string, channels: { name: string; anchor?: Anchor }[]): Annotation => ({
  id,
  kind: "waveform",
  title: id,
  capture: `captures/${id}.json`,
  provenance: "synthetic",
  channels,
});

describe("probeMarkers", () => {
  it("marks every annotated pin once, white for notes and in the channel's trace colour for captures", () => {
    const markers = probeMarkers(
      file(note("clock", { ref: "Z40", pin: "6" }, { ref: "R64", pin: "2" }), capture("sync", [{ name: "C2", anchor: { ref: "Z1", pin: "3" } }, { name: "C3" }])),
    );
    expect(markers).toEqual([
      { ref: "Z1", pin: "3", color: [242, 85, 201, 1] },
      { ref: "Z40", pin: "6", color: [255, 255, 255, 1] },
      { ref: "R64", pin: "2", color: [255, 255, 255, 1] },
    ]);
  });

  it("lets a probe's colour win over a note on the same pin, and the first capture over later ones", () => {
    const markers = probeMarkers(
      file(note("clock", { ref: "Z40", pin: "6" }), capture("a", [{ name: "C1", anchor: { ref: "Z40", pin: "6" } }]), capture("b", [{ name: "C4", anchor: { ref: "Z40", pin: "6" } }])),
    );
    expect(markers).toEqual([{ ref: "Z40", pin: "6", color: [242, 227, 59, 1] }]);
  });

  it("leaves out net anchors, which have no single place to mark", () => {
    expect(probeMarkers(file(note("bus", { net: "/D0" }), capture("c", [{ name: "C1", anchor: { net: "/CLK" } }])))).toEqual([]);
  });
});
