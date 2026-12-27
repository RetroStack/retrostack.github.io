/**
 * What a call may set on a decoration besides its style and its words: what
 * the Properties panel's fields set, each for the kinds that have it, in the
 * range the field holds it to.
 *
 * An agent could not set any of it. To resize a rectangle it drew another,
 * which is another decoration: a new id, on top, unlocked and in no group.
 */
import { AgentToolError } from "@/core/agent/lib/registry";
import { decorationPropertyChanges, type DecorationProperties } from "@/tools/logic/lib/agent/logic/decoration-properties";
import type { BezierDecoration, CircleDecoration, Decoration, DecorationStyle, EllipseDecoration, ImageDecoration, LineDecoration, RectangleDecoration, TextDecoration } from "@/tools/logic/lib/types";

const style: DecorationStyle = { strokeColor: "#fff", strokeWidth: 2, opacity: 1 };
const RECTANGLE: RectangleDecoration = { id: "R0", type: "rectangle", style, position: { x: 0, y: 0 }, width: 100, height: 50 };
const CIRCLE: CircleDecoration = { id: "R1", type: "circle", style, center: { x: 0, y: 0 }, radius: 40 };
const ELLIPSE: EllipseDecoration = { id: "R2", type: "ellipse", style, center: { x: 0, y: 0 }, radiusX: 60, radiusY: 30 };
const TEXT: TextDecoration = { id: "R3", type: "text", style, position: { x: 0, y: 0 }, text: "Note", fontSize: 14, fontFamily: "sans-serif", borderColor: "#fff", borderWidth: 2 };
const LINE: LineDecoration = { id: "R4", type: "line", style, start: { x: 0, y: 0 }, end: { x: 50, y: 0 } };
const BEZIER: BezierDecoration = { id: "R5", type: "bezier", style, start: { x: 0, y: 0 }, end: { x: 90, y: 0 }, controlPoint1: { x: 30, y: 20 }, controlPoint2: { x: 60, y: 20 } };
const IMAGE: ImageDecoration = { id: "R6", type: "image", style, position: { x: 0, y: 0 }, width: 120, height: 80, imageData: "data:image/png;base64,AAAA" };

const changes = (decoration: Decoration, properties: DecorationProperties) => decorationPropertyChanges(decoration, properties);
const refusal = (decoration: Decoration, properties: DecorationProperties) => {
  try {
    changes(decoration, properties);
  } catch (error) {
    expect(error).toBeInstanceOf(AgentToolError);
    expect((error as AgentToolError).code).toBe("invalid-input");
    return (error as AgentToolError).message;
  }
  throw new Error("It was taken.");
};

describe("a decoration's size", () => {
  it("is a rectangle's width, height and corner radius", () => {
    expect(changes(RECTANGLE, { width: 240, height: 80, cornerRadius: 6 })).toEqual({ width: 240, height: 80, cornerRadius: 6 });
  });

  it("is a circle's radius, an ellipse's two, and an image frame's width and height", () => {
    expect(changes(CIRCLE, { radius: 55 })).toEqual({ radius: 55 });
    expect(changes(ELLIPSE, { radiusX: 90, radiusY: 45 })).toEqual({ radiusX: 90, radiusY: 45 });
    expect(changes(IMAGE, { width: 200, height: 150, borderRadius: 8, preserveAspectRatio: false })).toEqual({ width: 200, height: 150, borderRadius: 8, preserveAspectRatio: false });
  });

  it("is held to what the panel's field takes, and the call is told the range", () => {
    expect(refusal(RECTANGLE, { width: 5 })).toBe("width is 10 or more for a rectangle, not 5.");
    expect(refusal(IMAGE, { height: 12 })).toBe("height is 20 or more for an image, not 12.");
    expect(refusal(CIRCLE, { radius: 3 })).toBe("radius is 10 or more for a circle, not 3.");
  });

  it("names only what was given: a field left out keeps its value", () => {
    expect(changes(RECTANGLE, { width: 240 })).toEqual({ width: 240 });
    expect(changes(RECTANGLE, {})).toEqual({});
  });
});

describe("a field the kind does not have", () => {
  it("is refused, with the ones it has", () => {
    expect(refusal(RECTANGLE, { radius: 40 })).toBe("A rectangle takes rotation, width, height and cornerRadius, not radius.");
    expect(refusal(LINE, { width: 40, fontWeight: "bold" })).toBe("A line takes rotation, start and end, not width, fontWeight.");
    expect(refusal(TEXT, { width: 40 })).toMatch(/^A text takes rotation, fontFamily, fontWeight, .* and padding, not width\.$/);
  });
});

describe("rotation", () => {
  it("is for every kind, and is brought into a turn as the panel's field brings it", () => {
    for (const decoration of [RECTANGLE, CIRCLE, ELLIPSE, TEXT, LINE, BEZIER, IMAGE]) {
      expect(changes(decoration, { rotation: 90 })).toEqual({ rotation: 90 });
    }
    expect(changes(RECTANGLE, { rotation: 450 })).toEqual({ rotation: 90 });
    expect(changes(RECTANGLE, { rotation: -90 })).toEqual({ rotation: 270 });
  });

  it("is taken off at no turn at all, which is how a decoration that is not turned is kept", () => {
    expect(changes({ ...RECTANGLE, rotation: 45 }, { rotation: 0 })).toEqual({ rotation: undefined });
    expect(changes({ ...RECTANGLE, rotation: 45 }, { rotation: 360 })).toEqual({ rotation: undefined });
  });
});

describe("an arc", () => {
  it("is made of a whole circle or ellipse by its two angles", () => {
    expect(changes(CIRCLE, { startAngle: 0, endAngle: 270 })).toEqual({ startAngle: 0, endAngle: 270 });
    expect(changes(ELLIPSE, { startAngle: 90, endAngle: 450 })).toEqual({ startAngle: 90, endAngle: 450 });
  });

  it("takes one angle once it is an arc, and needs both while it is whole", () => {
    expect(changes({ ...CIRCLE, startAngle: 0, endAngle: 270 }, { endAngle: 180 })).toEqual({ startAngle: 0, endAngle: 180 });
    expect(refusal(CIRCLE, { endAngle: 180 })).toBe("A circle that is whole has no arc yet: give startAngle and endAngle.");
  });

  it("is made whole again by arc: false, which goes with no angle", () => {
    expect(changes({ ...CIRCLE, startAngle: 0, endAngle: 270 }, { arc: false })).toEqual({ startAngle: undefined, endAngle: undefined });
    expect(refusal(CIRCLE, { arc: false, startAngle: 10 })).toBe("Give arc: false or the arc's angles, not both.");
  });
});

describe("a text's formatting", () => {
  it("is its face, weight, slant, lines, alignment, colours, border and padding", () => {
    const formatting: DecorationProperties = {
      fontFamily: "Georgia, serif",
      fontWeight: "bold",
      fontStyle: "italic",
      textDecoration: "underline",
      textAnchor: "middle",
      textColor: "#00ff00",
      backgroundColor: "#101010",
      borderColor: "#ff0000",
      borderWidth: 3,
      borderStyle: "dashed",
      padding: 12,
    };

    expect(changes(TEXT, formatting)).toEqual(formatting);
  });

  it("takes the background off at none, and the border with its width", () => {
    expect(changes({ ...TEXT, backgroundColor: "#101010" }, { backgroundColor: "none" })).toEqual({ backgroundColor: undefined });
    expect(changes(TEXT, { borderColor: "none" })).toEqual({ borderColor: undefined, borderWidth: undefined });
  });
});

describe("a line's and a curve's points", () => {
  it("are the two ends of a line, and a curve's ends and control points", () => {
    expect(changes(LINE, { start: { x: 10, y: 10 }, end: { x: 80, y: 40 } })).toEqual({ start: { x: 10, y: 10 }, end: { x: 80, y: 40 } });
    expect(changes(BEZIER, { controlPoint1: { x: 20, y: -30 }, controlPoint2: { x: 70, y: -30 } })).toEqual({ controlPoint1: { x: 20, y: -30 }, controlPoint2: { x: 70, y: -30 } });
  });
});
