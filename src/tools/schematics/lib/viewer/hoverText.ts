import { parsePinKey } from "@/tools/schematics/lib/kicad/schematic/itemKeys";
import { legacyInstanceMap, resolveSymbolInstance, type SheetInstance } from "@/tools/schematics/lib/kicad/schematic/sheetHierarchy";
import type { BoardHit } from "@/tools/schematics/lib/render/board/boardPaintContext";
import type { SchHit, SchHitKind } from "@/tools/schematics/lib/render/schematic/schPaintContext";
import type { LoadedProject } from "@/tools/schematics/lib/viewer/loadProject";
import { netDisplayName } from "@/tools/schematics/lib/viewer/netReport";
import { markLabel, type MarkState } from "@/tools/schematics/lib/viewer/partMarks";

/** What the pointer is over. */
export interface HoverText {
  /** Kind of item and its reference ("Pin Z40:6", "Track"). */
  title: string;
  /** Pin name, symbol value or layer; may hold KiCad markup. */
  detail?: string;
  /** Net name as KiCad writes it. */
  net?: string;
}

/** The text with a part's diagnosis after its title, as "Footprint Z19 · Suspect"; unchanged without one. */
export function withMarkLabel(text: HoverText, state: MarkState | undefined): HoverText {
  return state ? { ...text, title: `${text.title} · ${markLabel(state)}` } : text;
}

const SCH_TITLES: Record<SchHitKind, string> = {
  pin: "Pin",
  sheetPin: "Sheet pin",
  label: "Label",
  junction: "Junction",
  wire: "Wire",
  bus: "Bus",
  busEntry: "Bus entry",
  noConnect: "No connect",
  symbol: "Symbol",
  sheet: "Sheet",
};

export function describeSchematicHit(loaded: LoadedProject, instance: SheetInstance, hit: SchHit): HoverText {
  const net = hit.net >= 0 ? netDisplayName(loaded, hit.net) : undefined;
  const file = loaded.sheets.get(instance.file);
  const pin = hit.kind === "pin" ? parsePinKey(hit.key) : undefined;
  if (pin) {
    const node = loaded.netlist.nets[hit.net]?.nodes.find((n) => n.symbol === pin.symbol && n.pin === pin.pin && n.sheet === instance.path);
    if (node) return { title: `Pin ${node.ref}:${node.pin}`, detail: node.pinFunction, net };
    return { title: `Pin ${pin.pin}`, net };
  }
  if (hit.kind === "symbol") {
    const symbol = file?.symbols.find((s) => s.uuid === hit.key);
    const root = loaded.sheets.get(loaded.project.instances[0]!.file);
    if (symbol && root) {
      const { reference } = resolveSymbolInstance(symbol, instance.path, legacyInstanceMap(root));
      return { title: `Symbol ${reference}`, detail: symbol.fields.find((f) => f.name === "Value")?.value };
    }
  }
  if (hit.kind === "sheet") {
    const sheet = file?.sheets.find((s) => s.uuid === hit.key);
    return { title: `Sheet ${sheet?.name ?? ""}`.trim(), detail: "double-click to enter" };
  }
  return { title: SCH_TITLES[hit.kind], net };
}

export function describeBoardHit({ board }: LoadedProject, hit: BoardHit): HoverText {
  const net = hit.net > 0 ? board?.nets[hit.net]?.name : undefined;
  const layer = board?.layers.find((l) => l.name === hit.layer);
  const layerName = layer?.userName ?? layer?.name ?? hit.layer;
  switch (hit.kind) {
    case "pad": {
      const pad = board?.footprints.find((fp) => fp.reference === hit.ref)?.pads.find((p) => p.number === hit.pin);
      return { title: `Pad ${hit.ref}:${hit.pin}`, detail: pad?.pinFunction, net };
    }
    case "via":
      return { title: "Via", net };
    case "track":
      return { title: "Track", detail: layerName, net };
    case "zone":
      return { title: "Zone", detail: layerName, net };
    case "footprint":
      return { title: `Footprint ${hit.ref ?? ""}`.trim(), detail: board?.footprints.find((fp) => fp.reference === hit.ref)?.value };
  }
}
