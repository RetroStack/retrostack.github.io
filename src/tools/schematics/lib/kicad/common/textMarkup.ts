export type MarkupStyle = "overbar" | "subscript" | "superscript";

export type MarkupNode = { kind: "text"; text: string } | { kind: MarkupStyle; children: MarkupNode[] };

const STYLE_BY_PREFIX: Record<string, MarkupStyle> = {
  "~": "overbar",
  _: "subscript",
  "^": "superscript",
};

/** Inside braces `{identifier}` is text, not a closing brace (KiCad's `escapeSequence`). */
const ESCAPE_SEQUENCE = /\{[A-Za-z_][A-Za-z0-9_]*\}/y;

interface Sequence {
  nodes: MarkupNode[];
  /** Index after the sequence (after the closing brace for a group). */
  end: number;
}

/**
 * Parses KiCad text markup: `~{…}` overbar, `_{…}` subscript, `^{…}`
 * superscript, nestable. As in KiCad's grammar, an unclosed opener is literal
 * text and empty groups are dropped.
 */
export function parseMarkup(text: string): MarkupNode[] {
  // Group parses depend only on their start index; caching keeps backtracking linear per start.
  const groups = new Map<number, Sequence | null>();

  const parseGroup = (start: number): Sequence | null => {
    if (!groups.has(start)) groups.set(start, parseSequence(start, true));
    return groups.get(start)!;
  };

  const parseSequence = (start: number, nested: boolean): Sequence | null => {
    const nodes: MarkupNode[] = [];
    let buffer = "";
    const flush = () => {
      if (buffer) nodes.push({ kind: "text", text: buffer });
      buffer = "";
    };
    let pos = start;
    while (pos < text.length) {
      const ch = text[pos]!;
      const style = STYLE_BY_PREFIX[ch];
      if (style && text[pos + 1] === "{") {
        const group = parseGroup(pos + 2);
        if (group) {
          flush();
          if (group.nodes.length > 0) nodes.push({ kind: style, children: group.nodes });
          pos = group.end;
          continue;
        }
      } else if (nested && ch === "{") {
        ESCAPE_SEQUENCE.lastIndex = pos;
        const escape = ESCAPE_SEQUENCE.exec(text);
        if (escape) {
          buffer += escape[0];
          pos += escape[0].length;
          continue;
        }
      } else if (nested && ch === "}") {
        flush();
        return { nodes, end: pos + 1 };
      }
      buffer += ch;
      pos++;
    }
    if (nested) return null;
    flush();
    return { nodes, end: pos };
  };

  return parseSequence(0, false)!.nodes;
}

/** Plain text of a markup tree (markup characters removed). */
export function markupToPlainText(nodes: MarkupNode[]): string {
  return nodes.map((node) => (node.kind === "text" ? node.text : markupToPlainText(node.children))).join("");
}
