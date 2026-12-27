import { pictureBudget, pngHeader } from "@/tools/schematics/lib/kicad/common/pngHeader";
import { parseColor, parseEffects, parsePaper, parsePts, parseStroke, parseTitleBlock, parseUuid, parseXY, parseFill } from "@/tools/schematics/lib/kicad/common/parseCommon";
import { parseLibSymbols } from "@/tools/schematics/lib/kicad/schematic/parseLibSymbols";
import { parseSchShape, parseSchTable, parseSchText, parseSchTextBox } from "@/tools/schematics/lib/kicad/schematic/parseSchShapes";
import type {
  LabelKind,
  LabelShape,
  PlacedSymbol,
  SchField,
  SchLabel,
  SchLine,
  SchematicFile,
  SheetPin,
  SheetSymbol,
} from "@/tools/schematics/lib/kicad/schematic/schematicTypes";
import { parseSexpr, SNode } from "@/tools/schematics/lib/kicad/sexpr/parseSexpr";

const LABEL_KINDS: Record<string, LabelKind> = {
  label: "local",
  global_label: "global",
  hierarchical_label: "hierarchical",
  directive_label: "directive",
  netclass_flag: "directive",
};

const LABEL_SHAPES = new Set<LabelShape>(["input", "output", "bidirectional", "tri_state", "passive", "dot", "round", "diamond", "rectangle"]);
const SHEET_PIN_SHAPES = new Set<SheetPin["shape"]>(["input", "output", "bidirectional", "tri_state", "passive"]);

/** Tokens that carry no geometry or connectivity for a read-only viewer. */
const IGNORED_TOKENS = new Set(["version", "generator", "generator_version", "host", "uuid", "paper", "page", "title_block", "embedded_fonts"]);

function normalizeRotation(angle: number): 0 | 90 | 180 | 270 {
  const a = ((Math.round(angle / 90) * 90) % 360 + 360) % 360;
  return a as 0 | 90 | 180 | 270;
}

export function parseField(node: SNode): SchField | undefined {
  const atoms = node.atoms().map(String);
  const values = atoms[0] === "private" && atoms.length >= 3 ? atoms.slice(1) : atoms;
  const at = parseXY(node.child("at"));
  if (values.length < 2 || !at) return undefined;
  const effects = parseEffects(node.child("effects"));
  if (node.flag("hide")) effects.hidden = true;
  const field: SchField = { name: values[0]!, value: values[1]!, at, angle: node.child("at")?.num(2) ?? 0, effects };
  if (node.flag("show_name")) field.showName = true;
  return field;
}

function parseFields(node: SNode): SchField[] {
  return node.children("property").flatMap((p) => parseField(p) ?? []);
}

function parseLine(node: SNode): SchLine | undefined {
  const pts = parsePts(node.child("pts"));
  if (pts.length < 2) return undefined;
  return { uuid: parseUuid(node), start: pts[0]!, end: pts[pts.length - 1]!, stroke: parseStroke(node.child("stroke")) };
}

function parsePlacedSymbol(node: SNode): PlacedSymbol | undefined {
  const at = parseXY(node.child("at"));
  const libId = node.childStr("lib_id");
  if (!at || !libId) return undefined;
  const mirror = node.childStr("mirror");
  const symbol: PlacedSymbol = {
    uuid: parseUuid(node) ?? "",
    libId,
    libKey: node.childStr("lib_name") ?? libId,
    at,
    rotation: normalizeRotation(node.child("at")?.num(2) ?? 0),
    unit: node.childNum("unit") ?? 1,
    bodyStyle: node.childNum("convert") ?? node.childNum("body_style") ?? 1,
    inBom: node.flag("in_bom") ?? true,
    onBoard: node.flag("on_board") ?? true,
    dnp: node.flag("dnp") ?? false,
    excludeFromSim: node.flag("exclude_from_sim") ?? false,
    fields: parseFields(node),
    pins: node.children("pin").map((pin) => {
      const entry: PlacedSymbol["pins"][number] = { number: pin.str(0) ?? "" };
      const uuid = parseUuid(pin);
      if (uuid) entry.uuid = uuid;
      const alternate = pin.childStr("alternate");
      if (alternate) entry.alternate = alternate;
      return entry;
    }),
    instances: [],
  };
  if (mirror === "x" || mirror === "y") symbol.mirror = mirror;
  for (const project of node.child("instances")?.children("project") ?? []) {
    for (const path of project.children("path")) {
      symbol.instances.push({
        path: path.str(0) ?? "",
        project: project.str(0) ?? "",
        reference: path.childStr("reference") ?? "",
        unit: path.childNum("unit") ?? symbol.unit,
      });
    }
  }
  return symbol;
}

function parseLabel(node: SNode, kind: LabelKind): SchLabel | undefined {
  const at = parseXY(node.child("at"));
  if (!at) return undefined;
  const effects = parseEffects(node.child("effects"));
  delete effects.hidden;
  const label: SchLabel = {
    uuid: parseUuid(node),
    kind,
    text: node.str(0) ?? "",
    at,
    angle: node.child("at")?.num(2) ?? 0,
    effects,
    fields: parseFields(node),
  };
  const shape = node.childStr("shape") as LabelShape | undefined;
  if (shape && LABEL_SHAPES.has(shape)) label.shape = shape;
  if (kind === "directive") label.length = node.childNum("length") ?? 2.54;
  return label;
}

function parseSheet(node: SNode): SheetSymbol | undefined {
  const at = parseXY(node.child("at"));
  const size = parseXY(node.child("size"));
  if (!at || !size) return undefined;
  const fields = parseFields(node);
  const fieldValue = (...names: string[]) =>
    fields.find((f) => names.some((n) => f.name.toLowerCase() === n.toLowerCase()))?.value ?? "";
  const pins: SheetPin[] = [];
  for (const pin of node.children("pin")) {
    const pinAt = parseXY(pin.child("at"));
    if (!pinAt) continue;
    const shape = pin.atom(1) as SheetPin["shape"];
    pins.push({
      uuid: parseUuid(pin),
      name: pin.str(0) ?? "",
      shape: SHEET_PIN_SHAPES.has(shape) ? shape : "passive",
      at: pinAt,
      angle: pin.child("at")?.num(2) ?? 0,
      effects: parseEffects(pin.child("effects")),
    });
  }
  const instances: SheetSymbol["instances"] = [];
  for (const project of node.child("instances")?.children("project") ?? []) {
    for (const path of project.children("path")) {
      instances.push({ path: path.str(0) ?? "", project: project.str(0) ?? "", page: path.childStr("page") ?? "" });
    }
  }
  return {
    uuid: parseUuid(node) ?? "",
    at,
    size,
    stroke: parseStroke(node.child("stroke")),
    fill: parseFill(node.child("fill")),
    name: fieldValue("Sheetname", "Sheet name"),
    file: fieldValue("Sheetfile", "Sheet file"),
    fields,
    pins,
    instances,
  };
}

/** Parses one `.kicad_sch` file. `file` is its path relative to the project directory. */
export function parseSchematic(text: string, file: string): SchematicFile {
  const root = parseSexpr(text);
  if (root.head !== "kicad_sch") throw new Error(`${file}: not a KiCad schematic (found '${root.head}')`);
  const result: SchematicFile = {
    file,
    version: root.childNum("version") ?? 0,
    generator: root.childStr("generator"),
    generatorVersion: root.childStr("generator_version"),
    uuid: parseUuid(root) ?? "",
    paper: parsePaper(root.child("paper") ?? root.child("page")),
    titleBlock: parseTitleBlock(root.child("title_block")),
    libSymbols: parseLibSymbols(root.child("lib_symbols")),
    symbols: [],
    wires: [],
    buses: [],
    lines: [],
    busEntries: [],
    junctions: [],
    noConnects: [],
    labels: [],
    texts: [],
    textBoxes: [],
    tables: [],
    shapes: [],
    images: [],
    sheets: [],
    busAliases: [],
    sheetInstances: [],
    legacySymbolInstances: [],
    skipped: {},
  };
  const skip = (token: string) => {
    result.skipped[token] = (result.skipped[token] ?? 0) + 1;
  };
  const pictures = pictureBudget();

  for (const node of root.children()) {
    const labelKind = LABEL_KINDS[node.head];
    if (labelKind) {
      const label = parseLabel(node, labelKind);
      if (label) result.labels.push(label);
      continue;
    }
    switch (node.head) {
      case "lib_symbols":
        break;
      case "symbol": {
        const symbol = parsePlacedSymbol(node);
        if (symbol) result.symbols.push(symbol);
        break;
      }
      case "wire":
      case "bus": {
        const line = parseLine(node);
        if (line) (node.head === "wire" ? result.wires : result.buses).push(line);
        break;
      }
      case "polyline": {
        const pts = parsePts(node.child("pts"));
        if (pts.length === 2) {
          const line = parseLine(node);
          if (line) result.lines.push(line);
        } else {
          const shape = parseSchShape(node, 1);
          if (shape) result.shapes.push(shape);
        }
        break;
      }
      case "arc":
      case "circle":
      case "rectangle":
      case "bezier": {
        const shape = parseSchShape(node, 1);
        if (shape) result.shapes.push(shape);
        break;
      }
      case "bus_entry": {
        const at = parseXY(node.child("at"));
        const size = parseXY(node.child("size"));
        if (at && size) result.busEntries.push({ uuid: parseUuid(node), at, size, stroke: parseStroke(node.child("stroke")) });
        break;
      }
      case "junction": {
        const at = parseXY(node.child("at"));
        if (at) {
          const color = parseColor(node.child("color"));
          result.junctions.push({ uuid: parseUuid(node), at, diameter: node.childNum("diameter") ?? 0, ...(color ? { color } : {}) });
        }
        break;
      }
      case "no_connect": {
        const at = parseXY(node.child("at"));
        if (at) result.noConnects.push({ uuid: parseUuid(node), at });
        break;
      }
      case "text": {
        const text = parseSchText(node, 1, false);
        if (text) result.texts.push(text);
        break;
      }
      case "text_box": {
        const box = parseSchTextBox(node, 1);
        if (box) result.textBoxes.push(box);
        break;
      }
      case "table": {
        const table = parseSchTable(node, 1);
        if (table) result.tables.push(table);
        break;
      }
      case "image": {
        const at = parseXY(node.child("at"));
        const data = node.child("data")?.atoms().map(String).join("") ?? "";
        // A picture with no place, whose data is no PNG with a size, or that declares more pixels
        // than a picture or a sheet may hold, is not drawn: the report says so.
        if (at && data && pictures.take(pngHeader(data))) result.images.push({ uuid: parseUuid(node), at, scale: node.childNum("scale") ?? 1, data });
        else skip("image");
        break;
      }
      case "sheet": {
        const sheet = parseSheet(node);
        if (sheet) result.sheets.push(sheet);
        break;
      }
      case "bus_alias":
        result.busAliases.push({ name: node.str(0) ?? "", members: node.child("members")?.atoms().map(String) ?? [] });
        break;
      case "sheet_instances":
        for (const path of node.children("path")) result.sheetInstances.push({ path: path.str(0) ?? "", page: path.childStr("page") ?? "" });
        break;
      case "symbol_instances":
        for (const path of node.children("path")) {
          result.legacySymbolInstances.push({ path: path.str(0) ?? "", reference: path.childStr("reference") ?? "", unit: path.childNum("unit") ?? 1 });
        }
        break;
      default:
        if (!IGNORED_TOKENS.has(node.head)) skip(node.head);
    }
  }
  return result;
}
