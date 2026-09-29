import type { Vec2 } from "@/tools/schematics/lib/kicad/common/KicadTypes";
import { Connection } from "@/tools/schematics/lib/kicad/connectivity/connection";
import { sheetItems, type ConnItem, type SymbolPin } from "@/tools/schematics/lib/kicad/connectivity/schItems";
import type { SubgraphContext } from "@/tools/schematics/lib/kicad/connectivity/subgraph";
import { parseSchematic } from "@/tools/schematics/lib/kicad/schematic/parseSchematic";
import type { SchematicFile } from "@/tools/schematics/lib/kicad/schematic/SchematicTypes";
import type { SheetInstance } from "@/tools/schematics/lib/kicad/schematic/sheetHierarchy";

export const font = `(effects (font (size 1.27 1.27)))`;
export const stroke = `(stroke (width 0) (type default))`;

const libPin = (type: string, [x, y, angle]: [number, number, number], name: string, number: string, hide = "") =>
  `(pin ${type} line (at ${x} ${y} ${angle}) (length 1.27) ${hide} (name "${name}" ${font}) (number "${number}" ${font}))`;

/**
 * R: unnamed pins. X: a no-connect pin and a pin with an alternate. G: two units.
 * DUP: a repeated pin name. +5V: power symbol. IC: a hidden power pin.
 */
const LIB = `(lib_symbols
  (symbol "T:R" (in_bom yes) (on_board yes) (property "Reference" "R" (at 0 0 0) ${font})
    (symbol "R_1_1" ${libPin("passive", [0, 2.54, 270], "~", "1")} ${libPin("passive", [0, -2.54, 90], "~", "2")}))
  (symbol "T:X" (in_bom yes) (on_board yes) (property "Reference" "U" (at 0 0 0) ${font})
    (symbol "X_1_1" ${libPin("no_connect", [0, 2.54, 270], "NC", "1")}
      (pin bidirectional line (at 0 -2.54 90) (length 1.27) (name "IO" ${font}) (number "2" ${font}) (alternate "SDA" open_collector line))))
  (symbol "T:G" (in_bom yes) (on_board yes) (property "Reference" "U" (at 0 0 0) ${font})
    (symbol "G_1_1" ${libPin("input", [-5.08, 0, 0], "A", "1")} ${libPin("output", [5.08, 0, 180], "Y", "2")})
    (symbol "G_2_1" ${libPin("input", [-5.08, 0, 0], "A", "3")} ${libPin("output", [5.08, 0, 180], "Y", "4")}))
  (symbol "T:DUP" (in_bom yes) (on_board yes) (property "Reference" "U" (at 0 0 0) ${font})
    (symbol "DUP_1_1" ${libPin("passive", [0, 5.08, 270], "GND", "1")} ${libPin("passive", [0, -5.08, 90], "GND", "2")} ${libPin("input", [-5.08, 0, 0], "IN", "3")}))
  (symbol "power:+5V" (power) (in_bom yes) (on_board yes) (property "Reference" "#PWR" (at 0 0 0) ${font}) (property "Value" "+5V" (at 0 0 0) ${font})
    (symbol "+5V_1_1" ${libPin("power_in", [0, 0, 90], "+5V", "1", "hide")}))
  (symbol "T:IC" (in_bom yes) (on_board yes) (property "Reference" "U" (at 0 0 0) ${font})
    (symbol "IC_1_1" ${libPin("power_in", [0, 5.08, 270], "VCC", "14", "hide")} ${libPin("input", [-5.08, 0, 0], "IN", "1")})))`;

export const ROOT: SheetInstance = { path: "/root", humanPath: "/", name: "Root", file: "t.kicad_sch", page: "1", depth: 0 };

export const parseSheet = (items: string) => parseSchematic(`(kicad_sch (version 20231120) (generator "eeschema") (uuid "root") (paper "A4") ${LIB} ${items})`, "t.kicad_sch");

export const line = (kind: "wire" | "bus", id: string, [x1, y1]: Vec2, [x2, y2]: Vec2) => `(${kind} (pts (xy ${x1} ${y1}) (xy ${x2} ${y2})) ${stroke} (uuid "${id}"))`;
export const junction = (id: string, [x, y]: Vec2) => `(junction (at ${x} ${y}) (diameter 0) (color 0 0 0 0) (uuid "${id}"))`;

export function label(id: string, text: string, [x, y]: Vec2, kind: "label" | "global_label" | "hierarchical_label" = "label") {
  const shape = kind === "label" ? "" : "(shape input)";
  return `(${kind} "${text}" ${shape} (at ${x} ${y} 0) ${font} (uuid "${id}"))`;
}

export function symbol(id: string, lib: string, ref: string, [x, y]: Vec2, { unit = 1, value = "", pins = "" } = {}) {
  return `(symbol (lib_id "${lib}") (at ${x} ${y} 0) (unit ${unit}) (in_bom yes) (on_board yes) (dnp no) (uuid "${id}")
    (property "Reference" "${ref}" (at ${x} ${y} 0) ${font}) (property "Value" "${value}" (at ${x} ${y} 0) ${font}) ${pins}
    (instances (project "t" (path "/root" (reference "${ref}") (unit ${unit})))))`;
}

export function sheetSymbol(id: string, [x, y]: Vec2, pins: { id: string; name: string; shape: string; at: Vec2 }[]) {
  const pinText = pins.map((p) => `(pin "${p.name}" ${p.shape} (at ${p.at[0]} ${p.at[1]} 180) ${font} (uuid "${p.id}"))`).join(" ");
  return `(sheet (at ${x} ${y}) (size 20 10) ${stroke} (fill (color 0 0 0 0)) (uuid "${id}")
    (property "Sheetname" "S" (at ${x} ${y} 0) ${font}) (property "Sheetfile" "s.kicad_sch" (at ${x} ${y} 0) ${font}) ${pinText})`;
}

/** A sheet's items by key; split lines keep their first piece. */
export function itemsByKey(file: SchematicFile, instance = ROOT): Map<string, ConnItem> {
  const items = new Map<string, ConnItem>();
  for (const item of sheetItems(file, instance)) if (!items.has(item.key)) items.set(item.key, item);
  return items;
}

export function pinOf(items: Map<string, ConnItem>, key: string): SymbolPin {
  const item = items.get(key);
  if (item?.kind !== "pin") throw new Error(`${key} is not a pin`);
  return item.pin;
}

/** Item connections start empty, as `InitializeConnection` leaves them. */
export function testContext(aliases: Map<string, string[]> = new Map()): SubgraphContext {
  const connections = new Map<ConnItem, Connection>();
  return {
    aliases,
    connectionOf(item) {
      let connection = connections.get(item);
      if (!connection) connections.set(item, (connection = new Connection(item, ROOT, aliases)));
      return connection;
    },
  };
}
