import { readFileSync } from "node:fs";
import path from "node:path";

export interface GoldenNode {
  ref: string;
  pin: string;
  pinFunction?: string;
  pinType: string;
}

/** Names KiCad itself does not pin down (see test-fixtures/schematics/kicad/goldens/README.md). */
const UNSTABLE_NAMES = [
  // Nets on two buses take the name of whichever bus KiCad's R-tree reaches last.
  /^\/RAM-ROM Interface\/R[AO]MD\d$/,
  // The Rev C junctions short D2, D6 and ~{MEM}; KiCad names the result /D2 or /D6 from run to run.
  /^\/D[26]$/,
];
const sameName = (a: string, b: string) => a === b || UNSTABLE_NAMES.some((re) => re.test(a) && re.test(b));
const nodesKey = (nodes: GoldenNode[]) => JSON.stringify(nodes.map(({ ref, pin, pinFunction, pinType }) => ({ ref, pin, ...(pinFunction ? { pinFunction } : {}), pinType })));

/** The nets KiCad 9.0.7 exports for a pinned project. */
export function readGolden(id: string): { name: string; nodes: GoldenNode[] }[] {
  return JSON.parse(readFileSync(path.join(process.cwd(), "test-fixtures/schematics/kicad/goldens", `${id}.json`), "utf8")).nets;
}

/** How our nets differ from KiCad's: missing pins, other names, another count; empty when they agree. */
export function goldenDifferences(nets: { name: string; nodes: GoldenNode[] }[], golden: { name: string; nodes: GoldenNode[] }[]): string[] {
  const ours = new Map(nets.filter((net) => net.nodes.length > 0).map((net) => [nodesKey(net.nodes), net.name]));
  const differences = golden.flatMap((net) => {
    const name = ours.get(nodesKey(net.nodes));
    if (name === undefined) return [`KiCad ${net.name}: no net of ours has these pins`];
    return sameName(name, net.name) ? [] : [`KiCad ${net.name}, ours ${name}`];
  });
  if (ours.size !== golden.length) differences.push(`${ours.size} nets, KiCad ${golden.length}`);
  return differences;
}
