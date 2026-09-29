import type { Fill, Paper, Stroke, TextEffects, TitleBlock, Vec2 } from "@/tools/schematics/lib/kicad/common/KicadTypes";

export type PinElectricalType =
  | "input"
  | "output"
  | "bidirectional"
  | "tri_state"
  | "passive"
  | "free"
  | "unspecified"
  | "power_in"
  | "power_out"
  | "open_collector"
  | "open_emitter"
  | "no_connect";

export type PinShape =
  | "line"
  | "inverted"
  | "clock"
  | "inverted_clock"
  | "input_low"
  | "clock_low"
  | "output_low"
  | "edge_clock_high"
  | "non_logic";

/** Direction from the connection point toward the symbol body. */
export type PinOrientation = "right" | "up" | "left" | "down";

export interface PinAlternate {
  name: string;
  type: PinElectricalType;
  shape: PinShape;
}

/** Library pin in symbol-local coordinates (already flipped to Y down). */
export interface LibPin {
  unit: number;
  bodyStyle: number;
  type: PinElectricalType;
  shape: PinShape;
  /** Connection point. */
  at: Vec2;
  orientation: PinOrientation;
  length: number;
  name: string;
  number: string;
  nameSize: number;
  numberSize: number;
  hidden?: boolean;
  alternates?: PinAlternate[];
}

interface ShapeBase {
  stroke: Stroke;
  fill: Fill;
}

export type SchShape =
  | (ShapeBase & { kind: "arc"; start: Vec2; mid: Vec2; end: Vec2 })
  | (ShapeBase & { kind: "circle"; center: Vec2; radius: number })
  | (ShapeBase & { kind: "rectangle"; start: Vec2; end: Vec2 })
  | (ShapeBase & { kind: "polyline"; points: Vec2[] })
  | (ShapeBase & { kind: "bezier"; points: Vec2[] });

export interface SchText {
  text: string;
  at: Vec2;
  /** Degrees. */
  angle: number;
  effects: TextEffects;
}

export interface SchTextBox {
  text: string;
  /** Top-left corner. */
  at: Vec2;
  size: Vec2;
  angle: number;
  margins?: [number, number, number, number];
  stroke: Stroke;
  fill: Fill;
  effects: TextEffects;
}

/** A table cell: a text box without a border of its own, spanning columns and rows (0 where a neighbour's span covers it). */
export interface SchTableCell extends SchTextBox {
  colSpan: number;
  rowSpan: number;
}

/** `SCH_TABLE`: cells row by row, `columnCount` to a row; the table draws the lines between them. */
export interface SchTable {
  columnCount: number;
  cells: SchTableCell[];
  /** The outline, and the line under the header row. */
  border: { external: boolean; header: boolean; stroke: Stroke };
  separators: { rows: boolean; columns: boolean; stroke: Stroke };
}

/** Items of a library symbol keep the unit / body style they belong to (0 = shared). */
export interface UnitScoped {
  unit: number;
  bodyStyle: number;
}

export interface LibSymbol {
  /** Cache key as used by placed symbols (`lib_name` or `lib_id`). */
  id: string;
  power: boolean;
  pinNameOffset: number;
  hidePinNames: boolean;
  hidePinNumbers: boolean;
  unitCount: number;
  hasAlternateBodyStyle: boolean;
  inBom: boolean;
  onBoard: boolean;
  excludeFromSim: boolean;
  properties: Record<string, string>;
  unitNames: Record<number, string>;
  shapes: (SchShape & UnitScoped)[];
  texts: (SchText & UnitScoped)[];
  textBoxes: (SchTextBox & UnitScoped)[];
  pins: LibPin[];
}

export interface SchField {
  name: string;
  value: string;
  /** Absolute sheet position as stored in the file. */
  at: Vec2;
  angle: number;
  effects: TextEffects;
  showName?: boolean;
}

export interface PlacedSymbolInstance {
  /** Full KIID path of the containing sheet ("/<root>/<sheet>…"). */
  path: string;
  project: string;
  reference: string;
  unit: number;
}

export interface PlacedSymbol {
  uuid: string;
  libId: string;
  /** Key into the file's lib symbols (`lib_name ?? lib_id`). */
  libKey: string;
  at: Vec2;
  rotation: 0 | 90 | 180 | 270;
  mirror?: "x" | "y";
  unit: number;
  bodyStyle: number;
  inBom: boolean;
  onBoard: boolean;
  dnp: boolean;
  excludeFromSim: boolean;
  fields: SchField[];
  pins: { number: string; uuid?: string; alternate?: string }[];
  instances: PlacedSymbolInstance[];
}

export interface SchLine {
  uuid?: string;
  start: Vec2;
  end: Vec2;
  stroke: Stroke;
}

export interface BusEntry {
  uuid?: string;
  at: Vec2;
  size: Vec2;
  stroke: Stroke;
}

export interface Junction {
  uuid?: string;
  at: Vec2;
  diameter: number;
  color?: [number, number, number, number];
}

export interface NoConnect {
  uuid?: string;
  at: Vec2;
}

export type LabelKind = "local" | "global" | "hierarchical" | "directive";
export type LabelShape = "input" | "output" | "bidirectional" | "tri_state" | "passive" | "dot" | "round" | "diamond" | "rectangle";

export interface SchLabel {
  uuid?: string;
  kind: LabelKind;
  text: string;
  at: Vec2;
  angle: number;
  shape?: LabelShape;
  /** Directive labels only. */
  length?: number;
  effects: TextEffects;
  fields: SchField[];
}

export interface SheetPin {
  uuid?: string;
  name: string;
  shape: "input" | "output" | "bidirectional" | "tri_state" | "passive";
  at: Vec2;
  angle: number;
  effects: TextEffects;
}

export interface SheetSymbol {
  uuid: string;
  at: Vec2;
  size: Vec2;
  stroke: Stroke;
  fill: Fill;
  name: string;
  file: string;
  fields: SchField[];
  pins: SheetPin[];
  instances: { path: string; project: string; page: string }[];
}

export interface SchImage {
  uuid?: string;
  at: Vec2;
  scale: number;
  /** Base64 PNG. */
  data: string;
}

export interface SchematicFile {
  file: string;
  version: number;
  generator?: string;
  generatorVersion?: string;
  uuid: string;
  paper: Paper;
  titleBlock: TitleBlock;
  libSymbols: Record<string, LibSymbol>;
  symbols: PlacedSymbol[];
  wires: SchLine[];
  buses: SchLine[];
  /** Graphic lines drawn on the notes layer (2-point `polyline`). */
  lines: SchLine[];
  busEntries: BusEntry[];
  junctions: Junction[];
  noConnects: NoConnect[];
  labels: SchLabel[];
  texts: SchText[];
  textBoxes: SchTextBox[];
  tables: SchTable[];
  shapes: SchShape[];
  images: SchImage[];
  sheets: SheetSymbol[];
  busAliases: { name: string; members: string[] }[];
  /** Root file only: `(sheet_instances (path "/" (page "1")))`. */
  sheetInstances: { path: string; page: string }[];
  /** KiCad 6 root files: `(symbol_instances …)`, applied below version 20221002. */
  legacySymbolInstances: { path: string; reference: string; unit: number }[];
  /** Tokens that were skipped, with counts, for the import report. */
  skipped: Record<string, number>;
}
