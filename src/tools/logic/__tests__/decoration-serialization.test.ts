/**
 * Decorations must survive a save/load round trip intact.
 *
 * Three fields were dropped in both directions - rotation, flipH, flipV - and
 * multi-segment bezier geometry was dropped as well, so a four-point curve came
 * back as a two-point one. Save wrote raw objects, so the data did reach disk
 * and was destroyed only on load; these tests pin both halves.
 */

import {
  serializeDecoration,
  deserializeDecoration,
  deserializeDecorations,
} from "@/tools/logic/lib/schematic-parser";
import type {
  Decoration,
  SerializedDecoration,
  TextDecoration,
  BezierDecoration,
  RectangleDecoration,
} from "@/tools/logic/lib/types";

const style = {
  strokeColor: "#fff",
  strokeWidth: 2,
  fillColor: "#000",
  opacity: 1,
};

function roundTrip<T extends Decoration>(decoration: T): T {
  const restored = deserializeDecoration(serializeDecoration(decoration));
  expect(restored).not.toBeNull();
  return restored as T;
}

describe("decoration round trip", () => {
  it("keeps rotation and both flips", () => {
    const rect: RectangleDecoration = {
      id: "R0",
      type: "rectangle",
      style,
      position: { x: 10, y: 20 },
      width: 30,
      height: 40,
      rotation: 90,
      flipH: true,
      flipV: true,
    };

    const restored = roundTrip(rect);
    expect(restored.rotation).toBe(90);
    expect(restored.flipH).toBe(true);
    expect(restored.flipV).toBe(true);
  });

  it("keeps every point of a multi-segment bezier", () => {
    const bezier: BezierDecoration = {
      id: "R1",
      type: "bezier",
      style,
      start: { x: 0, y: 0 },
      end: { x: 30, y: 0 },
      controlPoint1: { x: 5, y: 10 },
      controlPoint2: { x: 15, y: 10 },
      points: [
        { x: 0, y: 0 },
        { x: 10, y: 5 },
        { x: 20, y: -5 },
        { x: 30, y: 0 },
      ],
      controlPoints: [
        { cp1: { x: 5, y: 10 }, cp2: { x: 15, y: 10 } },
        { cp1: { x: 12, y: -8 }, cp2: { x: 18, y: -8 } },
        { cp1: { x: 22, y: 4 }, cp2: { x: 28, y: 4 } },
      ],
    };

    const restored = roundTrip(bezier);
    expect(restored.points).toHaveLength(4);
    expect(restored.controlPoints).toHaveLength(3);
    expect(restored.points).toEqual(bezier.points);
    expect(restored.controlPoints).toEqual(bezier.controlPoints);
  });

  it("keeps a text decoration whose text has been cleared", () => {
    const text: TextDecoration = {
      id: "R2",
      type: "text",
      style,
      position: { x: 0, y: 0 },
      text: "",
      fontSize: 12,
      fontFamily: "monospace",
    };

    // An empty string is a legal text decoration. Treating it as missing meant
    // clearing the text and saving made the decoration disappear on reload.
    const restored = deserializeDecoration(serializeDecoration(text));
    expect(restored).not.toBeNull();
    expect((restored as TextDecoration).text).toBe("");
  });

  it("skips an unreadable decoration without taking the others with it", () => {
    const good = serializeDecoration({
      id: "R3",
      type: "rectangle",
      style,
      position: { x: 1, y: 2 },
      width: 3,
      height: 4,
    } as RectangleDecoration);

    const map = deserializeDecorations([
      good,
      { id: "R4", type: "rectangle", style } as never,
    ]);

    expect(map.size).toBe(1);
    expect(map.has("R3")).toBe(true);
  });
});

/**
 * One fully-populated decoration per type. Every optional field is set so the
 * identity round trip below proves the registry entry copies all of them.
 */
const fullyPopulated: Decoration[] = [
  { id: "R10", type: "line", style, locked: true, zIndex: 3, rotation: 90, flipH: true, flipV: false, start: { x: 1, y: 2 }, end: { x: 3, y: 4 } },
  { id: "R11", type: "rectangle", style, zIndex: 1, position: { x: 1, y: 2 }, width: 30, height: 40, cornerRadius: 5 },
  { id: "R12", type: "circle", style, center: { x: 5, y: 6 }, radius: 7, startAngle: 10, endAngle: 200 },
  { id: "R13", type: "ellipse", style, center: { x: 5, y: 6 }, radiusX: 7, radiusY: 8, startAngle: 0, endAngle: 90 },
  {
    id: "R14",
    type: "text",
    style,
    position: { x: 1, y: 2 },
    text: "label",
    fontSize: 12,
    fontFamily: "monospace",
    fontWeight: "bold",
    fontStyle: "italic",
    textDecoration: "underline",
    textAnchor: "middle",
    textColor: "#123456",
    backgroundColor: "#abcdef",
    borderColor: "#fedcba",
    borderWidth: 2,
    borderStyle: "dashed",
    padding: 4,
  },
  {
    id: "R15",
    type: "bezier",
    style,
    start: { x: 0, y: 0 },
    end: { x: 20, y: 0 },
    controlPoint1: { x: 5, y: 5 },
    controlPoint2: { x: 15, y: 5 },
    points: [{ x: 0, y: 0 }, { x: 10, y: 3 }, { x: 20, y: 0 }],
    controlPoints: [
      { cp1: { x: 5, y: 5 }, cp2: { x: 8, y: 5 } },
      { cp1: { x: 12, y: -5 }, cp2: { x: 18, y: -5 } },
    ],
  },
  { id: "R16", type: "image", style, position: { x: 1, y: 2 }, width: 100, height: 50, imageData: "data:image/png;base64,AAAA", filename: "a.png", preserveAspectRatio: false, borderRadius: 6 },
];

describe("identity round trip per type", () => {
  it.each(fullyPopulated.map((d) => [d.type, d] as const))("%s comes back equal to what was saved", (_type, decoration) => {
    const restored = roundTrip(decoration);
    expect(restored).toEqual(decoration);
    // Copies, not references: editing the restored decoration must not touch the saved data.
    expect(restored).not.toBe(decoration);
    expect(restored.style).not.toBe(decoration.style);
  });

  it("survives the JSON encoding a file goes through", () => {
    for (const decoration of fullyPopulated) {
      const viaJson = JSON.parse(JSON.stringify(serializeDecoration(decoration))) as SerializedDecoration;
      expect(deserializeDecoration(viaJson)).toEqual(decoration);
    }
  });
});

describe("hostile files", () => {
  /**
   * A .json schematic is attacker-supplied input. Two hardening properties:
   * a decoration type that is an Object.prototype key must be refused like
   * any unknown type (the plain-object lookup used to return Object and
   * throw past the loader's "never throws" contract, silently swallowing the
   * load), and an image decoration's href must be an inline data URI - a
   * remote URL would beacon the viewer's IP to a third party on open and
   * taint the canvas export.
   */
  it.each(["constructor", "hasOwnProperty", "toString", "__proto__"])(
    "refuses prototype-key decoration type %s without throwing",
    (type) => {
      const hostile = {
        id: "D0",
        type,
        style,
        position: { x: 0, y: 0 },
        width: 10,
        height: 10,
      } as unknown as SerializedDecoration;

      expect(() => deserializeDecoration(hostile)).not.toThrow();
      expect(deserializeDecoration(hostile)).toBeNull();
    },
  );

  it("keeps an image frame that has no picture yet", () => {
    // A frame as the image tool draws it, before a picture is chosen. Undo, Redo,
    // Save and Open all go through here, and it was refused with the hostile ones:
    // the frame vanished at the next undo and was not in the file.
    const frame = { id: "D1", type: "image", style, position: { x: 5, y: 6 }, width: 100, height: 80, imageData: "" } as unknown as SerializedDecoration;

    expect(deserializeDecoration(frame)).toMatchObject({ id: "D1", type: "image", imageData: "", position: { x: 5, y: 6 }, width: 100, height: 80 });
  });

  it("refuses an image decoration whose href is not an inline data URI", () => {
    const base = {
      id: "D1",
      type: "image",
      style,
      position: { x: 0, y: 0 },
      width: 10,
      height: 10,
      filename: "x.png",
    };

    const remote = { ...base, imageData: "https://attacker.example/x.png" } as unknown as SerializedDecoration;
    expect(deserializeDecoration(remote)).toBeNull();

    const scheme = { ...base, imageData: "javascript:alert(1)" } as unknown as SerializedDecoration;
    expect(deserializeDecoration(scheme)).toBeNull();

    const inline = { ...base, imageData: "data:image/png;base64,AAAA" } as unknown as SerializedDecoration;
    expect(deserializeDecoration(inline)).not.toBeNull();
  });
});

/*
 * A field was checked for being there and not for what it is. A text whose
 * "text" is an object opened and was then handed to React as a child, which
 * throws: the page's error boundary took the whole editor's place. A number
 * for a text broke the Items list the same way. And a width that is a string
 * draws, and then joins "40" and a drag's 10 into "4010".
 */
describe("fields of the wrong kind", () => {
  const wrong: Array<[Decoration["type"], keyof SerializedDecoration, unknown]> = [
    ["line", "start", { x: "0", y: 0 }],
    ["line", "end", [10, 20]],
    ["rectangle", "position", { x: 1 }],
    ["rectangle", "width", "40"],
    ["rectangle", "height", Number.NaN],
    ["circle", "center", null],
    ["circle", "radius", Number.POSITIVE_INFINITY],
    ["ellipse", "radiusX", "20"],
    ["ellipse", "radiusY", {}],
    ["text", "text", {}],
    ["text", "text", 5],
    ["text", "fontSize", "14"],
    ["text", "fontFamily", 7],
    ["text", "position", "0,0"],
    ["bezier", "controlPoint1", { x: 0, y: null }],
    ["bezier", "points", "none"],
    ["bezier", "points", [{ x: 0, y: 0 }, { x: "1", y: 1 }]],
    ["bezier", "controlPoints", [{ cp1: { x: 0, y: 0 } }]],
    ["image", "width", "100"],
    ["image", "filename", { name: "x.png" }],
  ];

  it.each(wrong)("a %s whose %s is %p is rejected, without throwing", (type, field, value) => {
    const data = { ...serializeDecoration(fullyPopulated.find((d) => d.type === type)!), [field]: value } as SerializedDecoration;

    expect(() => deserializeDecoration(data)).not.toThrow();
    expect(deserializeDecoration(data)).toBeNull();
  });

  it("takes every type as the editor writes it", () => {
    for (const decoration of fullyPopulated) expect(deserializeDecoration(serializeDecoration(decoration))).toEqual(decoration);
  });

  it("takes an empty text, and a picture with no file name", () => {
    const text = serializeDecoration(fullyPopulated.find((d) => d.type === "text")!);
    const image = serializeDecoration(fullyPopulated.find((d) => d.type === "image")!);
    delete image.filename;

    expect(deserializeDecoration({ ...text, text: "" })).toMatchObject({ text: "" });
    expect(deserializeDecoration(image)).not.toBeNull();
  });

  it("refuses a curve of more points than a sheet could hold, and takes one of many", () => {
    const curve = serializeDecoration(fullyPopulated.find((d) => d.type === "bezier")!);
    const run = (count: number) => ({
      ...curve,
      points: Array.from({ length: count }, (_, i) => ({ x: i, y: 0 })),
      controlPoints: Array.from({ length: count - 1 }, (_, i) => ({ cp1: { x: i, y: 1 }, cp2: { x: i, y: 2 } })),
    });

    expect(deserializeDecoration(run(10_001))).toBeNull();
    expect(deserializeDecoration(run(2_000))).not.toBeNull();
  });
});

describe("missing required fields", () => {
  const missing: Array<[Decoration["type"], keyof SerializedDecoration]> = [
    ["line", "end"],
    ["rectangle", "height"],
    ["circle", "radius"],
    ["ellipse", "radiusY"],
    ["text", "fontFamily"],
    ["bezier", "controlPoint2"],
    ["image", "imageData"],
  ];

  it.each(missing)("a %s without %s is rejected", (type, field) => {
    const decoration = fullyPopulated.find((d) => d.type === type)!;
    const data = serializeDecoration(decoration);
    delete data[field];
    expect(deserializeDecoration(data)).toBeNull();
  });

  it("rejects a type this build does not know", () => {
    const data = { ...serializeDecoration(fullyPopulated[0]), type: "hexagon" } as unknown as SerializedDecoration;
    expect(deserializeDecoration(data)).toBeNull();
  });
});
