import type { Bounds } from "@/tools/schematics/lib/kicad/common/geometry";
import type { StrokeType, Vec2 } from "@/tools/schematics/lib/kicad/common/kicadTypes";
import { dashPath, dashPattern, type LineStyle } from "@/tools/schematics/lib/render/core/dashes";
import { DisplayListBuilder, type BatchStyle } from "@/tools/schematics/lib/render/core/displayList";
import type { HitItem, HitShape } from "@/tools/schematics/lib/render/core/hitIndex";
import type { NetClassStyle, SchematicStyle } from "@/tools/schematics/lib/render/schematic/schematicStyle";
import { layoutStrokeText, type StrokeTextAttributes } from "@/tools/schematics/lib/render/text/strokeText";

export type SchHitKind = "pin" | "sheetPin" | "label" | "junction" | "wire" | "bus" | "busEntry" | "noConnect" | "symbol" | "sheet";

export interface SchHit {
  kind: SchHitKind;
  /** Item key (itemKeys.ts); symbols and sheets use their uuid. */
  key: string;
  net: number;
}

// Pins win over everything, symbol and sheet bodies only when nothing else is near.
const HIT_PRIORITY: Record<SchHitKind, number> = {
  pin: 0,
  sheetPin: 1,
  label: 2,
  junction: 3,
  wire: 4,
  bus: 4,
  busEntry: 4,
  noConnect: 5,
  symbol: 6,
  sheet: 6,
};

export interface SchPaintOptions {
  /** View-local net index for an item key; -1 when unknown. */
  netOf?: (key: string) => number;
  /** Whether the item's connection is a bus (labels and junctions switch to bus colours). */
  isBus?: (key: string) => boolean;
  /** Expands text variables in shown text. */
  expandText?: (text: string) => string;
  /** The project's intersheet references; without it, a global label's fields are drawn as the file has them. */
  intersheetRefs?: IntersheetRefs;
  /** How the class of a net draws its wires; nothing for a net whose class says nothing. */
  netClassOf?: (net: number) => NetClassStyle | undefined;
}

/** Beside a global label, the pages its name is on. */
export interface IntersheetRefs {
  /** Whether the project shows them: it decides for a global label's first field, whatever the file's own flag says. */
  show: boolean;
  /** What `${INTERSHEET_REFS}` stands for on a global label that shows `label`. */
  text(label: string): string;
}

export interface SchPaintContext {
  readonly builder: DisplayListBuilder;
  readonly hits: HitItem<SchHit>[];
  readonly style: SchematicStyle;
  netOf(key: string): number;
  isBus(key: string): boolean;
  expandText(text: string): string;
  readonly intersheetRefs?: IntersheetRefs;
  netClassOf(net: number): NetClassStyle | undefined;
}

export function createSchPaintContext(style: SchematicStyle, options: SchPaintOptions = {}): SchPaintContext {
  return {
    builder: new DisplayListBuilder(),
    hits: [],
    style,
    netOf: options.netOf ?? (() => -1),
    isBus: options.isBus ?? (() => false),
    expandText: options.expandText ?? ((text) => text),
    intersheetRefs: options.intersheetRefs,
    netClassOf: options.netClassOf ?? (() => undefined),
  };
}

export function addHit(ctx: SchPaintContext, kind: SchHitKind, key: string, net: number, shape: HitShape): void {
  ctx.hits.push({ shape, priority: HIT_PRIORITY[kind], area: kind === "symbol" || kind === "sheet", data: { kind, key, net } });
}

export function lineStyleOf(type: StrokeType): LineStyle {
  return type === "default" ? "solid" : type;
}

/** Strokes a path; non-solid styles are dashed per KiCad, restarting the pattern for each call. */
export function strokePath(ctx: SchPaintContext, style: BatchStyle, width: number, points: Vec2[], lineStyle: LineStyle = "solid", closed = false): void {
  if (lineStyle === "solid") {
    ctx.builder.stroke(style, width, { kind: "polyline", points, closed });
    return;
  }
  const path = closed ? [...points, points[0]!] : points;
  for (const piece of dashPath(path, dashPattern(lineStyle, width, ctx.style.dashRatios))) {
    ctx.builder.stroke(style, width, { kind: "polyline", points: piece });
  }
}

/** Draws stroke-font text and returns the bounds of its strokes. */
export function strokeText(ctx: SchPaintContext, style: BatchStyle, text: string, position: Vec2, attrs: StrokeTextAttributes): Bounds | undefined {
  const layout = layoutStrokeText(text, position, { overbarHeight: ctx.style.overbarHeight, ...attrs });
  for (const stroke of layout.strokes) ctx.builder.stroke(style, attrs.strokeWidth, { kind: "polyline", points: stroke });
  return layout.strokes.length > 0 ? layout.bounds : undefined;
}
