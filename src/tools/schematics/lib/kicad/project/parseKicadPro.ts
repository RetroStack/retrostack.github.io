import type { Rgba } from "@/tools/schematics/lib/kicad/common/kicadTypes";

/** Mils to millimetres on KiCad's 100 nm schematic grid (6 mil is exactly 0.1524). */
const mils = (value: number) => Math.round(value * 254) / 10000;

export interface SchematicDrawingSettings {
  /** Default line / pen width in mm (`default_line_thickness`, mils in the file). */
  defaultLineWidth: number;
  defaultTextSize: number;
  pinSymbolSize: number;
  labelSizeRatio: number;
  textOffsetRatio: number;
  overbarOffsetRatio: number;
  junctionSizeChoice: number;
  dashLengthRatio: number;
  gapLengthRatio: number;
  intersheetRefsShow: boolean;
  intersheetRefsOwnPage: boolean;
  intersheetRefsShort: boolean;
  intersheetRefsPrefix: string;
  intersheetRefsSuffix: string;
}

export interface NetClassSettings {
  name: string;
  /** mm */
  wireWidth: number;
  /** mm */
  busWidth: number;
  lineStyle: number;
  schematicColor?: Rgba;
}

/** A class for the nets whose name the pattern matches: `*` for any run of characters, `?` for one. */
export interface NetClassPattern {
  netClass: string;
  pattern: string;
  /** The pattern is a net's name given outright, by a project of KiCad 6 or 7.0: it matches that name alone. */
  exact?: true;
}

export interface KicadProject {
  name: string;
  textVariables: Record<string, string>;
  /** Sheet uuid → sheet name, as listed by the project file. */
  sheets: [string, string][];
  drawing: SchematicDrawingSettings;
  /** 0 = no separator between reference and unit letter. */
  subpartIdSeparator: number;
  /** Character code of the first unit letter ('A' = 65). */
  subpartFirstId: number;
  schematicDrawingSheetFile?: string;
  pcbDrawingSheetFile?: string;
  netClasses: NetClassSettings[];
  /**
   * Which nets a class is for, in the order they are tried: the first that matches decides.
   * The list ends with the last entry that names a class other than Default, since what
   * follows it can change no net's class; a project with no such entry has no list.
   */
  netClassPatterns?: NetClassPattern[];
}

type Json = Record<string, unknown>;

function obj(value: unknown): Json {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Json) : {};
}

function num(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function str(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function parseCssColor(value: unknown): Rgba | undefined {
  if (typeof value !== "string") return undefined;
  const match = /^rgba?\(([^)]+)\)$/.exec(value.trim());
  if (!match) return undefined;
  const parts = match[1]!.split(",").map((p) => Number(p.trim()));
  const [r, g, b, a = 1] = parts;
  if ([r, g, b].some((c) => c === undefined || Number.isNaN(c))) return undefined;
  if (a === 0) return undefined;
  return [r!, g!, b!, a];
}

/** Parses the JSON `.kicad_pro` file; missing keys fall back to KiCad defaults. */
export function parseKicadPro(text: string, name: string): KicadProject {
  // Without a byte-order mark an editor may have left at the start, which JSON.parse refuses.
  const root = obj(JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text));
  const schematic = obj(root.schematic);
  const drawing = obj(schematic.drawing);
  const netSettings = obj(root.net_settings);

  const sheets: [string, string][] = [];
  if (Array.isArray(root.sheets)) {
    for (const entry of root.sheets) {
      if (Array.isArray(entry) && typeof entry[0] === "string") sheets.push([entry[0], String(entry[1] ?? "")]);
    }
  }

  const textVariables: Record<string, string> = {};
  for (const [key, value] of Object.entries(obj(root.text_variables))) {
    if (typeof value === "string") textVariables[key] = value;
  }

  const netClasses: NetClassSettings[] = [];
  const patterns: NetClassPattern[] = [];
  if (Array.isArray(netSettings.classes)) {
    for (const raw of netSettings.classes) {
      const cls = obj(raw);
      // KiCad 6 lists a class's nets in the class.
      const className = str(cls.name);
      if (className && Array.isArray(cls.nets)) {
        for (const net of cls.nets) if (typeof net === "string" && net) patterns.push({ netClass: className, pattern: net, exact: true });
      }
      const netClass: NetClassSettings = {
        name: str(cls.name) ?? "Default",
        wireWidth: mils(num(cls.wire_width, 6)),
        busWidth: mils(num(cls.bus_width, 12)),
        lineStyle: num(cls.line_style, 0),
      };
      const color = parseCssColor(cls.schematic_color);
      if (color) netClass.schematicColor = color;
      netClasses.push(netClass);
    }
  }
  // KiCad 7.0 keeps a table of net and class; later versions name several classes for a net, the first of which is taken.
  for (const [net, named] of Object.entries(obj(netSettings.netclass_assignments))) {
    const netClass = str(Array.isArray(named) ? named[0] : named);
    if (net && netClass) patterns.push({ netClass, pattern: net, exact: true });
  }
  if (Array.isArray(netSettings.netclass_patterns)) {
    for (const raw of netSettings.netclass_patterns) {
      const [netClass, pattern] = [str(obj(raw).netclass), str(obj(raw).pattern)];
      if (netClass && pattern) patterns.push({ netClass, pattern });
    }
  }
  const netClassPatterns = patterns.slice(0, patterns.findLastIndex((entry) => entry.netClass !== "Default") + 1);

  return {
    name,
    textVariables,
    sheets,
    drawing: {
      defaultLineWidth: mils(num(drawing.default_line_thickness, 6)),
      defaultTextSize: mils(num(drawing.default_text_size, 50)),
      pinSymbolSize: mils(num(drawing.pin_symbol_size, 25)),
      labelSizeRatio: num(drawing.label_size_ratio, 0.375),
      textOffsetRatio: num(drawing.text_offset_ratio, 0.15),
      overbarOffsetRatio: num(drawing.overbar_offset_ratio, 1.23),
      junctionSizeChoice: num(drawing.junction_size_choice, 3),
      dashLengthRatio: num(drawing.dashed_lines_dash_length_ratio, 12),
      gapLengthRatio: num(drawing.dashed_lines_gap_length_ratio, 3),
      intersheetRefsShow: drawing.intersheets_ref_show === true,
      intersheetRefsOwnPage: drawing.intersheets_ref_own_page !== false,
      intersheetRefsShort: drawing.intersheets_ref_short === true,
      intersheetRefsPrefix: typeof drawing.intersheets_ref_prefix === "string" ? drawing.intersheets_ref_prefix : "[",
      intersheetRefsSuffix: typeof drawing.intersheets_ref_suffix === "string" ? drawing.intersheets_ref_suffix : "]",
    },
    subpartIdSeparator: num(schematic.subpart_id_separator, 0),
    subpartFirstId: num(schematic.subpart_first_id, 65),
    schematicDrawingSheetFile: str(schematic.page_layout_descr_file),
    pcbDrawingSheetFile: str(obj(root.pcbnew).page_layout_descr_file),
    netClasses,
    ...(netClassPatterns.length > 0 && { netClassPatterns }),
  };
}
