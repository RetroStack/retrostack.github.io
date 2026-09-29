import type { Board, Footprint } from "@/tools/schematics/lib/kicad/board/BoardTypes";
import type { SchNetlist } from "@/tools/schematics/lib/kicad/connectivity/netlist";

export type CrossRefIssue =
  /** A schematic part with no footprint on the board. */
  | { kind: "missing-footprint"; ref: string }
  /** A footprint that is not in the schematic (and not marked board-only). */
  | { kind: "extra-footprint"; ref: string }
  /** A schematic pin whose footprint has no pad with that number. */
  | { kind: "missing-pad"; ref: string; pin: string }
  /** A schematic net whose pads sit on several board nets (0 = a pad without a net). */
  | { kind: "split"; sch: number; pcb: number[] }
  /** A board net whose pads belong to several schematic nets. */
  | { kind: "merge"; pcb: number; sch: number[] };

/** How the schematic's nets land on the board's pads, in both directions. */
export interface CrossRef {
  /** Board net index of each schematic pin's pad, keyed "REF:PIN"; -1 when there is no pad. */
  pads: Map<string, number>;
  /** Per schematic net id: the board nets on its pads, most shared pads first (0 = no net). */
  schToPcb: number[][];
  /** Per board net index: the schematic nets on its pads. */
  pcbToSch: number[][];
  issues: CrossRefIssue[];
}

const padKey = (ref: string, pin: string) => `${ref}:${pin}`;

/**
 * Joins schematic and board by reference and pin number, as KiCad's "Update PCB"
 * assigns pad nets. `schematicRefs` lists every placed part, pinless ones included.
 */
export function buildCrossRef(netlist: SchNetlist, board: Board, schematicRefs: Iterable<string>): CrossRef {
  const footprints = new Map<string, Footprint[]>();
  for (const fp of board.footprints) footprints.set(fp.reference, [...(footprints.get(fp.reference) ?? []), fp]);
  const pads = new Map<string, number>();
  const shared = netlist.nets.map(() => new Map<number, number>());
  const pcbToSch = board.nets.map(() => new Set<number>());
  const issues: CrossRefIssue[] = [];
  const missingFootprints = new Set<string>();

  for (const net of netlist.nets) {
    for (const node of net.nodes) {
      const candidates = footprints.get(node.ref);
      if (!candidates) {
        missingFootprints.add(node.ref);
        continue;
      }
      const matching = candidates.flatMap((fp) => fp.pads.filter((pad) => pad.number === node.pin));
      pads.set(padKey(node.ref, node.pin), matching[0]?.net ?? -1);
      if (matching.length === 0) issues.push({ kind: "missing-pad", ref: node.ref, pin: node.pin });
      for (const pad of matching) {
        shared[net.id]!.set(pad.net, (shared[net.id]!.get(pad.net) ?? 0) + 1);
        if (pad.net > 0) pcbToSch[pad.net]!.add(net.id);
      }
    }
  }

  const refs = new Set(schematicRefs);
  for (const ref of refs) if (!footprints.has(ref)) missingFootprints.add(ref);
  for (const ref of missingFootprints) issues.push({ kind: "missing-footprint", ref });
  for (const fp of board.footprints) {
    if (!refs.has(fp.reference) && !fp.attributes.includes("board_only")) issues.push({ kind: "extra-footprint", ref: fp.reference });
  }

  const schToPcb = shared.map((counts) => [...counts].sort(([a, na], [b, nb]) => nb - na || a - b).map(([pcb]) => pcb));
  schToPcb.forEach((pcb, sch) => {
    if (pcb.length > 1) issues.push({ kind: "split", sch, pcb });
  });
  const pcbLists = pcbToSch.map((set) => [...set].sort((a, b) => a - b));
  pcbLists.forEach((sch, pcb) => {
    if (sch.length > 1) issues.push({ kind: "merge", pcb, sch });
  });
  return { pads, schToPcb, pcbToSch: pcbLists, issues };
}
