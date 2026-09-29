import type { SchNetlist } from "@/tools/schematics/lib/kicad/connectivity/netlist";
import type { CrossRef } from "@/tools/schematics/lib/kicad/crossref/crossref";

export type Side = "schematic" | "board";

/** Where a selection change came from: a view, or outside both (search, links, annotations). */
export type SelectionOrigin = Side | "external";

/** A net picked in one view, and what it lights in both. */
export interface NetItem {
  kind: "net";
  /** The view it was picked in, and its net there: a schematic net id or a board net index. */
  side: Side;
  net: number;
  /** Schematic net ids to light: the net, or a bus followed by all its member nets. */
  sch: number[];
  /** Board nets on those nets' pads; never 0, the unconnected net. */
  pcb: number[];
}

/** A device, a placed part, picked by its symbol or its footprint. */
export interface DeviceItem {
  kind: "device";
  side: Side;
  ref: string;
}

export type SelectedItem = NetItem | DeviceItem;

/** How a pick changes the selection: a plain click replaces it, Shift+click adds, Ctrl/Cmd+click toggles. */
export type PickMode = "replace" | "add" | "toggle";

export interface Selection {
  /** Selected items in the order they were picked. */
  items: SelectedItem[];
  /** Where the latest change came from; views follow changes from elsewhere. */
  origin: SelectionOrigin;
  /** The item just picked or added, which the other view follows; none after a removal. */
  focus?: SelectedItem;
  /** Increases with every change, so views follow each pick once. */
  id: number;
}

export const EMPTY_SELECTION: Selection = { items: [], origin: "schematic", id: 0 };

export interface SelectionContext {
  netlist: SchNetlist;
  crossRef?: CrossRef;
}

/** A bus and its members, nested bus groups included; a plain net alone. */
function withMembers(netlist: SchNetlist, id: number): number[] {
  const out: number[] = [];
  const visit = (net: number) => {
    if (out.includes(net)) return;
    out.push(net);
    for (const member of netlist.nets[net]?.members ?? []) visit(member);
  };
  visit(id);
  return out;
}

const unique = (values: number[]) => [...new Set(values)];

/** Schematic net `net` (-1 for items without one), lighting its board nets too. */
export function schematicNetItem({ netlist, crossRef }: SelectionContext, net: number): NetItem | undefined {
  if (!netlist.nets[net]) return undefined;
  const sch = withMembers(netlist, net);
  const pcb = unique(sch.flatMap((id) => crossRef?.schToPcb[id] ?? [])).filter((id) => id > 0);
  return { kind: "net", side: "schematic", net, sch, pcb };
}

/** Board net `net`, lighting the schematic nets on its pads; net 0 is nothing. */
export function boardNetItem({ crossRef }: SelectionContext, net: number): NetItem | undefined {
  if (net <= 0) return undefined;
  return { kind: "net", side: "board", net, sch: [...(crossRef?.pcbToSch[net] ?? [])], pcb: [net] };
}

/** Whether `item` already lights what `picked` would, so Ctrl+click on it unselects it. */
function covers(item: SelectedItem, picked: SelectedItem): boolean {
  if (item.kind === "device" || picked.kind === "device") return item.kind === "device" && picked.kind === "device" && item.ref === picked.ref;
  return picked.side === "schematic" ? item.sch.includes(picked.net) : item.pcb.includes(picked.net);
}

/**
 * The selection after a pick from `origin`: replace starts over (nothing clears it), add
 * appends what is not selected yet, toggle unselects every item that lights the
 * picked net or else adds it.
 */
export function applyPick(selection: Selection, picked: SelectedItem | undefined, mode: PickMode, origin: SelectionOrigin): Selection {
  const next = (items: SelectedItem[], focus?: SelectedItem): Selection => ({ items, origin, ...(focus && { focus }), id: selection.id + 1 });
  if (mode === "replace") return next(picked ? [picked] : [], picked);
  if (!picked) return selection;
  const covering = selection.items.filter((item) => covers(item, picked));
  if (covering.length === 0) return next([...selection.items, picked], picked);
  return mode === "toggle" ? next(selection.items.filter((item) => !covering.includes(item))) : selection;
}

/** Every schematic and board net the selection lights. */
export function selectedNets(selection: Selection): { sch: Set<number>; pcb: Set<number> } {
  const nets = selection.items.filter((item) => item.kind === "net");
  return { sch: new Set(nets.flatMap((item) => item.sch)), pcb: new Set(nets.flatMap((item) => item.pcb)) };
}

/** References of the selected devices. */
export function selectedDevices(selection: Selection): Set<string> {
  return new Set(selection.items.flatMap((item) => (item.kind === "device" ? [item.ref] : [])));
}
