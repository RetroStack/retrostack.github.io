import type { GoldenNetlist, GoldenNode } from "@/tools/schematics/lib/kicad/connectivity/goldenTypes";
import { parseSexpr } from "@/tools/schematics/lib/kicad/sexpr/parseSexpr";

/** Reads the nets of a KiCad s-expression netlist (`kicad-cli sch export netlist --format kicadsexpr`). */
export function parseKicadNetlist(text: string): GoldenNetlist {
  const root = parseSexpr(text);
  const nets = (root.child("nets")?.children("net") ?? []).map((net) => ({
    name: net.childStr("name") ?? "",
    nodes: net.children("node").map((node): GoldenNode => {
      const pinFunction = node.childStr("pinfunction");
      return { ref: node.childStr("ref") ?? "", pin: node.childStr("pin") ?? "", ...(pinFunction ? { pinFunction } : {}), pinType: node.childStr("pintype") ?? "" };
    }),
  }));
  return { tool: root.child("design")?.childStr("tool") ?? "", nets };
}

/** One net per line so golden diffs stay readable. */
export function formatGoldenNetlist(netlist: GoldenNetlist): string {
  const nets = netlist.nets.map((net) => `    ${JSON.stringify(net)}`).join(",\n");
  return `{\n  "tool": ${JSON.stringify(netlist.tool)},\n  "nets": [\n${nets}\n  ]\n}\n`;
}
