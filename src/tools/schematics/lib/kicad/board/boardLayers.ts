import type { BoardLayer } from "@/tools/schematics/lib/kicad/board/BoardTypes";
import { SNode } from "@/tools/schematics/lib/kicad/sexpr/parseSexpr";

export function parseLayerTable(node: SNode | undefined): BoardLayer[] {
  const layers: BoardLayer[] = [];
  for (const entry of node?.children() ?? []) {
    const id = Number(entry.head);
    const name = entry.str(0);
    if (!Number.isFinite(id) || !name) continue;
    const layer: BoardLayer = { id, name, type: entry.str(1) ?? "user" };
    const userName = entry.str(2);
    if (userName) layer.userName = userName;
    layers.push(layer);
  }
  return layers;
}

export function isCopperLayer(name: string): boolean {
  return name.endsWith(".Cu");
}

/** Copper layers of the board in stack order (F.Cu, inner layers, B.Cu). */
export function copperLayers(layers: BoardLayer[]): string[] {
  const names = layers.map((l) => l.name).filter(isCopperLayer);
  const inner = names
    .filter((n) => n !== "F.Cu" && n !== "B.Cu")
    .sort((a, b) => Number(a.replace(/\D/g, "")) - Number(b.replace(/\D/g, "")));
  return [...(names.includes("F.Cu") ? ["F.Cu"] : []), ...inner, ...(names.includes("B.Cu") ? ["B.Cu"] : [])];
}

const TECH_AND_USER_UI_ORDER = ["F.Adhes", "B.Adhes", "F.Paste", "B.Paste", "F.SilkS", "B.SilkS", "F.Mask", "B.Mask", "Dwgs.User", "Cmts.User", "Eco1.User", "Eco2.User", "Edge.Cuts", "Margin", "F.CrtYd", "B.CrtYd", "F.Fab", "B.Fab"];

/** The board's layers as pcbnew lists them (`LSET::UIOrder`): copper stack, technical layers, then User.1…. */
export function uiLayerOrder(layers: BoardLayer[]): BoardLayer[] {
  const byName = new Map(layers.map((layer) => [layer.name, layer]));
  const user = layers.filter((layer) => /^User\.\d+$/.test(layer.name)).sort((a, b) => Number(a.name.slice(5)) - Number(b.name.slice(5)));
  return [...copperLayers(layers), ...TECH_AND_USER_UI_ORDER].flatMap((name) => byName.get(name) ?? []).concat(user);
}

const SIDE_PAIRS: Record<string, string[]> = {
  "*.Mask": ["F.Mask", "B.Mask"],
  "*.Paste": ["F.Paste", "B.Paste"],
  "*.SilkS": ["F.SilkS", "B.SilkS"],
  "*.Adhes": ["F.Adhes", "B.Adhes"],
  "*.CrtYd": ["F.CrtYd", "B.CrtYd"],
  "*.Fab": ["F.Fab", "B.Fab"],
  "F&B.Cu": ["F.Cu", "B.Cu"],
};

/** Expands KiCad layer wildcards (`*.Cu`, `*In.Cu`, `F&B.Cu`, `*.Mask`, …) against the board's copper stack. */
export function expandLayers(names: string[], copper: string[]): string[] {
  const out: string[] = [];
  const add = (name: string) => {
    if (!out.includes(name)) out.push(name);
  };
  for (const name of names) {
    if (name === "*.Cu") copper.forEach(add);
    else if (name === "*In.Cu") copper.filter((n) => n !== "F.Cu" && n !== "B.Cu").forEach(add);
    else if (SIDE_PAIRS[name]) SIDE_PAIRS[name].forEach(add);
    else add(name);
  }
  return out;
}

/** The layer on the other side (F.* ↔ B.*); other layers map to themselves. */
export function flipLayerName(name: string): string {
  if (name.startsWith("F.")) return `B.${name.slice(2)}`;
  if (name.startsWith("B.")) return `F.${name.slice(2)}`;
  return name;
}
