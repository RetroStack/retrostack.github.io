import { inflateBounds, mergeBounds, pointsBounds, rotatePoint, type Bounds } from "@/tools/schematics/lib/kicad/common/geometry";
import { expandTextVariables, unescapeKicadString, type VariableResolver } from "@/tools/schematics/lib/kicad/common/kicadText";
import { tessellateArc } from "@/tools/schematics/lib/kicad/common/parseCommon";
import type { Vec2 } from "@/tools/schematics/lib/kicad/common/kicadTypes";
import { pinKey } from "@/tools/schematics/lib/kicad/schematic/itemKeys";
import type { LibSymbol, PlacedSymbol, SchField } from "@/tools/schematics/lib/kicad/schematic/schematicTypes";
import { unitSuffix, type SubpartNaming } from "@/tools/schematics/lib/kicad/schematic/symbolNaming";
import { applyMatrix, invertMatrix, placePins, symbolMatrix, toSheet, type PlacedPin, type SymbolMatrix } from "@/tools/schematics/lib/kicad/schematic/symbolTransform";
import type { BatchStyle } from "@/tools/schematics/lib/render/core/displayList";
import { paintShape, paintTextBox } from "@/tools/schematics/lib/render/schematic/paintNotes";
import { addHit, strokeText, type SchPaintContext } from "@/tools/schematics/lib/render/schematic/schPaintContext";
import { colorRole, dimmedRole } from "@/tools/schematics/lib/render/schematic/schematicStyle";
import { clampTextPenSize, effectiveTextPenWidth, textBox, type StrokeTextAttributes } from "@/tools/schematics/lib/render/text/strokeText";

const MIL = 0.0254;
/** `TARGET_PIN_RADIUS`, half-size of the cross on no-connect pins. */
const NC_PIN_CROSS = 15 * MIL;

export interface SymbolInstance {
  reference: string;
  unit: number;
}

const FIELD_LAYER: Record<string, string> = { Reference: "reference", Value: "value" };

/** A placed symbol's fields: centred on their transformed text box (`SCH_FIELD::GetBoundingBox`). */
function paintField(ctx: SchPaintContext, field: SchField, text: string, symbol: PlacedSymbol, m: SymbolMatrix, dnp: boolean): void {
  if (field.effects.hidden || !text) return;
  const e = field.effects;
  const origin = symbol.at;
  // KiCad keeps field positions in the symbol's untransformed frame.
  const rel = applyMatrix(invertMatrix(m), [field.at[0] - origin[0], field.at[1] - origin[1]]);
  const textPos: Vec2 = [origin[0] + rel[0], origin[1] + rel[1]];
  const attrs: StrokeTextAttributes = { width: e.width, height: e.height, strokeWidth: effectiveTextPenWidth(e), angle: field.angle, hJustify: e.hJustify, vJustify: e.vJustify, italic: e.italic };
  const box = textBox(text, textPos, attrs, false);
  const a = applyMatrix(m, rotatePoint([box.minX - origin[0], box.minY - origin[1]], rel, field.angle));
  const b = applyMatrix(m, rotatePoint([box.maxX - origin[0], box.maxY - origin[1]], rel, field.angle));
  const centre: Vec2 = [origin[0] + (a[0] + b[0]) / 2, origin[1] + (a[1] + b[1]) / 2];
  const angle = m[1] !== 0 ? (field.angle === 0 || field.angle === 180 ? 90 : 0) : field.angle;
  const layer = FIELD_LAYER[field.name] ?? "fields";
  const role = colorRole(e.color, layer === "fields" ? "fields" : (layer as "reference" | "value"));
  strokeText(ctx, { layer, role: dnp ? dimmedRole(role) : role }, text, centre, {
    ...attrs,
    strokeWidth: effectiveTextPenWidth(e, ctx.style.defaultLineWidth),
    angle,
    hJustify: "center",
    vJustify: "center",
  });
}

function pinText(ctx: SchPaintContext, placed: PlacedPin, style: BatchStyle, text: string, size: number, x: number, y: number, hJustify: "left" | "center" | "right", vJustify: "top" | "center" | "bottom", pen: number): Bounds | undefined {
  // Canonical frame: pin pointing right, x from the connection point towards the body.
  let [px, py] = [x, y];
  let angle = 0;
  let h = hJustify;
  const flip = (j: typeof h) => (j === "left" ? "right" : j === "right" ? "left" : j);
  if (placed.orientation === "left") {
    px = -x;
    h = flip(h);
  } else if (placed.orientation === "up") {
    [px, py] = [y, -x];
    angle = 90;
  } else if (placed.orientation === "down") {
    [px, py] = [y, x];
    angle = 90;
    h = flip(h);
  }
  const attrs: StrokeTextAttributes = { width: size, height: size, strokeWidth: pen, angle, hJustify: h, vJustify };
  return strokeText(ctx, style, text, [placed.at[0] + px, placed.at[1] + py], attrs);
}

/** Pin line, IEEE decoration and name/number texts (`SCH_PAINTER::draw(SCH_PIN)`, `PIN_LAYOUT_CACHE`). */
function paintPin(ctx: SchPaintContext, placed: PlacedPin, lib: LibSymbol, symbol: PlacedSymbol, dnp: boolean): Bounds | undefined {
  const { pin, at: pos, root: p0 } = placed;
  if (pin.hidden) return undefined;
  // The alternate the placed symbol chose for the pin, where the library has
  // it: its type and graphic style are the pin's, as its name is (`SCH_PIN`'s
  // GetType and GetShape) and as the connectivity already reads the type. The
  // pin was drawn as the library's first definition whatever was chosen.
  const chosen = symbol.pins.find((p) => p.number === pin.number)?.alternate;
  const alternate = chosen ? pin.alternates?.find((alt) => alt.name === chosen) : undefined;
  const type = alternate?.type ?? pin.type;
  const shape = alternate?.shape ?? pin.shape;
  const key = pinKey(symbol.uuid, pin.number);
  const net = ctx.netOf(key);
  const role = (name: "pin" | "pin_name" | "pin_number") => (dnp ? dimmedRole(name) : name);
  const width = Math.max(ctx.style.defaultLineWidth, ctx.style.minPenWidth);
  const line = { layer: "device", role: role("pin"), net };
  const dir: Vec2 = [Math.sign(pos[0] - p0[0]), Math.sign(pos[1] - p0[1])];
  const at = (k: number, v: Vec2 = dir): Vec2 => [p0[0] + v[0] * k, p0[1] + v[1] * k];
  const stroke = (...points: Vec2[]) => ctx.builder.stroke(line, width, { kind: "polyline", points });
  const radius = ctx.style.pinSymbolSize > 0 ? ctx.style.pinSymbolSize : pin.numberSize / 2;
  const clock = ctx.style.pinSymbolSize > 0 ? ctx.style.pinSymbolSize : (pin.nameSize || pin.numberSize) / 2;
  const diam = radius * 2;
  const clockTriangle = () => stroke(at(clock, [dir[1], -dir[0]]), at(-clock), at(clock, [-dir[1], dir[0]]));
  const lowTriangle = () =>
    dir[1] === 0 ? stroke(at(diam, [dir[0], 0]), at(diam, [dir[0], -1]), p0) : stroke(at(diam, [0, dir[1]]), at(diam, [-1, dir[1]]), p0);

  if (type === "no_connect") {
    stroke(p0, pos);
    stroke([pos[0] - NC_PIN_CROSS, pos[1] - NC_PIN_CROSS], [pos[0] + NC_PIN_CROSS, pos[1] + NC_PIN_CROSS]);
    stroke([pos[0] + NC_PIN_CROSS, pos[1] - NC_PIN_CROSS], [pos[0] - NC_PIN_CROSS, pos[1] + NC_PIN_CROSS]);
  } else {
    switch (shape) {
      case "inverted":
      case "inverted_clock":
        if (shape === "inverted_clock") clockTriangle();
        ctx.builder.stroke(line, width, { kind: "circle", center: at(radius), radius });
        stroke(at(diam), pos);
        break;
      case "clock_low":
      case "edge_clock_high":
        clockTriangle();
        lowTriangle();
        stroke(p0, pos);
        break;
      case "clock":
        stroke(p0, pos);
        if (dir[1] === 0) stroke([p0[0], p0[1] + clock], [p0[0] - dir[0] * clock, p0[1]], [p0[0], p0[1] - clock]);
        else stroke([p0[0] + clock, p0[1]], [p0[0], p0[1] - dir[1] * clock], [p0[0] - clock, p0[1]]);
        break;
      case "input_low":
        stroke(p0, pos);
        lowTriangle();
        break;
      case "output_low":
        stroke(p0, pos);
        if (dir[1] === 0) stroke([p0[0], p0[1] - diam], at(diam, [dir[0], 0]));
        else stroke([p0[0] - diam, p0[1]], at(diam, [0, dir[1]]));
        break;
      case "non_logic": {
        const [dx, dy] = dir;
        stroke(at(-radius, [dx + dy, dy - dx]), at(radius, [dx + dy, dy - dx]));
        stroke(at(-radius, [dx - dy, dx + dy]), at(radius, [dx - dy, dx + dy]));
        stroke(p0, pos);
        break;
      }
      default:
        stroke(p0, pos);
    }
  }
  addHit(ctx, "pin", key, net, { kind: "polyline", points: [p0, pos], width });

  // Texts, positioned in the canonical right-pointing frame (x = 0 at the connection point).
  const textOffset = Math.round(24 * ctx.style.textOffsetRatio) * MIL;
  const name = unescapeKicadString(chosen ?? pin.name);
  const showName = name !== "" && !lib.hidePinNames;
  let bounds = pointsBounds([p0, pos]);
  if (!lib.hidePinNumbers && pin.number !== "") {
    const t = clampTextPenSize(width, pin.numberSize, true);
    const above = lib.pinNameOffset > 0 || !showName;
    const y = above ? -(textOffset + t / 2) : textOffset + t / 2;
    const drawn = pinText(ctx, placed, { layer: "pin_number", role: role("pin_number"), net }, unescapeKicadString(pin.number), pin.numberSize, pin.length / 2, y, "center", above ? "bottom" : "top", t);
    if (drawn) bounds = mergeBounds(bounds, drawn);
  }
  if (showName) {
    const t = clampTextPenSize(width, pin.nameSize, true);
    const inside = lib.pinNameOffset > 0;
    const drawn = inside
      ? pinText(ctx, placed, { layer: "pin_name", role: role("pin_name"), net }, name, pin.nameSize, pin.length + lib.pinNameOffset + t, 0, "left", "center", t)
      : pinText(ctx, placed, { layer: "pin_name", role: role("pin_name"), net }, name, pin.nameSize, pin.length / 2, -(textOffset + t / 2), "center", "bottom", t);
    if (drawn) bounds = mergeBounds(bounds, drawn);
  }
  return bounds;
}

/** Diagonal cross over a do-not-populate symbol, sized from its body and pins. */
function paintDnpCross(ctx: SchPaintContext, body: Bounds, all: Bounds): void {
  let mx = Math.max(body.minX - all.minX, all.maxX - body.maxX);
  let my = Math.max(body.minY - all.minY, all.maxY - body.maxY);
  mx = Math.max(mx * 0.6, my * 0.3);
  my = Math.max(my * 0.6, mx * 0.3);
  const [x0, y0, x1, y1] = [body.minX - mx, body.minY - my, body.maxX + mx, body.maxY + my];
  const style = { layer: "reference", role: "dnp_marker" };
  ctx.builder.stroke(style, 18 * MIL, { kind: "polyline", points: [[x0, y0], [x1, y1]] });
  ctx.builder.stroke(style, 18 * MIL, { kind: "polyline", points: [[x1, y0], [x0, y1]] });
}

/** KiCad 9's grey frame and wave icon for symbols excluded from simulation. */
function paintSimExclusion(ctx: SchPaintContext, body: Bounds): void {
  const w = 25 * MIL;
  const b = inflateBounds(body, w / 2);
  const style = { layer: "reference", role: "excluded_from_sim" };
  ctx.builder.stroke(style, w, { kind: "polyline", points: [[b.minX, b.minY], [b.maxX, b.minY], [b.maxX, b.maxY], [b.minX, b.maxY]], closed: true });
  const offset = 2 * w;
  const [cx, cy] = [b.maxX + offset + w, b.maxY - offset];
  ctx.builder.fill({ layer: "reference", role: "rgba:194,194,194,0.1" }, { kind: "circle", center: [cx, cy], radius: offset });
  const curve: Vec2[] = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const u = 1 - t;
    // Cubic from left to right with control points top and bottom (`DrawCurve(left, top, bottom, right)`).
    curve.push([u * u * u * (cx - offset) + 3 * u * u * t * cx + 3 * u * t * t * cx + t * t * t * (cx + offset), 3 * u * u * t * (cy + offset) + 3 * u * t * t * (cy - offset) + (u * u * u + t * t * t) * cy]);
  }
  ctx.builder.stroke(style, ctx.style.defaultLineWidth, { kind: "polyline", points: curve });
}

/** The variables that are a field of the symbol under another name. */
const FIELD_OF_VARIABLE = new Map([
  ["VALUE", "Value"],
  ["FOOTPRINT", "Footprint"],
  ["DATASHEET", "Datasheet"],
]);

/**
 * What a text on a placed symbol can name of the symbol itself
 * (`SCH_SYMBOL::ResolveTextVar`): its reference with the unit's suffix, its
 * value, footprint and datasheet, its unit, and any of its fields by name.
 * The unit is written as the reference's suffix is. Anything else is the
 * sheet's to answer.
 *
 * A text comes from a file as it is: it may name one field ten thousand
 * times, and the field may be a megabyte. So the fields are gone through
 * once, and a field's value is unescaped once, the first time it is asked
 * for: what a name costs to answer does not grow with the field. It did,
 * and before the limit on how far a text may grow could refuse the value.
 */
export function symbolVariables(symbol: PlacedSymbol, reference: string, unit: string): VariableResolver {
  // The first field of a name answers, as a search from the front found it.
  const written = new Map<string, SchField>();
  for (const field of symbol.fields) if (!written.has(field.name)) written.set(field.name, field);
  const shown = new Map<string, string>([
    ["REFERENCE", unescapeKicadString(reference)],
    ["Reference", unescapeKicadString(reference)],
    ["UNIT", unit],
  ]);
  return (name) => {
    const known = shown.get(name);
    if (known !== undefined) return known;
    const field = written.get(FIELD_OF_VARIABLE.get(name) ?? name);
    if (!field) return undefined;
    const text = unescapeKicadString(field.value);
    shown.set(name, text);
    return text;
  };
}

/** A placed symbol unit: body graphics, pins, library text, fields and DNP/simulation markers. */
export function paintSymbol(ctx: SchPaintContext, symbol: PlacedSymbol, lib: LibSymbol | undefined, instance: SymbolInstance, naming?: SubpartNaming): void {
  const m = symbolMatrix(symbol.rotation, symbol.mirror);
  const transform = (p: Vec2) => toSheet(symbol, m, p);
  // The symbol's texts read the symbol's own variables first, then the sheet's.
  // They went through the sheet's alone: ${VALUE} on a field was written out as it stands.
  const reference = instance.reference + (lib && lib.unitCount > 1 ? unitSuffix(instance.unit, naming) : "");
  const ownVariables = symbolVariables(symbol, reference, unitSuffix(instance.unit, naming));
  const expandText = (text: string) => ctx.expandText(expandTextVariables(text, ownVariables));
  const inUnit = (item: { unit: number; bodyStyle: number }) =>
    (item.unit === 0 || item.unit === instance.unit) && (item.bodyStyle === 0 || symbol.bodyStyle === 0 || item.bodyStyle === symbol.bodyStyle);
  const dnp = symbol.dnp;
  let body: Bounds | undefined;

  if (lib) {
    for (const shape of lib.shapes.filter(inUnit)) paintShape(ctx, shape, { symbol: true, transform, dimmed: dnp });
    for (const text of lib.texts.filter(inUnit)) {
      if (text.effects.hidden) continue;
      const e = text.effects;
      const shown = expandText(unescapeKicadString(text.text));
      const attrs: StrokeTextAttributes = { width: e.width, height: e.height, strokeWidth: effectiveTextPenWidth(e), angle: text.angle, hJustify: e.hJustify, vJustify: e.vJustify, italic: e.italic };
      const box = textBox(shown, text.at, attrs);
      const [a, b] = [transform(rotatePoint([box.minX, box.minY], text.at, text.angle)), transform(rotatePoint([box.maxX, box.maxY], text.at, text.angle))];
      const angle = m[1] !== 0 ? (text.angle === 0 || text.angle === 180 ? 90 : 0) : text.angle;
      strokeText(ctx, { layer: "device", role: dnp ? dimmedRole("component_outline") : colorRole(e.color, "component_outline") }, shown, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], {
        ...attrs,
        strokeWidth: effectiveTextPenWidth(e, ctx.style.defaultLineWidth),
        angle,
        hJustify: "center",
        vJustify: "center",
      });
    }
    // The symbol's text boxes. They were read and painted by nothing: the symbol lost each one's frame, fill and text.
    for (const box of lib.textBoxes.filter(inUnit)) paintTextBox(ctx, box, true, { transform, onItsSide: m[1] !== 0, dimmed: dnp, expandText });
    body = symbolBodyBounds(lib, instance.unit, symbol, transform);
    let all = body;
    for (const placed of placePins(symbol, lib, instance.unit)) {
      const pinBounds = paintPin(ctx, placed, lib, symbol, dnp);
      if (pinBounds) all = mergeBounds(all, pinBounds);
    }
    if (body) {
      addHit(ctx, "symbol", symbol.uuid, -1, { kind: "box", bounds: body });
      if (dnp && all) paintDnpCross(ctx, body, all);
      if (symbol.excludeFromSim) paintSimExclusion(ctx, body);
    }
  }

  for (const field of symbol.fields) {
    // A field that is not shown is not expanded either.
    if (field.effects.hidden) continue;
    let text = expandText(unescapeKicadString(field.value));
    if (field.name === "Reference") text = reference;
    if (field.showName) text = `${field.name}: ${text}`;
    paintField(ctx, field, text, symbol, m, dnp);
  }
}

/** How far, in millimetres, the points an arc is measured by may lie inside it. */
const BOUNDS_ARC_ERROR = 0.01;

/** Bounds of a unit's body graphics in sheet coordinates (no pins or fields). */
function symbolBodyBounds(lib: LibSymbol, unit: number, symbol: PlacedSymbol, transform: (p: Vec2) => Vec2): Bounds | undefined {
  const points: Vec2[] = [];
  for (const shape of lib.shapes) {
    if (!((shape.unit === 0 || shape.unit === unit) && (shape.bodyStyle === 0 || symbol.bodyStyle === 0 || shape.bodyStyle === symbol.bodyStyle))) continue;
    if (shape.kind === "rectangle") points.push(transform(shape.start), transform(shape.end));
    else if (shape.kind === "circle") {
      const c = transform(shape.center);
      points.push([c[0] - shape.radius, c[1] - shape.radius], [c[0] + shape.radius, c[1] + shape.radius]);
    }
    // The arc as it is drawn, and not its three points alone: one that turns
    // through three quarters of a circle bulges well past those.
    else if (shape.kind === "arc") points.push(...tessellateArc(transform(shape.start), transform(shape.mid), transform(shape.end), BOUNDS_ARC_ERROR));
    else points.push(...shape.points.map(transform));
  }
  return pointsBounds(points);
}
