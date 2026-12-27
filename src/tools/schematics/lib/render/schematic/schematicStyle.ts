import type { Rgba } from "@/tools/schematics/lib/kicad/common/kicadTypes";
import type { KicadProject, NetClassSettings } from "@/tools/schematics/lib/kicad/project/parseKicadPro";
import { desaturate, mix, withAlpha } from "@/tools/schematics/lib/render/core/color";
import type { DashRatios, LineStyle } from "@/tools/schematics/lib/render/core/dashes";
import type { DisplayBatch } from "@/tools/schematics/lib/render/core/displayList";
import type { HighlightState, RenderPolicy } from "@/tools/schematics/lib/render/core/frame";
import { SCHEMATIC_COLORS, type SchematicColor } from "@/tools/schematics/lib/render/theme/defaultTheme";

const MIL = 0.0254;
const mils = (value: number) => Math.round(value * 254) / 10000;
/** One schematic internal unit (100 nm) in millimetres. */
export const SCH_IU = 1e-4;

/** Project drawing settings resolved to millimetres, with KiCad's defaults. */
export interface SchematicStyle {
  defaultLineWidth: number;
  wireWidth: number;
  busWidth: number;
  junctionDiameter: number;
  pinSymbolSize: number;
  labelSizeRatio: number;
  textOffsetRatio: number;
  overbarHeight: number;
  dashRatios: DashRatios;
  /** KiCad's minimum pen: one pixel at 1200 dpi. */
  minPenWidth: number;
}

const JUNCTION_SIZE_MULTIPLIERS = [0, 1.7, 4, 6, 9, 12];

export function schematicStyle(project?: KicadProject): SchematicStyle {
  const drawing = project?.drawing;
  const defaultClass = project?.netClasses.find((c) => c.name === "Default");
  const wireWidth = defaultClass?.wireWidth ?? mils(6);
  return {
    defaultLineWidth: drawing?.defaultLineWidth ?? mils(6),
    wireWidth,
    busWidth: defaultClass?.busWidth ?? mils(12),
    junctionDiameter: Math.max(Math.round(wireWidth * (JUNCTION_SIZE_MULTIPLIERS[drawing?.junctionSizeChoice ?? 3] ?? 6) * 1e4) / 1e4, SCH_IU),
    pinSymbolSize: drawing?.pinSymbolSize ?? mils(25),
    labelSizeRatio: drawing?.labelSizeRatio ?? 0.375,
    textOffsetRatio: drawing?.textOffsetRatio ?? 0.15,
    overbarHeight: drawing?.overbarOffsetRatio ?? 1.23,
    dashRatios: { dash: drawing?.dashLengthRatio ?? 12, gap: drawing?.gapLengthRatio ?? 3 },
    minPenWidth: 0.0212,
  };
}

/**
 * What a net class says of the wires of its nets. A wire's own colour, width and style come
 * first, and where the class says nothing the project's defaults stand.
 */
export interface NetClassStyle {
  color?: Rgba;
  /** mm */
  wireWidth?: number;
  /** mm */
  busWidth?: number;
  lineStyle?: LineStyle;
}

/** A net class's `line_style`, as KiCad numbers them. */
const CLASS_LINE_STYLES: readonly LineStyle[] = ["solid", "dash", "dot", "dash_dot", "dash_dot_dot"];

const held = (value: number, most: number) => Math.min(most, Math.max(0, value));

/**
 * What a net class says of its wires, as the painter takes it. The class is a project
 * file's, or a bundle's that came from anywhere, so nothing of it is drawn as given: a
 * colour is held to what a colour can be, and a width that is none says nothing.
 */
export function netClassStyle(netClass: NetClassSettings): NetClassStyle {
  const style: NetClassStyle = {};
  const width = (value: unknown) => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value : undefined);
  const color: unknown = netClass.schematicColor;
  if (Array.isArray(color) && color.length >= 3 && color.slice(0, 3).every((part) => typeof part === "number" && Number.isFinite(part))) {
    const [r, g, b, a] = color as number[];
    const alpha = typeof a === "number" && Number.isFinite(a) ? held(a, 1) : 1;
    // No alpha at all is KiCad's "no colour of its own".
    if (alpha > 0) style.color = [Math.round(held(r!, 255)), Math.round(held(g!, 255)), Math.round(held(b!, 255)), alpha];
  }
  const [wireWidth, busWidth] = [width(netClass.wireWidth), width(netClass.busWidth)];
  if (wireWidth) style.wireWidth = wireWidth;
  if (busWidth) style.busWidth = busWidth;
  const lineStyle = CLASS_LINE_STYLES[netClass.lineStyle];
  if (lineStyle) style.lineStyle = lineStyle;
  return style;
}

/** Painter layers from bottom to top, following KiCad's SCH_LAYER_ORDER. */
export const SCHEMATIC_LAYERS = [
  "page_limits",
  "drawingsheet",
  "notes_background",
  "sheet_background",
  "device_background",
  "shapes_background",
  "sheet",
  "device",
  "bus",
  "wire",
  "notes",
  "sheet_fields",
  "sheet_label",
  "sheet_name",
  "sheet_filename",
  "label_local",
  "label_global",
  "label_hier",
  "no_connect",
  "junction",
  "bus_junction",
  "netclass_refs",
  "pin_name",
  "pin_number",
  "fields",
  "value",
  "reference",
] as const;

const BACKGROUND_LAYERS = new Set<string>(["notes_background", "sheet_background", "device_background", "shapes_background"]);

/** Colour role for an item: its own colour when set, else the theme entry. */
export function colorRole(color: Rgba | undefined, fallback: SchematicColor): string {
  return color ? `rgba:${color.join(",")}` : fallback;
}

/** Role of a do-not-populate item: desaturated and mixed halfway to the background. */
export function dimmedRole(role: string): string {
  return `dim:${role}`;
}

export function roleColor(role: string): Rgba | undefined {
  if (role.startsWith("dim:")) {
    const base = roleColor(role.slice(4));
    return base && mix(desaturate(base), SCHEMATIC_COLORS.background, 0.5);
  }
  if (role.startsWith("rgba:")) {
    const [r, g, b, a] = role.slice(5).split(",").map(Number);
    return [r!, g!, b!, a!];
  }
  return SCHEMATIC_COLORS[role as SchematicColor];
}

/**
 * KiCad's schematic net highlight: highlighted items turn magenta with a faint
 * magenta halo (2 px + 2 mil wider), fills of highlighted items get 20 % magenta,
 * and nothing else is dimmed.
 */
export function schematicPolicy(): RenderPolicy {
  const brightened = SCHEMATIC_COLORS.brightened;
  return {
    background: SCHEMATIC_COLORS.background,
    layerOrder: SCHEMATIC_LAYERS,
    color: (batch: DisplayBatch, state: HighlightState) => {
      const base = roleColor(batch.role);
      if (!base || base[3] === 0) return null;
      if (state !== "highlighted") return base;
      return BACKGROUND_LAYERS.has(batch.layer) ? withAlpha(brightened, 0.2) : brightened;
    },
    halo: (batch) => (BACKGROUND_LAYERS.has(batch.layer) ? null : { color: withAlpha(brightened, 0.15), extraWidth: 2 * MIL, extraPixels: 2 }),
  };
}
