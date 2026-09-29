import { parseXY } from "@/tools/schematics/lib/kicad/common/parseCommon";
import { isPrivate, parseSchShape, parseSchText, parseSchTextBox } from "@/tools/schematics/lib/kicad/schematic/parseSchShapes";
import type { LibPin, LibSymbol, PinAlternate, PinElectricalType, PinOrientation, PinShape } from "@/tools/schematics/lib/kicad/schematic/SchematicTypes";
import { SNode } from "@/tools/schematics/lib/kicad/sexpr/parseSexpr";

const DEFAULT_PIN_NAME_OFFSET = 0.508;
const DEFAULT_PIN_TEXT_SIZE = 1.27;

const PIN_TYPES = new Set<PinElectricalType>([
  "input",
  "output",
  "bidirectional",
  "tri_state",
  "passive",
  "free",
  "unspecified",
  "power_in",
  "power_out",
  "open_collector",
  "open_emitter",
  "no_connect",
]);

const PIN_SHAPES = new Set<PinShape>([
  "line",
  "inverted",
  "clock",
  "inverted_clock",
  "input_low",
  "clock_low",
  "output_low",
  "edge_clock_high",
  "non_logic",
]);

export function toPinType(value: unknown): PinElectricalType {
  if (value === "unconnected") return "no_connect";
  return PIN_TYPES.has(value as PinElectricalType) ? (value as PinElectricalType) : "unspecified";
}

export function toPinShape(value: unknown): PinShape {
  return PIN_SHAPES.has(value as PinShape) ? (value as PinShape) : "line";
}

function toOrientation(angle: number): PinOrientation {
  const a = ((Math.round(angle) % 360) + 360) % 360;
  if (a === 90) return "up";
  if (a === 180) return "left";
  if (a === 270) return "down";
  return "right";
}

const shownPinText = (value: string | undefined) => (value === undefined || value === "~" ? "" : value);

function parseLibPin(node: SNode, unit: number, bodyStyle: number): LibPin | undefined {
  const atNode = node.child("at");
  const at = parseXY(atNode);
  if (!at) return undefined;
  const name = node.child("name");
  const number = node.child("number");
  const pin: LibPin = {
    unit,
    bodyStyle,
    type: toPinType(node.atom(0)),
    shape: toPinShape(node.atom(1)),
    at: [at[0], -at[1] + 0],
    orientation: toOrientation(atNode?.num(2) ?? 0),
    length: node.childNum("length") ?? 2.54,
    name: shownPinText(name?.str(0)),
    number: shownPinText(number?.str(0)),
    nameSize: name?.child("effects")?.child("font")?.child("size")?.num(0) ?? DEFAULT_PIN_TEXT_SIZE,
    numberSize: number?.child("effects")?.child("font")?.child("size")?.num(0) ?? DEFAULT_PIN_TEXT_SIZE,
  };
  if (node.flag("hide")) pin.hidden = true;
  const alternates: PinAlternate[] = node
    .children("alternate")
    .map((alt) => ({ name: alt.str(0) ?? "", type: toPinType(alt.atom(1)), shape: toPinShape(alt.atom(2)) }));
  if (alternates.length > 0) pin.alternates = alternates;
  return pin;
}

/** Unit and body style from a sub-symbol name `NAME_<unit>_<bodyStyle>`. */
export function parseUnitName(name: string): { unit: number; bodyStyle: number } | undefined {
  const match = /_(\d+)_(\d+)$/.exec(name);
  return match ? { unit: Number(match[1]), bodyStyle: Number(match[2]) } : undefined;
}

function propertyNameAndValue(node: SNode): [string, string] | undefined {
  const atoms = node.atoms().map(String);
  const values = atoms[0] === "private" && atoms.length >= 3 ? atoms.slice(1) : atoms;
  return values.length >= 2 ? [values[0]!, values[1]!] : undefined;
}

function hideFlag(node: SNode | undefined): boolean {
  return node?.flag("hide") === true;
}

export function parseLibSymbol(node: SNode): LibSymbol {
  const pinNames = node.child("pin_names");
  const symbol: LibSymbol = {
    id: node.str(0) ?? "",
    power: node.child("power") !== undefined || node.hasAtom("power"),
    pinNameOffset: pinNames?.childNum("offset") ?? DEFAULT_PIN_NAME_OFFSET,
    hidePinNames: hideFlag(pinNames),
    hidePinNumbers: hideFlag(node.child("pin_numbers")),
    unitCount: 1,
    hasAlternateBodyStyle: false,
    inBom: node.flag("in_bom") ?? true,
    onBoard: node.flag("on_board") ?? true,
    excludeFromSim: node.flag("exclude_from_sim") ?? false,
    properties: {},
    unitNames: {},
    shapes: [],
    texts: [],
    textBoxes: [],
    pins: [],
  };

  for (const prop of node.children("property")) {
    const entry = propertyNameAndValue(prop);
    if (entry) symbol.properties[entry[0]] = entry[1];
  }

  const collect = (owner: SNode, unit: number, bodyStyle: number) => {
    for (const item of owner.children()) {
      if (isPrivate(item)) continue;
      if (item.head === "pin") {
        const pin = parseLibPin(item, unit, bodyStyle);
        if (pin) symbol.pins.push(pin);
      } else if (item.head === "text") {
        const text = parseSchText(item, -1, true);
        if (text) symbol.texts.push({ ...text, unit, bodyStyle });
      } else if (item.head === "text_box") {
        const box = parseSchTextBox(item, -1);
        if (box) symbol.textBoxes.push({ ...box, unit, bodyStyle });
      } else {
        const shape = parseSchShape(item, -1);
        if (shape) symbol.shapes.push({ ...shape, unit, bodyStyle });
      }
    }
  };

  collect(node, 0, 0);
  for (const sub of node.children("symbol")) {
    const scope = parseUnitName(sub.str(0) ?? "");
    if (!scope) continue;
    const unitName = sub.childStr("unit_name");
    if (unitName) symbol.unitNames[scope.unit] = unitName;
    symbol.unitCount = Math.max(symbol.unitCount, scope.unit);
    if (scope.bodyStyle > 1) symbol.hasAlternateBodyStyle = true;
    collect(sub, scope.unit, scope.bodyStyle);
  }
  return symbol;
}

export function parseLibSymbols(node: SNode | undefined): Record<string, LibSymbol> {
  const symbols: Record<string, LibSymbol> = {};
  for (const child of node?.children("symbol") ?? []) {
    const symbol = parseLibSymbol(child);
    symbols[symbol.id] = symbol;
  }
  return symbols;
}
