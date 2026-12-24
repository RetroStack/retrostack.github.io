import type { Rgba } from "@/tools/schematics/lib/kicad/common/kicadTypes";

// KiCad 9 "KiCad Default" colour theme (common/settings/builtin_color_themes.h),
// keyed like KiCad's colour-theme JSON.

export const SCHEMATIC_COLORS = {
  background: [245, 244, 239, 1],
  grid: [181, 181, 181, 1],
  grid_axes: [0, 0, 132, 1],
  anchor: [0, 0, 255, 1],
  aux_items: [0, 0, 0, 1],
  wire: [0, 150, 0, 1],
  bus: [0, 0, 132, 1],
  junction: [0, 150, 0, 1],
  bus_junction: [0, 0, 132, 1],
  label_local: [15, 15, 15, 1],
  label_global: [132, 0, 0, 1],
  label_hier: [114, 86, 0, 1],
  netclass_flag: [72, 72, 72, 1],
  rule_area: [255, 0, 0, 1],
  pin: [132, 0, 0, 1],
  pin_name: [0, 100, 100, 1],
  pin_number: [169, 0, 0, 1],
  reference: [0, 100, 100, 1],
  value: [0, 100, 100, 1],
  fields: [132, 0, 132, 1],
  component_outline: [132, 0, 0, 1],
  component_body: [255, 255, 194, 1],
  note: [0, 0, 194, 1],
  note_background: [0, 0, 0, 0],
  private_note: [72, 72, 255, 1],
  sheet: [132, 0, 0, 1],
  sheet_background: [255, 255, 255, 0],
  sheet_name: [0, 100, 100, 1],
  sheet_filename: [114, 86, 0, 1],
  sheet_fields: [132, 0, 132, 1],
  sheet_label: [0, 100, 100, 1],
  no_connect: [0, 0, 132, 1],
  worksheet: [132, 0, 0, 1],
  page_limits: [181, 181, 181, 1],
  brightened: [255, 0, 255, 1],
  hovered: [0, 0, 255, 1],
  hidden: [194, 194, 194, 1],
  dnp_marker: [220, 9, 13, 0.85],
  excluded_from_sim: [194, 194, 194, 0.95],
  erc_error: [230, 9, 13, 0.8],
  erc_warning: [209, 146, 0, 0.8],
  op_voltages: [132, 0, 50, 1],
  op_currents: [224, 0, 12, 1],
} satisfies Record<string, Rgba>;

export type SchematicColor = keyof typeof SCHEMATIC_COLORS;

export const BOARD_COLORS = {
  background: [0, 16, 35, 1],
  via_hole: [227, 183, 46, 1],
  via_hole_walls: [236, 236, 236, 1],
  /** KiCad draws plated pad holes in the background colour; this is the theme entry. */
  pad_plated_hole: [194, 194, 0, 1],
  non_plated_hole: [26, 196, 210, 1],
  ratsnest: [0, 248, 255, 0.35],
  anchor: [255, 38, 226, 1],
  aux_items: [255, 255, 255, 1],
  grid: [132, 132, 132, 1],
  grid_axes: [194, 194, 194, 1],
  worksheet: [200, 114, 171, 1],
  page_limits: [132, 132, 132, 1],
  track_netnames: [255, 255, 255, 0.7],
  pad_netnames: [255, 255, 255, 0.9],
  via_netnames: [50, 50, 50, 0.9],
} satisfies Record<string, Rgba>;

export type BoardColor = keyof typeof BOARD_COLORS;

/**
 * Alpha multipliers from KiCad's default `.kicad_prl` opacity settings.
 *
 * The whole table is kept as KiCad has it, on purpose, so it can be checked
 * against the file it mirrors. Only `zones` is applied today: the others are
 * 1, or belong to something this viewer does not draw.
 */
export const BOARD_OPACITY = { tracks: 1, vias: 1, pads: 1, zones: 0.6, shapes: 1, images: 0.6 } as const;

const LAYER_COLORS: Record<string, Rgba> = {
  "F.Cu": [200, 52, 52, 1],
  "B.Cu": [77, 127, 196, 1],
  "F.Adhes": [132, 0, 132, 1],
  "B.Adhes": [0, 0, 132, 1],
  "F.Paste": [180, 160, 154, 0.9],
  "B.Paste": [0, 194, 194, 0.9],
  "F.SilkS": [242, 237, 161, 1],
  "B.SilkS": [232, 178, 167, 1],
  "F.Mask": [216, 100, 255, 0.4],
  "B.Mask": [2, 255, 238, 0.4],
  "Dwgs.User": [194, 194, 194, 1],
  "Cmts.User": [89, 148, 220, 1],
  "Eco1.User": [180, 219, 210, 1],
  "Eco2.User": [216, 200, 82, 1],
  "Edge.Cuts": [208, 210, 205, 1],
  Margin: [255, 38, 226, 1],
  "F.CrtYd": [255, 38, 226, 1],
  "B.CrtYd": [38, 233, 255, 1],
  "F.Fab": [175, 175, 175, 1],
  "B.Fab": [88, 93, 132, 1],
};

const INNER_COPPER: Rgba[] = [
  [127, 200, 127, 1], [206, 125, 44, 1], [79, 203, 203, 1], [219, 98, 139, 1], [167, 165, 198, 1],
  [40, 204, 217, 1], [232, 178, 167, 1], [242, 237, 161, 1], [141, 203, 129, 1], [237, 124, 51, 1],
  [91, 195, 235, 1], [247, 111, 142, 1], [167, 165, 198, 1], [40, 204, 217, 1], [232, 178, 167, 1],
  [242, 237, 161, 1], [237, 124, 51, 1], [91, 195, 235, 1], [247, 111, 142, 1], [167, 165, 198, 1],
  [40, 204, 217, 1], [232, 178, 167, 1], [242, 237, 161, 1], [237, 124, 51, 1], [91, 195, 235, 1],
  [247, 111, 142, 1], [167, 165, 198, 1], [40, 204, 217, 1], [232, 178, 167, 1], [242, 237, 161, 1],
];

const USER_LAYER_CYCLE: Rgba[] = [
  [194, 194, 194, 1],
  [89, 148, 220, 1],
  [180, 219, 210, 1],
  [216, 200, 82, 1],
];

/** Theme colour of a board layer by its canonical KiCad name, e.g. "F.Cu", "In3.Cu", "User.2". */
export function boardLayerColor(layer: string): Rgba | undefined {
  const fixed = LAYER_COLORS[layer];
  if (fixed) return fixed;
  const inner = /^In(\d+)\.Cu$/.exec(layer);
  if (inner) return INNER_COPPER[Number(inner[1]) - 1];
  const user = /^User\.(\d+)$/.exec(layer);
  if (user) {
    const n = Number(user[1]);
    if (n < 1 || n > 45) return undefined;
    return n === 9 ? [232, 178, 167, 1] : USER_LAYER_CYCLE[(n - 1) % 4];
  }
  return undefined;
}
