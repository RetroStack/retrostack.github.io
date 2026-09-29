import type { Rgba } from "@/tools/schematics/lib/kicad/common/KicadTypes";
import { brightened, darkened } from "@/tools/schematics/lib/render/core/color";
import type { DisplayBatch } from "@/tools/schematics/lib/render/core/displayList";
import type { HighlightState, RenderPolicy } from "@/tools/schematics/lib/render/core/frame";
import { BOARD_COLORS, BOARD_OPACITY, boardLayerColor, type BoardColor } from "@/tools/schematics/lib/render/theme/defaultTheme";

/** CSS pixels per millimetre at 100 % zoom; KiCad's level-of-detail thresholds are sizes on screen. */
export const PX_PER_MM = 96 / 25.4;

/** Hole-wall thickness KiCad paints: 0.02 mm plating × `m_HoleWallPaintingMultiplier` 1.5. */
export const HOLE_WALL_THICKNESS = 0.03;

/** The side the board is viewed from; the back view is mirrored with B.Cu as the active layer. */
export type BoardSide = "front" | "back";

// Painter layers that KiCad derives from a board layer.
export const zoneLayer = (layer: string) => `zone:${layer}`;
export const padLayer = (copper: string) => `pad:${copper}`;
export const viaLayer = (copper: string) => `via:${copper}`;
export const netnameLayer = (copper: string) => `netname:${copper}`;
/** Colour role of zone fills: the layer colour at the zone opacity. */
export const zoneRole = (layer: string) => `zone:${layer}`;
/** Colour role of copper net names: white, or black on bright copper (`LoadColors`). */
export const netnameRole = (copper: string) => `netname:${copper}`;

const TECH_LAYERS = ["Mask", "SilkS", "Paste", "Adhes", "CrtYd", "Fab"];
const FRONT_TOP_EXTRAS = ["pad_fr_netnames"];
const BACK_TOP_EXTRAS = ["pad_bk_netnames"];
const ALWAYS_TOP = ["pad_netnames", "via_netnames", "via_holes", "via_holewalls", "pad_platedholes", "pad_holewalls", "npth_holes"];

/** The board layer a painter layer belongs to, for hiding layers; undefined for holes and pad labels. */
export function boardLayerOf(painterLayer: string): string | undefined {
  if (painterLayer === "pad_fr_netnames") return "F.Cu";
  if (painterLayer === "pad_bk_netnames") return "B.Cu";
  if (ALWAYS_TOP.includes(painterLayer)) return undefined;
  return painterLayer.replace(/^(zone|pad|via|netname):/, "");
}

const layerNumber = (name: string) => Number(/\d+/.exec(name)?.[0] ?? 0);

/** KiCad's `GAL_LAYER_ORDER`, top to bottom, for the painter layers this viewer draws. */
function galLayerOrder(copper: readonly string[], layers: readonly string[]): string[] {
  const withZone = (layer: string) => [layer, zoneLayer(layer)];
  const copperGroup = (cu: string, padNetnames?: string) => [
    ...(padNetnames ? [padNetnames] : []),
    netnameLayer(cu),
    padLayer(cu),
    viaLayer(cu),
    ...withZone(cu),
  ];
  const user = layers.filter((l) => /^User\.\d+$/.test(l)).sort((a, b) => layerNumber(a) - layerNumber(b));
  const inner = copper.filter((l) => l !== "F.Cu" && l !== "B.Cu");
  return [
    "pad_netnames",
    "via_netnames",
    ...["Dwgs.User", "Cmts.User", "Eco1.User", "Eco2.User", "Edge.Cuts", "Margin", ...user].flatMap(withZone),
    "via_holes",
    "via_holewalls",
    "pad_platedholes",
    "pad_holewalls",
    "npth_holes",
    ...copperGroup("F.Cu", "pad_fr_netnames"),
    ...TECH_LAYERS.flatMap((t) => withZone(`F.${t}`)),
    ...inner.flatMap((cu) => copperGroup(cu)),
    ...copperGroup("B.Cu", "pad_bk_netnames"),
    ...TECH_LAYERS.flatMap((t) => withZone(`B.${t}`)),
  ];
}

function isSideLayer(layer: string, prefix: "F." | "B."): boolean {
  const base = layer.replace(/^(zone|pad|via|netname):/, "");
  return base.startsWith(prefix);
}

/**
 * Painter layers from bottom to top. As in pcbnew with F.Cu (or B.Cu when viewed from
 * the back) active: the always-on-top hole and label layers, then the active side's
 * copper and technical layers, drawn above everything else in `GAL_LAYER_ORDER` order.
 */
export function boardLayerOrder(copper: readonly string[], layers: readonly string[], side: BoardSide): string[] {
  const order = galLayerOrder(copper, layers);
  const prefix = side === "front" ? "F." : "B.";
  const extras = side === "front" ? FRONT_TOP_EXTRAS : BACK_TOP_EXTRAS;
  const isTop = (layer: string) => ALWAYS_TOP.includes(layer) || extras.includes(layer) || isSideLayer(layer, prefix);
  return [...order.filter(isTop), ...order.filter((l) => !isTop(l))].reverse();
}

const brightness = ([r, g, b]: Rgba) => (0.299 * r + 0.587 * g + 0.117 * b) / 255;

const SPECIAL_ROLES: Record<string, BoardColor> = {
  via_holes: "via_hole",
  via_holewalls: "via_hole_walls",
  pad_holewalls: "via_hole",
  npth_holes: "non_plated_hole",
  pad_platedholes: "background",
};

/** Base colour of a colour role before highlighting. */
export function boardRoleColor(role: string): Rgba | undefined {
  if (role.startsWith("zone:")) {
    const base = boardLayerColor(role.slice(5));
    return base && [base[0], base[1], base[2], base[3] * BOARD_OPACITY.zones];
  }
  if (role.startsWith("netname:")) {
    const copper = boardLayerColor(role.slice(8));
    const light = BOARD_COLORS.track_netnames;
    return copper && brightness(copper) > 0.5 ? [255 - light[0], 255 - light[1], 255 - light[2], light[3]] : light;
  }
  const special = SPECIAL_ROLES[role];
  if (special) return BOARD_COLORS[special];
  return BOARD_COLORS[role as BoardColor] ?? boardLayerColor(role);
}

/** KiCad's board net highlight: highlighted items brightened by half, everything else darkened by half. */
export function boardPolicy(copper: readonly string[], layers: readonly string[], side: BoardSide): RenderPolicy {
  return {
    background: BOARD_COLORS.background,
    layerOrder: boardLayerOrder(copper, layers, side),
    color: (batch: DisplayBatch, state: HighlightState) => {
      const base = boardRoleColor(batch.role);
      if (!base) return null;
      if (state === "highlighted") return brightened(base, 0.5);
      if (state === "dimmed") return darkened(base, 0.5);
      return base;
    },
  };
}
