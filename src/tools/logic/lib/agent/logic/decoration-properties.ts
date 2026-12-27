/**
 * What a call sets on a decoration besides its style and its words: the
 * fields of the Properties panel, each for the kinds that have it and in the
 * range the panel's field holds it to.
 *
 * `decorationPropertyChanges` turns a call's properties into the change the
 * panel would make with `updateDecoration`, or refuses them whole, so that
 * one field out of place changes nothing.
 *
 * @module tools/logic/lib/agent/logic/decoration-properties
 */

import { AgentToolError } from "@/core/agent/lib/registry";
import type { Decoration, DecorationType, Point, StrokeStyle, TextDecoration } from "@/tools/logic/lib/types";

export interface DecorationProperties {
  /** Any decoration: degrees, brought into one turn. */
  rotation?: number;
  width?: number;
  height?: number;
  radius?: number;
  radiusX?: number;
  radiusY?: number;
  cornerRadius?: number;
  borderRadius?: number;
  /** A circle or an ellipse drawn as an arc. */
  startAngle?: number;
  endAngle?: number;
  /** False makes a circle or an ellipse whole again. */
  arc?: boolean;
  start?: Point;
  end?: Point;
  controlPoint1?: Point;
  controlPoint2?: Point;
  fontFamily?: string;
  fontWeight?: TextDecoration["fontWeight"];
  fontStyle?: TextDecoration["fontStyle"];
  textDecoration?: TextDecoration["textDecoration"];
  textAnchor?: TextDecoration["textAnchor"];
  textColor?: string;
  /** A colour, or "none" for no background. */
  backgroundColor?: string;
  /** A colour, or "none" for no border. */
  borderColor?: string;
  borderWidth?: number;
  borderStyle?: StrokeStyle;
  padding?: number;
  preserveAspectRatio?: boolean;
}

type Field = keyof DecorationProperties;

/** The fields each kind has, in the order its panel shows them. Every kind has rotation as well. */
const FIELDS: Record<DecorationType, readonly Field[]> = {
  line: ["start", "end"],
  rectangle: ["width", "height", "cornerRadius"],
  circle: ["radius", "startAngle", "endAngle", "arc"],
  ellipse: ["radiusX", "radiusY", "startAngle", "endAngle", "arc"],
  text: ["fontFamily", "fontWeight", "fontStyle", "textDecoration", "textAnchor", "textColor", "backgroundColor", "borderColor", "borderWidth", "borderStyle", "padding"],
  bezier: ["start", "end", "controlPoint1", "controlPoint2"],
  image: ["width", "height", "preserveAspectRatio", "borderRadius"],
};

/** The least each size may be: the minimum of the panel's field. */
const MINIMUM: Partial<Record<DecorationType, Partial<Record<Field, number>>>> = {
  rectangle: { width: 10, height: 10 },
  circle: { radius: 10 },
  ellipse: { radiusX: 10, radiusY: 10 },
  image: { width: 20, height: 20 },
};

const withArticle = (noun: string) => `${/^[aeiou]/i.test(noun) ? "An" : "A"} ${noun}`;
const listed = (names: readonly string[]) => (names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0]);
const refuse = (message: string) => new AgentToolError("invalid-input", message);

/**
 * The change these properties make to the decoration, as the panel's fields
 * would make it. Throws `invalid-input` for a field the kind does not have or
 * a size below what the panel takes; nothing has been changed by then.
 */
export function decorationPropertyChanges(decoration: Decoration, properties: DecorationProperties): Partial<Decoration> {
  const kind = decoration.type;
  const given = (Object.keys(properties) as Field[]).filter((field) => properties[field] !== undefined);
  const foreign = given.filter((field) => field !== "rotation" && !FIELDS[kind].includes(field));
  if (foreign.length > 0) throw refuse(`${withArticle(kind)} takes ${listed(["rotation", ...FIELDS[kind]])}, not ${foreign.join(", ")}.`);
  for (const [field, minimum] of Object.entries(MINIMUM[kind] ?? {}) as [Field, number][]) {
    const value = properties[field];
    if (typeof value === "number" && value < minimum) throw refuse(`${field} is ${minimum} or more for ${withArticle(kind).toLowerCase()}, not ${value}.`);
  }

  // Stored as they are given, but for the few below.
  const changes: Record<string, unknown> = {};
  for (const field of given) changes[field] = properties[field];
  delete changes.arc;

  const { rotation, arc, startAngle, endAngle, backgroundColor, borderColor } = properties;
  if (rotation !== undefined) {
    // As the panel's field: brought into one turn, and no turn is no rotation at all.
    const turned = ((rotation % 360) + 360) % 360;
    changes.rotation = turned === 0 ? undefined : turned;
  }
  if (arc === false) {
    if (startAngle !== undefined || endAngle !== undefined) throw refuse("Give arc: false or the arc's angles, not both.");
    changes.startAngle = undefined;
    changes.endAngle = undefined;
  } else if (arc === true || startAngle !== undefined || endAngle !== undefined) {
    const now = decoration as { startAngle?: number; endAngle?: number };
    const from = startAngle ?? now.startAngle;
    const to = endAngle ?? now.endAngle;
    if (from === undefined || to === undefined) throw refuse(`${withArticle(kind)} that is whole has no arc yet: give startAngle and endAngle.`);
    changes.startAngle = from;
    changes.endAngle = to;
  }
  if (backgroundColor === "none") changes.backgroundColor = undefined;
  if (borderColor === "none") {
    // As the panel's Clear: the border goes with its width.
    changes.borderColor = undefined;
    changes.borderWidth = undefined;
  }
  return changes as Partial<Decoration>;
}
