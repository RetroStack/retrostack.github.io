import { strNumCompare } from "@/tools/schematics/lib/kicad/common/kicadText";
import type { Connection } from "@/tools/schematics/lib/kicad/connectivity/connection";
import type { ConnectionGraph } from "@/tools/schematics/lib/kicad/connectivity/connectionGraph";
import type { ConnItem } from "@/tools/schematics/lib/kicad/connectivity/schItems";
import type { Subgraph } from "@/tools/schematics/lib/kicad/connectivity/subgraph";
import type { SheetInstance } from "@/tools/schematics/lib/kicad/schematic/sheetHierarchy";

export interface NetNode {
  ref: string;
  pin: string;
  pinFunction?: string;
  /** KiCad's pin type, with "+no_connect" where KiCad adds it. */
  pinType: string;
  unit: number;
  /** Sheet instance path and placed symbol uuid of the pin. */
  sheet: string;
  symbol: string;
}

export interface SchNet {
  id: number;
  /** KiCad's net name; empty for wiring nothing drives. */
  name: string;
  /** Pins as KiCad's board netlist lists them: no power symbols or parts off the board. */
  nodes: NetNode[];
  /** Sheet instance paths the net appears on, in page order. */
  sheets: string[];
  /** Buses: ids of the member nets. */
  members?: number[];
}

export interface ItemNet {
  net: number;
  /** The item carries a bus connection (drawn in the bus colour). */
  bus: boolean;
}

export interface SchNetlist {
  nets: SchNet[];
  /** Per sheet instance path: item key → net. */
  items: Map<string, Map<string, ItemNet>>;
}

type PinItem = Extract<ConnItem, { kind: "pin" }>;

/** `makeListOfNets`: nodes sorted by reference and pin, de-duplicated, "+no_connect" marked. */
function netNodes(subgraphs: Subgraph[]): NetNode[] {
  const pins: { item: PinItem; sheet: string }[] = [];
  for (const sg of subgraphs) {
    for (const item of sg.items) if (item.kind === "pin" && item.pin.symbol.onBoard) pins.push({ item, sheet: sg.sheet.path });
  }
  pins.sort((a, b) => {
    const [refA, refB] = [a.item.pin.reference, b.item.pin.reference];
    if (refA !== refB) return refA < refB ? -1 : 1;
    const [numA, numB] = [a.item.pin.libPin.number, b.item.pin.libPin.number];
    return numA < numB ? -1 : numA > numB ? 1 : 0;
  });
  const unique = pins.filter((p, i) => i === 0 || p.item.pin.reference !== pins[i - 1]!.item.pin.reference || p.item.pin.libPin.number !== pins[i - 1]!.item.pin.libPin.number);
  const first = unique[0]?.item;
  const stacked = unique.every(({ item }) => item.pin.symbol === first?.pin.symbol && item.at[0] === first.at[0] && item.at[1] === first.at[1] && item.pin.name === first.pin.name);
  const noConnect = subgraphs.some((sg) => sg.noConnect?.kind === "noConnect") && (unique.length === 1 || stacked);
  return unique
    .filter(({ item }) => !item.pin.reference.startsWith("#"))
    .map(({ item, sheet }) => ({
      ref: item.pin.reference,
      pin: item.pin.libPin.number,
      ...(item.pin.name ? { pinFunction: item.pin.name } : {}),
      pinType: noConnect ? `${item.pin.type}+no_connect` : item.pin.type,
      unit: item.pin.unit,
      sheet,
      symbol: item.pin.symbol.uuid,
    }));
}

/** Net names inside a bus connection, nested vectors included (`AllMembers`). */
const memberNames = (bus: Connection): string[] => bus.members.flatMap((m) => (m.isBus() ? m.members.map((n) => n.name()) : [m.name()]));

/**
 * The schematic's nets as KiCad names them (sorted with `StrNumCmp`), followed by
 * unnamed nets for undriven wiring so every item can be highlighted.
 */
export function buildNetlist(graph: ConnectionGraph, instances: SheetInstance[]): SchNetlist {
  const byName = new Map<string, Subgraph[]>();
  for (const sg of graph.driven) {
    const name = sg.driverConnection!.name();
    byName.set(name, [...(byName.get(name) ?? []), sg]);
  }
  const groups: [string, Subgraph[]][] = [...byName].sort(([a], [b]) => strNumCompare(a, b));
  for (const sg of graph.undriven) groups.push(["", [sg]]);

  const page = new Map(instances.map((instance, i) => [instance.path, i]));
  const ids = new Map(groups.map(([name], id) => [name, id]));
  const items = new Map<string, Map<string, ItemNet>>(instances.map((instance) => [instance.path, new Map()]));
  const nets = groups.map(([name, subgraphs], id): SchNet => {
    const sheets = [...new Set(subgraphs.map((sg) => sg.sheet.path))].sort((a, b) => (page.get(a) ?? 0) - (page.get(b) ?? 0));
    for (const sg of subgraphs) {
      for (const item of sg.items) items.get(sg.sheet.path)?.set(item.key, { net: id, bus: graph.connectionOf(item).isBus() });
    }
    const net: SchNet = { id, name, nodes: netNodes(subgraphs), sheets };
    const bus = subgraphs.find((sg) => sg.driverConnection?.isBus())?.driverConnection;
    if (name && bus) net.members = [...new Set(memberNames(bus).flatMap((member) => ids.get(member) ?? []))];
    return net;
  });
  return { nets, items };
}
