/** @jest-environment node */
import { annotationAnchors, checkAnnotationsFile, formatAnchor, parseAnchor, type AnnotationsFile } from "@/tools/schematics/lib/annotations/annotationTypes";

const FILE: AnnotationsFile = {
  formatVersion: 1,
  kind: "annotations",
  items: [
    { id: "clock-note", kind: "note", title: "Clock", text: "Runs at 1.774 MHz", anchors: [{ ref: "Z40", pin: "6" }, { net: "/CPU/ZCLK" }] },
    { id: "clock", kind: "waveform", title: "Clock", capture: "captures/clock.json", provenance: "synthetic", channels: [{ name: "C1", anchor: { ref: "Z40", pin: "6" } }, { name: "C2" }] },
    { id: "photo", kind: "image", title: "Screen", image: "images/photo.png", provenance: "measured", anchors: [] },
  ],
};
const withItem = (item: object) => ({ ...FILE, items: [item] });

describe("checkAnnotationsFile", () => {
  it("accepts notes, waveforms and images", () => {
    expect(checkAnnotationsFile(JSON.parse(JSON.stringify(FILE)))).toEqual(FILE);
  });

  it("names the first problem", () => {
    expect(() => checkAnnotationsFile({ ...FILE, formatVersion: 2 })).toThrow(/Unsupported annotations format 2/);
    expect(() => checkAnnotationsFile({ ...FILE, items: [FILE.items[0], FILE.items[0]] })).toThrow(/item 2 \(clock-note\): the id is used twice/);
    expect(() => checkAnnotationsFile(withItem({ ...FILE.items[0], id: "Clock Note" }))).toThrow(/"id" must be lowercase/);
    expect(() => checkAnnotationsFile(withItem({ ...FILE.items[0], anchors: [{ ref: "Z40" }] }))).toThrow(/an anchor needs "ref" and "pin", or "net"/);
    expect(() => checkAnnotationsFile(withItem({ ...FILE.items[1], provenance: "guess" }))).toThrow(/"provenance" must be/);
    expect(() => checkAnnotationsFile(withItem({ ...FILE.items[2], image: undefined }))).toThrow(/"image" is missing/);
    expect(() => checkAnnotationsFile(withItem({ ...FILE.items[0], kind: "video" }))).toThrow(/unknown kind video/);
  });
});

describe("annotationAnchors", () => {
  it("takes a waveform's anchors from its probed channels", () => {
    expect(annotationAnchors(FILE.items[1]!)).toEqual([{ anchor: { ref: "Z40", pin: "6" }, channel: "C1" }]);
    expect(annotationAnchors(FILE.items[0]!).map(({ anchor }) => formatAnchor(anchor))).toEqual(["Z40:6", "/CPU/ZCLK"]);
  });
});

describe("parseAnchor", () => {
  it("reads REF:PIN and net:<name>", () => {
    expect(parseAnchor("Z40:6")).toEqual({ ref: "Z40", pin: "6" });
    expect(parseAnchor("net:/CPU/ZCLK")).toEqual({ net: "/CPU/ZCLK" });
    expect(() => parseAnchor("Z40")).toThrow(/should be REF:PIN/);
  });
});
