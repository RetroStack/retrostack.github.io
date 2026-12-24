import type { Paper, StrokeType, TextEffects, TitleBlock, Vec2 } from "@/tools/schematics/lib/kicad/common/kicadTypes";

export interface BoardLayer {
  /** Layer number as written in this file (renumbered between KiCad 8 and 9). */
  id: number;
  /** Canonical name, e.g. "F.Cu"; items refer to layers by this name. */
  name: string;
  type: string;
  userName?: string;
}

export interface BoardNet {
  /** Net code in the file (absent in KiCad 10 files). */
  code?: number;
  name: string;
}

interface ShapeCommon {
  width: number;
  strokeType: StrokeType;
  layer: string;
  fill: boolean;
  /** Index into `Board.nets` (copper shapes only). */
  net?: number;
  uuid?: string;
}

/**
 * Board or footprint graphic. Footprint graphics are relative to the footprint
 * origin in its un-rotated frame; board graphics are absolute.
 */
export type BoardShape =
  | (ShapeCommon & { kind: "line"; start: Vec2; end: Vec2 })
  | (ShapeCommon & { kind: "rect"; start: Vec2; end: Vec2 })
  | (ShapeCommon & { kind: "circle"; center: Vec2; radius: number })
  | (ShapeCommon & { kind: "arc"; start: Vec2; mid: Vec2; end: Vec2 })
  | (ShapeCommon & { kind: "poly"; points: Vec2[] })
  | (ShapeCommon & { kind: "curve"; points: Vec2[] });

export interface BoardText {
  /** `reference`, `value`, `user` (fp_text), a field name (property), or `text` (gr_text). */
  kind: string;
  text: string;
  /** Relative for footprint texts, absolute for board texts. */
  at: Vec2;
  /** Absolute angle in degrees, as stored in the file. */
  angle: number;
  layer: string;
  effects: TextEffects;
  hidden?: boolean;
  knockout?: boolean;
  /** Footprint texts stay upright unless `(unlocked yes)`. */
  keepUpright?: boolean;
  /** Outline-font glyphs cached by KiCad, absolute board coordinates. */
  renderCache?: Vec2[][];
  uuid?: string;
}

export type PadType = "thru_hole" | "smd" | "connect" | "np_thru_hole";

/**
 * Padstack `remove_unused_layers` / `keep_end_layers`: copper is only drawn on layers
 * where something connects, optionally always on the outer layers.
 */
export interface UnusedLayerRemoval {
  keepEndLayers: boolean;
  /** Layers the zone filler connected (`zone_layer_connections`). */
  zoneLayers: string[];
}
export type PadShape = "circle" | "rect" | "oval" | "trapezoid" | "roundrect" | "chamfered_rect" | "custom";
export type ChamferCorner = "top_left" | "top_right" | "bottom_left" | "bottom_right";

export interface Pad {
  number: string;
  type: PadType;
  shape: PadShape;
  /** Relative to the footprint origin in its un-rotated frame. */
  at: Vec2;
  /** Absolute orientation in degrees (includes the footprint rotation). */
  angle: number;
  size: Vec2;
  drill?: { oval: boolean; size: Vec2; offset?: Vec2 };
  /** Canonical layer names with wildcards expanded. */
  layers: string[];
  /** Index into `Board.nets`; 0 = unconnected. */
  net: number;
  pinFunction?: string;
  pinType?: string;
  roundrectRatio?: number;
  chamferRatio?: number;
  chamfer?: ChamferCorner[];
  rectDelta?: Vec2;
  customAnchor?: "circle" | "rect";
  /** Custom-pad primitives in the pad's own frame. */
  primitives?: BoardShape[];
  solderMaskMargin?: number;
  solderPasteMargin?: number;
  solderPasteMarginRatio?: number;
  unusedLayers?: UnusedLayerRemoval;
  uuid?: string;
}

export interface Footprint {
  uuid: string;
  libId: string;
  at: Vec2;
  angle: number;
  /** "F.Cu" or "B.Cu"; back-side children are stored already flipped. */
  layer: string;
  reference: string;
  value: string;
  /** Sheet uuids (without the root) followed by one symbol unit's uuid. */
  path?: string;
  sheetName?: string;
  sheetFile?: string;
  attributes: string[];
  properties: Record<string, string>;
  texts: BoardText[];
  graphics: BoardShape[];
  pads: Pad[];
  zones: Zone[];
  locked?: boolean;
  /** Margins for every pad that gives none of its own; where the footprint gives none either, the board's apply. */
  solderMaskMargin?: number;
  solderPasteMargin?: number;
  solderPasteMarginRatio?: number;
}

export interface Track {
  kind: "segment" | "arc";
  start: Vec2;
  end: Vec2;
  /** Arcs only. */
  mid?: Vec2;
  width: number;
  layer: string;
  net: number;
  uuid?: string;
}

export interface Via {
  at: Vec2;
  size: number;
  drill: number;
  layers: [string, string];
  viaType: "through" | "blind" | "micro";
  net: number;
  free?: boolean;
  unusedLayers?: UnusedLayerRemoval;
  uuid?: string;
}

export interface Zone {
  net: number;
  netName: string;
  layers: string[];
  name?: string;
  priority?: number;
  hatch: { style: "none" | "edge" | "full"; pitch: number };
  keepout: boolean;
  outline: Vec2[][];
  /** Filled areas per layer; KiCad stores them fractured into simple rings. */
  fills: { layer: string; points: Vec2[] }[];
  /** Pen width KiCad adds around fills of pre-KiCad-6 files (`filled_areas_thickness`). */
  fillOutlineWidth?: number;
  uuid?: string;
}

export interface Dimension {
  kind: string;
  layer: string;
  points: Vec2[];
  height?: number;
  /** Orthogonal dimensions only. */
  orientation?: "horizontal" | "vertical";
  text?: BoardText;
  width: number;
  arrowLength?: number;
  extensionHeight?: number;
  extensionOffset?: number;
  uuid?: string;
}

export interface BoardSetup {
  padToMaskClearance: number;
  solderMaskMinWidth: number;
  padToPasteClearance: number;
  padToPasteClearanceRatio: number;
}

export interface Board {
  version: number;
  generator?: string;
  generatorVersion?: string;
  thickness: number;
  setup: BoardSetup;
  paper: Paper;
  titleBlock: TitleBlock;
  layers: BoardLayer[];
  /** Index 0 is always the unconnected net "". */
  nets: BoardNet[];
  footprints: Footprint[];
  tracks: Track[];
  vias: Via[];
  zones: Zone[];
  graphics: BoardShape[];
  texts: BoardText[];
  dimensions: Dimension[];
  skipped: Record<string, number>;
}
