import type { ReactNode } from "react";
import { unescapeKicadString } from "@/tools/schematics/lib/kicad/common/kicadText";
import { parseMarkup, type MarkupNode } from "@/tools/schematics/lib/kicad/common/textMarkup";

function renderMarkup(nodes: MarkupNode[]): ReactNode[] {
  return nodes.map((node, i) => {
    if (node.kind === "text") return node.text;
    const children = renderMarkup(node.children);
    if (node.kind === "overbar") return <span key={i} className="overline">{children}</span>;
    return node.kind === "subscript" ? <sub key={i}>{children}</sub> : <sup key={i}>{children}</sup>;
  });
}

/** A net name as KiCad shows it: escapes such as `{slash}` resolved, `~{…}` drawn as an overbar. */
export function NetName({ name }: { name: string }) {
  if (!name) return <span className="italic opacity-60">unnamed wiring</span>;
  return <span className="font-mono">{renderMarkup(parseMarkup(unescapeKicadString(name)))}</span>;
}
