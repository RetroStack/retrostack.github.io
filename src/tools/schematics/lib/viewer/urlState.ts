import type { Board } from "@/tools/schematics/lib/kicad/board/BoardTypes";
import type { SheetInstance } from "@/tools/schematics/lib/kicad/schematic/sheetHierarchy";
import type { DeviceIndex } from "@/tools/schematics/lib/viewer/devices";
import { markParams, readMarks } from "@/tools/schematics/lib/viewer/partMarks";
import { boardNetItem, schematicNetItem, type SelectedItem, type SelectionContext } from "@/tools/schematics/lib/viewer/selection";
import type { FocusTarget, LinkableState, PaneId, PanelId } from "@/tools/schematics/lib/viewer/viewerStore";

export interface LinkContext extends SelectionContext {
  instances: SheetInstance[];
  board?: Board;
  devices: DeviceIndex;
}

const PANES: PaneId[] = ["schematic", "board"];
const PANELS: PanelId[] = ["inspector", "sheets", "layers"];
const DEFAULT_PANELS: Record<PanelId, boolean> = { inspector: true, sheets: true, layers: false };

/** A set of switches as a list of the names that are on, e.g. "schematic,board". */
function readSwitches<K extends string>(params: URLSearchParams, name: string, keys: K[]): Record<K, boolean> | undefined {
  const value = params.get(name);
  if (value === null) return undefined;
  const on = new Set(value.split(","));
  return Object.fromEntries(keys.map((key) => [key, on.has(key)])) as Record<K, boolean>;
}

function writeSwitches<K extends string>(params: URLSearchParams, name: string, keys: K[], value: Record<K, boolean>, defaults: Record<K, boolean>): void {
  if (keys.every((key) => value[key] === defaults[key])) return;
  params.set(name, keys.filter((key) => value[key]).join(","));
}

/** One selected item as it appears in a link: a schematic net or board net by name, or a device by reference. */
function itemToken(ctx: LinkContext, item: SelectedItem): string | undefined {
  if (item.kind === "device") return `ref:${item.ref}`;
  const name = item.side === "schematic" ? ctx.netlist.nets[item.net]?.name : ctx.board?.nets[item.net]?.name;
  return name ? `${item.side === "schematic" ? "net" : "pcb"}:${name}` : undefined;
}

/** Whether the design has a part by this reference, as a symbol or a footprint. */
export function hasPart(ctx: LinkContext, ref: string): boolean {
  return ctx.devices.byRef.has(ref) || (ctx.board?.footprints.some((fp) => fp.reference === ref) ?? false);
}

function tokenItem(ctx: LinkContext, token: string): SelectedItem | undefined {
  const [kind, ...rest] = token.split(":");
  const value = rest.join(":");
  if (kind === "net") return schematicNetItem(ctx, ctx.netlist.nets.findIndex((net) => net.name === value));
  if (kind === "pcb") return boardNetItem(ctx, ctx.board?.nets.findIndex((net) => net.name === value) ?? -1);
  if (kind === "ref" && hasPart(ctx, value)) return { kind: "device", side: "schematic", ref: value };
  return undefined;
}

/**
 * Reads a link's query: `sheet` (human path), repeated `select` (net:NAME, pcb:NAME,
 * ref:REF), `pin` (REF:PIN, shown and selected when nothing else is), repeated `mark`
 * (STATE:REFS, references or runs such as `Z1-18` joined by commas, coloured by a diagnosis;
 * an unknown state drops the parameter, a later one wins for a part), `side=back`, `hide`
 * (layers), and the switch lists `panes`, `panels`, `follow` and `fit`. Names the design no
 * longer has are skipped.
 */
export function readLink(search: string, ctx: LinkContext): { state: Partial<LinkableState>; pin?: FocusTarget } {
  const params = new URLSearchParams(search);
  const state: Partial<LinkableState> = {};
  const items = params.getAll("select").flatMap((token) => tokenItem(ctx, token) ?? []);
  let pin: FocusTarget | undefined;
  const pinMatch = /^([^:]+):(.+)$/.exec(params.get("pin") ?? "");
  if (pinMatch) {
    const [ref, number] = [pinMatch[1]!, pinMatch[2]!];
    const net = ctx.netlist.nets.findIndex((n) => n.nodes.some((node) => node.ref === ref && node.pin === number));
    const node = ctx.netlist.nets[net]?.nodes.find((n) => n.ref === ref && n.pin === number);
    pin = { ref, pin: number, ...(node && { sheet: node.sheet, symbol: node.symbol }) };
    const item = items.length === 0 ? schematicNetItem(ctx, net) : undefined;
    if (item) items.push(item);
  }
  if (items.length > 0) state.selection = { items, origin: "external", focus: items.at(-1), id: 1 };
  const marks = readMarks(params.getAll("mark"), (ref) => hasPart(ctx, ref));
  if (marks.size > 0) state.marks = marks;
  const sheet = ctx.instances.find((instance) => instance.humanPath === params.get("sheet"));
  if (sheet) state.sheetPath = sheet.path;
  if (params.get("side") === "back") state.boardSide = "back";
  const hide = params.get("hide");
  if (hide) state.hiddenLayers = new Set(hide.split(",").filter(Boolean));
  const panes = readSwitches(params, "panes", PANES);
  if (panes) state.panes = panes;
  const panels = readSwitches(params, "panels", PANELS);
  if (panels) state.panels = panels;
  const follow = readSwitches(params, "follow", PANES);
  if (follow) state.followSelection = follow;
  const fit = readSwitches(params, "fit", PANES);
  if (fit) state.zoomToFit = fit;
  return { state, ...(pin && { pin }) };
}

/** The query that reproduces the state; empty when everything is at its default. */
export function writeLink(state: LinkableState, ctx: LinkContext): string {
  const params = new URLSearchParams();
  const sheet = ctx.instances.find((instance) => instance.path === state.sheetPath);
  if (sheet && sheet.depth > 0) params.set("sheet", sheet.humanPath);
  for (const item of state.selection.items) {
    const token = itemToken(ctx, item);
    if (token) params.append("select", token);
  }
  for (const value of markParams(state.marks)) params.append("mark", value);
  if (state.boardSide === "back") params.set("side", "back");
  if (state.hiddenLayers.size > 0) params.set("hide", [...state.hiddenLayers].sort().join(","));
  writeSwitches(params, "panes", PANES, state.panes, { schematic: true, board: ctx.board !== undefined });
  writeSwitches(params, "panels", PANELS, state.panels, DEFAULT_PANELS);
  writeSwitches(params, "follow", PANES, state.followSelection, { schematic: true, board: true });
  writeSwitches(params, "fit", PANES, state.zoomToFit, { schematic: true, board: true });
  return params.toString();
}
