import { strNumCompare, unescapeKicadString } from "@/tools/schematics/lib/kicad/common/kicadText";
import { parseMarkup, type MarkupNode } from "@/tools/schematics/lib/kicad/common/textMarkup";
import type { LoadedProject } from "@/tools/schematics/lib/viewer/loadProject";
import type { DeviceIndex } from "@/tools/schematics/lib/viewer/devices";
import { netDisplayName } from "@/tools/schematics/lib/viewer/netReport";
import type { Side } from "@/tools/schematics/lib/viewer/selection";

/**
 * What a search finds. A net and a part say whose they are: the schematic's, or the board's
 * where the schematic has none of its own for it. `net` is an index on that side.
 */
export type SearchResult =
  | { kind: "net"; side: Side; net: number; name: string }
  | { kind: "device"; side: Side; ref: string; value?: string }
  | { kind: "pin"; net: number; ref: string; pin: string; pinName: string; sheet: string; symbol: string };

export interface SearchEntry {
  result: SearchResult;
  /** Lower-case plain text that queries match against. */
  text: string;
}

const plainText = (nodes: MarkupNode[]): string => nodes.map((node) => (node.kind === "text" ? node.text : plainText(node.children))).join("");

/** A name as typed: escapes resolved, overbar and other markup dropped, lower case. */
const searchable = (name: string) => plainText(parseMarkup(unescapeKicadString(name))).toLowerCase();

/**
 * Named nets (buses included), devices by reference, and every pin as REF:PIN; then what only
 * the board has: its parts the schematic lacks, and its nets that are not one schematic net and
 * no more (one the board splits off or joins, or one with no schematic pin on it). A board net
 * that is one schematic net is found by that net, which lights both views.
 */
export function buildSearchIndex(loaded: LoadedProject, devices: DeviceIndex): SearchEntry[] {
  const entries: SearchEntry[] = [];
  for (const device of devices.byRef.values()) {
    entries.push({ result: { kind: "device", side: "schematic", ref: device.ref, ...(device.value && { value: device.value }) }, text: device.ref.toLowerCase() });
  }
  loaded.netlist.nets.forEach((net, id) => {
    if (!net.name) return;
    const name = netDisplayName(loaded, id);
    entries.push({ result: { kind: "net", side: "schematic", net: id, name }, text: searchable(name) });
    for (const node of net.nodes) {
      const result: SearchResult = { kind: "pin", net: id, ref: node.ref, pin: node.pin, pinName: node.pinFunction ?? "", sheet: node.sheet, symbol: node.symbol };
      entries.push({ result, text: `${node.ref}:${node.pin}`.toLowerCase() });
    }
  });
  const { board, crossRef } = loaded;
  if (board) {
    const boardOnly = new Set<string>();
    for (const footprint of board.footprints) {
      const ref = footprint.reference;
      if (!ref || devices.byRef.has(ref) || boardOnly.has(ref)) continue;
      boardOnly.add(ref);
      entries.push({ result: { kind: "device", side: "board", ref, ...(footprint.value && { value: footprint.value }) }, text: ref.toLowerCase() });
    }
    board.nets.forEach((net, id) => {
      // Index 0 is the board's "no net".
      if (id === 0 || !net.name) return;
      const [only, ...others] = crossRef?.pcbToSch[id] ?? [];
      const boardNets = only === undefined ? [] : (crossRef?.schToPcb[only] ?? []);
      if (only !== undefined && others.length === 0 && boardNets.length === 1 && boardNets[0] === id) return;
      entries.push({ result: { kind: "net", side: "board", net: id, name: net.name }, text: searchable(net.name) });
    });
  }
  return entries;
}

/** 0 for an exact match (a net's own name without its sheet path counts), up to 3 for a match inside; undefined for none. */
function rank(entry: SearchEntry, query: string): number | undefined {
  const { text } = entry;
  const leaf = entry.result.kind === "net" ? text.slice(text.lastIndexOf("/") + 1) : text;
  if (text === query || leaf === query) return 0;
  if (leaf.startsWith(query)) return 1;
  if (text.startsWith(query)) return 2;
  return entry.result.kind === "net" && text.includes(query) ? 3 : undefined;
}

const KIND_ORDER: Record<SearchResult["kind"], number> = { net: 0, device: 1, pin: 2 };
/** The schematic's before the board's, where both have a net of one name. */
const sideOrder = (result: SearchResult) => (result.kind !== "pin" && result.side === "board" ? 1 : 0);

/** A query as entries are matched against it; "Z40 6" means Z40:6, and other spaces belong to names such as sheet names. */
const searchText = (query: string) => searchable(query.trim()).replace(/^([a-z_#]+\d+[a-z]?)\s+([a-z0-9]+)$/, "$1:$2");

/**
 * Nets (the schematic's, and the board's own) whose name contains the query, devices whose reference and pins whose REF:PIN
 * start with it ("Z40", "Z40:6", "z40 6"), best matches first: exact, then prefix,
 * then anywhere; nets before devices before pins on a tie, then in KiCad's name order.
 */
export function searchIndex(entries: SearchEntry[], query: string, limit = 12): SearchResult[] {
  const q = searchText(query);
  if (!q) return [];
  const ranked: { entry: SearchEntry; rank: number }[] = [];
  for (const entry of entries) {
    const r = rank(entry, q);
    if (r !== undefined) ranked.push({ entry, rank: r });
  }
  ranked.sort(
    (a, b) =>
      a.rank - b.rank || KIND_ORDER[a.entry.result.kind] - KIND_ORDER[b.entry.result.kind] || strNumCompare(a.entry.text, b.entry.text) || sideOrder(a.entry.result) - sideOrder(b.entry.result),
  );
  return ranked.slice(0, limit).map(({ entry }) => entry.result);
}

/** What a query names exactly, as the search box ranks first: a net by its name or its name on its sheet, a part by its reference, a pin as REF:PIN. */
export function searchExact(entries: readonly SearchEntry[], query: string): SearchResult[] {
  const q = searchText(query);
  return q ? entries.filter((entry) => rank(entry, q) === 0).map((entry) => entry.result) : [];
}
