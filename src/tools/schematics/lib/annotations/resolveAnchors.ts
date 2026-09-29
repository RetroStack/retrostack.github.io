import type { Board } from "@/tools/schematics/lib/kicad/board/BoardTypes";
import type { SchNetlist } from "@/tools/schematics/lib/kicad/connectivity/netlist";
import type { CrossRef } from "@/tools/schematics/lib/kicad/crossref/crossref";
import { annotationAnchors, formatAnchor, type Anchor, type AnnotationsFile } from "@/tools/schematics/lib/annotations/annotationTypes";

/** The nets an anchor lands on: its schematic net and its board net, where each exists. */
export interface AnchorTarget {
  sch?: number;
  pcb?: number;
}

export type AnchorResolution = { ok: true; target: AnchorTarget } | { ok: false; reason: string };

export interface AnchorContext {
  netlist: SchNetlist;
  board?: Board;
  crossRef?: CrossRef;
}

/** An anchor that no longer fits the design, for the import report. */
export interface AnchorOrphan {
  id: string;
  anchor: string;
  channel?: string;
  reason: string;
}

/**
 * Resolves anchors against the imported design. A pin is looked up in the schematic,
 * then on the board (for pads only the board has); a net name matches a schematic
 * net, else a board net. The other side follows when the nets map one to one.
 */
export function createAnchorResolver({ netlist, board, crossRef }: AnchorContext): (anchor: Anchor) => AnchorResolution {
  const pins = new Map<string, number>();
  netlist.nets.forEach((net, id) => net.nodes.forEach((node) => pins.set(`${node.ref}:${node.pin}`, id)));
  const pads = new Map<string, number>();
  for (const footprint of board?.footprints ?? []) for (const pad of footprint.pads) if (pad.number) pads.set(`${footprint.reference}:${pad.number}`, pad.net);
  const byName = (nets: { name: string }[]) => new Map(nets.flatMap((net, id): [string, number][] => (net.name ? [[net.name, id]] : [])));
  const schByName = byName(netlist.nets);
  const pcbByName = byName(board?.nets ?? []);
  const single = (ids: number[] | undefined) => (ids?.length === 1 ? ids[0] : undefined);
  const target = (sch: number | undefined, pcb: number | undefined): AnchorTarget => ({
    ...(sch !== undefined && { sch }),
    ...(pcb !== undefined && pcb > 0 && { pcb }),
  });

  return (anchor) => {
    const name = formatAnchor(anchor);
    if ("ref" in anchor) {
      const sch = pins.get(name);
      const pcb = pads.get(name);
      if (sch === undefined && pcb === undefined) return { ok: false, reason: `no pin ${name} in the schematic or on the board` };
      return { ok: true, target: target(sch, pcb) };
    }
    const sch = schByName.get(anchor.net);
    if (sch !== undefined) {
      const pcb = single(crossRef?.schToPcb[sch]);
      return { ok: true, target: target(sch, pcb !== undefined && single(crossRef?.pcbToSch[pcb]) === sch ? pcb : undefined) };
    }
    const pcb = pcbByName.get(anchor.net);
    if (pcb !== undefined) return { ok: true, target: target(single(crossRef?.pcbToSch[pcb]), pcb) };
    return { ok: false, reason: `no net ${name}` };
  };
}

/** Anchors of every annotation that do not resolve. */
export function findOrphans(file: AnnotationsFile, resolve: (anchor: Anchor) => AnchorResolution): AnchorOrphan[] {
  const orphans: AnchorOrphan[] = [];
  for (const annotation of file.items) {
    for (const { anchor, channel } of annotationAnchors(annotation)) {
      const resolution = resolve(anchor);
      if (!resolution.ok) orphans.push({ id: annotation.id, anchor: formatAnchor(anchor), ...(channel && { channel }), reason: resolution.reason });
    }
  }
  return orphans;
}
