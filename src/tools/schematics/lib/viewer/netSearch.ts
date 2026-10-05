import { strNumCompare, unescapeKicadString } from "@/tools/schematics/lib/kicad/common/kicadText";
import { parseMarkup, type MarkupNode } from "@/tools/schematics/lib/kicad/common/textMarkup";
import type { LoadedProject } from "@/tools/schematics/lib/viewer/loadProject";
import type { DeviceIndex } from "@/tools/schematics/lib/viewer/devices";
import { netDisplayName } from "@/tools/schematics/lib/viewer/netReport";

export type SearchResult =
  | { kind: "net"; net: number; name: string }
  | { kind: "device"; ref: string; value?: string }
  | { kind: "pin"; net: number; ref: string; pin: string; pinName: string; sheet: string; symbol: string };

export interface SearchEntry {
  result: SearchResult;
  /** Lower-case plain text that queries match against. */
  text: string;
}

const plainText = (nodes: MarkupNode[]): string => nodes.map((node) => (node.kind === "text" ? node.text : plainText(node.children))).join("");

/** A name as typed: escapes resolved, overbar and other markup dropped, lower case. */
const searchable = (name: string) => plainText(parseMarkup(unescapeKicadString(name))).toLowerCase();

/** Named nets (buses included), devices by reference, and every pin as REF:PIN. */
export function buildSearchIndex(loaded: LoadedProject, devices: DeviceIndex): SearchEntry[] {
  const entries: SearchEntry[] = [];
  for (const device of devices.byRef.values()) entries.push({ result: { kind: "device", ref: device.ref, ...(device.value && { value: device.value }) }, text: device.ref.toLowerCase() });
  loaded.netlist.nets.forEach((net, id) => {
    if (!net.name) return;
    const name = netDisplayName(loaded, id);
    entries.push({ result: { kind: "net", net: id, name }, text: searchable(name) });
    for (const node of net.nodes) {
      const result: SearchResult = { kind: "pin", net: id, ref: node.ref, pin: node.pin, pinName: node.pinFunction ?? "", sheet: node.sheet, symbol: node.symbol };
      entries.push({ result, text: `${node.ref}:${node.pin}`.toLowerCase() });
    }
  });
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

/** A query as entries are matched against it; "Z40 6" means Z40:6, and other spaces belong to names such as sheet names. */
const searchText = (query: string) => searchable(query.trim()).replace(/^([a-z_#]+\d+[a-z]?)\s+([a-z0-9]+)$/, "$1:$2");

/**
 * Nets whose name contains the query, devices whose reference and pins whose REF:PIN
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
  ranked.sort((a, b) => a.rank - b.rank || KIND_ORDER[a.entry.result.kind] - KIND_ORDER[b.entry.result.kind] || strNumCompare(a.entry.text, b.entry.text));
  return ranked.slice(0, limit).map(({ entry }) => entry.result);
}

/** What a query names exactly, as the search box ranks first: a net by its name or its name on its sheet, a part by its reference, a pin as REF:PIN. */
export function searchExact(entries: readonly SearchEntry[], query: string): SearchResult[] {
  const q = searchText(query);
  return q ? entries.filter((entry) => rank(entry, q) === 0).map((entry) => entry.result) : [];
}
