import type { Vec2 } from "@/tools/schematics/lib/kicad/common/KicadTypes";
import { pinKey, schItemKey } from "@/tools/schematics/lib/kicad/schematic/itemKeys";
import type { LibPin, LibSymbol, PinElectricalType, PlacedSymbol, SchematicFile, SchLabel, SheetPin, SheetSymbol } from "@/tools/schematics/lib/kicad/schematic/SchematicTypes";
import { resolveSymbolInstance, type SheetInstance } from "@/tools/schematics/lib/kicad/schematic/sheetHierarchy";
import { placePins } from "@/tools/schematics/lib/kicad/schematic/symbolTransform";

/** A point in schematic internal units (100 nm); KiCad compares connection points exactly. */
export type Pt = readonly [number, number];

const toIU = (mm: number) => Math.round(mm * 1e4);
const iu = ([x, y]: Vec2): Pt => [toIU(x), toIU(y)];
const samePoint = (a: Pt, b: Pt) => a[0] === b[0] && a[1] === b[1];

/** Bus pen (12 mil) while connectivity is being built, when a bus has no width of its own. */
const DEFAULT_BUS_WIDTH = toIU(0.3048);

/** A symbol pin as it exists for one placed unit on one sheet instance. */
export interface SymbolPin {
  symbol: PlacedSymbol;
  lib: LibSymbol;
  libPin: LibPin;
  reference: string;
  unit: number;
  /** Electrical type and shown name, honouring an alternate pin function. */
  type: PinElectricalType;
  name: string;
  /** All pins of the placed unit, this one included. */
  siblings: SymbolPin[];
}

export type ConnItem =
  | { kind: "wire" | "bus"; key: string; a: Pt; b: Pt; width: number }
  | { kind: "busEntry"; key: string; a: Pt; b: Pt }
  | { kind: "junction"; key: string; at: Pt; bus: boolean }
  | { kind: "noConnect"; key: string; at: Pt }
  | { kind: "label"; key: string; at: Pt; label: SchLabel }
  | { kind: "sheetPin"; key: string; at: Pt; sheet: SheetSymbol; pin: SheetPin }
  | { kind: "pin"; key: string; at: Pt; pin: SymbolPin };

type Line = { index: number; bus: boolean; a: Pt; b: Pt; width: number };

/** `IsPointOnSegment`: exactly collinear and within the segment. */
function onSegment(p: Pt, a: Pt, b: Pt): boolean {
  if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) !== 0) return false;
  return p[0] >= Math.min(a[0], b[0]) && p[0] <= Math.max(a[0], b[0]) && p[1] >= Math.min(a[1], b[1]) && p[1] <= Math.max(a[1], b[1]);
}

const roundAway = (v: number) => Math.sign(v) * Math.round(Math.abs(v));

/** `TestSegmentHit`, including its integer nearest point and `< dist + 1` final test. */
function segmentHit(p: Pt, a: Pt, b: Pt, dist: number): boolean {
  const [xmin, xmax] = [Math.min(a[0], b[0]), Math.max(a[0], b[0])];
  const [ymin, ymax] = [Math.min(a[1], b[1]), Math.max(a[1], b[1])];
  if (ymin - p[1] > dist || p[1] - ymax > dist || xmin - p[0] > dist || p[0] - xmax > dist) return false;
  if (a[0] === b[0] && p[1] > ymin && p[1] < ymax) return Math.abs(a[0] - p[0]) <= dist;
  if (a[1] === b[1] && p[0] > xmin && p[0] < xmax) return Math.abs(a[1] - p[1]) <= dist;
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const lengthSq = dx * dx + dy * dy;
  const t = (p[0] - a[0]) * dx + (p[1] - a[1]) * dy;
  const near = lengthSq === 0 || t <= 0 ? a : t >= lengthSq ? b : [a[0] + roundAway((t * dx) / lengthSq), a[1] + roundAway((t * dy) / lengthSq)];
  return (near[0] - p[0]) ** 2 + (near[1] - p[1]) ** 2 < (dist + 1) ** 2;
}

/** `SCH_SCREEN::GetBus`: a bus through the point, within 1 IU plus half its pen. */
const busAt = (buses: Line[], p: Pt) =>
  buses.some((bus) => samePoint(p, bus.a) || samePoint(p, bus.b) || segmentHit(p, bus.a, bus.b, 1 + Math.floor(bus.width / 2)));

/**
 * The load-time `BreakSegmentsOnJunctions`: wires and buses are split where a junction
 * or either end of a bus entry lies on their interior.
 */
function splitAt(a: Pt, b: Pt, cuts: Pt[]): [Pt, Pt][] {
  let parts: [Pt, Pt][] = [[a, b]];
  for (const cut of cuts) {
    parts = parts.flatMap(([s, e]): [Pt, Pt][] => (!samePoint(s, cut) && !samePoint(e, cut) && onSegment(cut, s, e) ? [[s, cut], [cut, e]] : [[s, e]]));
  }
  return parts;
}

function symbolPins(symbol: PlacedSymbol, lib: LibSymbol, instance: SheetInstance, legacy?: Map<string, { reference: string; unit: number }>) {
  const { reference, unit } = resolveSymbolInstance(symbol, instance.path, legacy);
  const siblings: SymbolPin[] = [];
  return placePins(symbol, lib, unit).map(({ pin, at }): { at: Pt; pin: SymbolPin } => {
    const alternate = symbol.pins.find((p) => p.number === pin.number)?.alternate;
    const type = (alternate && pin.alternates?.find((alt) => alt.name === alternate)?.type) || pin.type;
    const placed: SymbolPin = { symbol, lib, libPin: pin, reference, unit, type, name: alternate || pin.name, siblings };
    siblings.push(placed);
    return { at: iu(at), pin: placed };
  });
}

/**
 * Every connectable item of one sheet instance: pins placed for that instance's units,
 * wires and buses split as KiCad splits them on load (the pieces keep the line's key).
 */
export function sheetItems(file: SchematicFile, instance: SheetInstance, legacy?: Map<string, { reference: string; unit: number }>): ConnItem[] {
  const items: ConnItem[] = [];
  const entryEnds = file.busEntries.map((e): [Pt, Pt] => [iu(e.at), iu([e.at[0] + e.size[0], e.at[1] + e.size[1]])]);
  const cuts = [...file.junctions.map((j) => iu(j.at)), ...entryEnds.flat()];
  const buses: Line[] = [];
  for (const [kind, lines] of [["wire", file.wires], ["bus", file.buses]] as const) {
    lines.forEach((line, i) => {
      const key = schItemKey(kind === "wire" ? "w" : "b", line.uuid, i);
      const width = line.stroke.width > 0 ? toIU(line.stroke.width) : kind === "bus" ? DEFAULT_BUS_WIDTH : 0;
      for (const [a, b] of splitAt(iu(line.start), iu(line.end), cuts)) {
        if (kind === "bus") buses.push({ index: items.length, bus: true, a, b, width });
        items.push({ kind, key, a, b, width });
      }
    });
  }
  file.busEntries.forEach((e, i) => items.push({ kind: "busEntry", key: schItemKey("be", e.uuid, i), a: entryEnds[i]![0], b: entryEnds[i]![1] }));
  file.junctions.forEach((j, i) => {
    const at = iu(j.at);
    items.push({ kind: "junction", key: schItemKey("j", j.uuid, i), at, bus: busAt(buses, at) });
  });
  file.noConnects.forEach((nc, i) => items.push({ kind: "noConnect", key: schItemKey("nc", nc.uuid, i), at: iu(nc.at) }));
  file.labels.forEach((label, i) => items.push({ kind: "label", key: schItemKey("l", label.uuid, i), at: iu(label.at), label }));
  for (const sheet of file.sheets) {
    sheet.pins.forEach((pin, i) => items.push({ kind: "sheetPin", key: schItemKey("sp", pin.uuid, i), at: iu(pin.at), sheet, pin }));
  }
  for (const symbol of file.symbols) {
    const lib = file.libSymbols[symbol.libKey];
    if (!lib) continue;
    for (const { at, pin } of symbolPins(symbol, lib, instance, legacy)) items.push({ kind: "pin", key: pinKey(symbol.uuid, pin.libPin.number), at, pin });
  }
  return items;
}

/** Whether label text is bus syntax (`SCH_CONNECTION::IsBusLabel`). */
export type BusLabelTest = (text: string) => boolean;

const isLine = (item: ConnItem) => item.kind === "wire" || item.kind === "bus";

/** `ConnectionPropagatesTo` of each item type. */
function propagates(from: ConnItem, to: ConnItem, isBusLabel: BusLabelTest): boolean {
  if (isLine(from) && isLine(to)) return from.kind === to.kind;
  if (from.kind === "busEntry") {
    return !(to.kind === "bus" || to.kind === "busEntry" || (to.kind === "junction" && to.bus) || (to.kind === "label" && to.label.kind === "local" && isBusLabel(to.label.text)));
  }
  if (from.kind === "pin") return from.pin.type !== "no_connect";
  return true;
}

function unionFind(size: number) {
  const parent = Array.from({ length: size }, (_, i) => i);
  const find = (i: number): number => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]!]!;
    return i;
  };
  const union = (a: number, b: number) => {
    const [ra, rb] = [find(a), find(b)];
    if (ra !== rb) parent[Math.max(ra, rb)] = Math.min(ra, rb);
  };
  return { find, union };
}

/**
 * Groups one sheet instance's items into subgraphs, following `updateItemConnectivity`
 * and the labels' `UpdateDanglingState`. Subgraphs come in order of their first item.
 */
export function connectItems(items: ConnItem[], isBusLabel: BusLabelTest): ConnItem[][] {
  const { find, union } = unionFind(items.length);
  const lines = items.flatMap((item, index): Line[] => (item.kind === "wire" || item.kind === "bus" ? [{ index, bus: item.kind === "bus", a: item.a, b: item.b, width: item.width }] : []));
  const buses = lines.filter((line) => line.bus);
  const byPoint = new Map<string, { at: Pt; indices: number[] }>();
  const add = (at: Pt, index: number) => {
    const key = `${at[0]},${at[1]}`;
    const entry = byPoint.get(key);
    if (!entry) byPoint.set(key, { at, indices: [index] });
    else if (!entry.indices.includes(index)) entry.indices.push(index);
  };
  const floating: { index: number; at: Pt; under: Line[] }[] = [];

  items.forEach((item, i) => {
    if ("a" in item) {
      add(item.a, i);
      add(item.b, i);
      return;
    }
    add(item.at, i);
    if (item.kind !== "label" && item.kind !== "sheetPin") return;
    const under = lines.filter((line) => segmentHit(item.at, line.a, line.b, 1));
    floating.push({ index: i, at: item.at, under });
    // A label over two or more lines connects to all of them.
    if (item.kind === "label" && under.length >= 2) for (const line of under) add(item.at, line.index);
  });

  for (const { at, indices } of byPoint.values()) {
    const busLine = busAt(buses, at);
    for (const [n, i] of indices.entries()) {
      for (const j of indices.slice(n + 1)) {
        const [a, b] = [items[i]!, items[j]!];
        const busOk = a.kind === "busEntry" ? !busLine || b.kind === "bus" : b.kind === "busEntry" ? !busLine || a.kind === "bus" : true;
        if (busOk && propagates(a, b, isBusLabel) && propagates(b, a, isBusLabel)) union(i, j);
      }
    }
  }

  // A label or sheet pin meeting no pin, label, sheet pin or no-connect joins the first
  // bus under it, else the first wire.
  const isEnd = (item: ConnItem) => item.kind === "pin" || item.kind === "label" || item.kind === "sheetPin" || item.kind === "noConnect";
  for (const { index, at, under } of floating) {
    if (byPoint.get(`${at[0]},${at[1]}`)!.indices.some((j) => j !== index && isEnd(items[j]!))) continue;
    const line = under.find((l) => l.bus) ?? under.find((l) => !l.bus);
    if (line) union(index, line.index);
  }

  const groups = new Map<number, ConnItem[]>();
  items.forEach((item, i) => {
    const root = find(i);
    const group = groups.get(root);
    if (group) group.push(item);
    else groups.set(root, [item]);
  });
  return [...groups.values()];
}
