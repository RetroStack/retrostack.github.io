export type SAtom = string | number;
export type SItem = SNode | SAtom;

const NUMBER_RE = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;

export class SexprError extends Error {
  constructor(message: string, readonly offset: number) {
    super(message);
    this.name = "SexprError";
  }
}

/**
 * One parenthesised list. `head` is its leading atom (the KiCad token name);
 * `items` are the remaining children in file order.
 */
export class SNode {
  constructor(
    readonly head: string,
    readonly items: SItem[],
  ) {}

  child(name: string): SNode | undefined {
    for (const item of this.items) {
      if (item instanceof SNode && item.head === name) return item;
    }
    return undefined;
  }

  children(name?: string): SNode[] {
    const out: SNode[] = [];
    for (const item of this.items) {
      if (item instanceof SNode && (name === undefined || item.head === name)) out.push(item);
    }
    return out;
  }

  atoms(): SAtom[] {
    const out: SAtom[] = [];
    for (const item of this.items) {
      if (!(item instanceof SNode)) out.push(item);
    }
    return out;
  }

  atom(index: number): SAtom | undefined {
    return this.atoms()[index];
  }

  str(index = 0): string | undefined {
    const value = this.atom(index);
    return value === undefined ? undefined : String(value);
  }

  num(index = 0): number | undefined {
    const value = this.atom(index);
    if (typeof value === "number") return value;
    if (typeof value === "string" && NUMBER_RE.test(value)) return Number(value);
    return undefined;
  }

  /** True when a bare atom (e.g. `hide`) appears directly in this list. */
  hasAtom(name: string): boolean {
    return this.items.some((item) => item === name);
  }

  /**
   * KiCad booleans come in three forms: a bare atom (`hide`), an empty list
   * (`(hide)`), or a list with a value (`(hide yes)`, `(hide no)`).
   */
  flag(name: string): boolean | undefined {
    const node = this.child(name);
    if (node) {
      const value = node.atom(0);
      if (value === undefined) return true;
      return value === "yes" || value === "true";
    }
    return this.hasAtom(name) ? true : undefined;
  }

  childStr(name: string, index = 0): string | undefined {
    return this.child(name)?.str(index);
  }

  childNum(name: string, index = 0): number | undefined {
    return this.child(name)?.num(index);
  }
}

const Char = {
  Tab: 9,
  LineFeed: 10,
  CarriageReturn: 13,
  Space: 32,
  Quote: 34,
  OpenParen: 40,
  CloseParen: 41,
  Backslash: 92,
  Bar: 124,
} as const;

function isSpace(code: number): boolean {
  return code === Char.Space || code === Char.LineFeed || code === Char.CarriageReturn || code === Char.Tab;
}

function isDelimiter(code: number): boolean {
  return isSpace(code) || code === Char.OpenParen || code === Char.CloseParen || code === Char.Quote;
}

const SIMPLE_ESCAPES: Record<string, string> = {
  '"': '"',
  "\\": "\\",
  a: "\x07",
  b: "\b",
  f: "\f",
  n: "\n",
  r: "\r",
  t: "\t",
  v: "\v",
};

function readQuoted(text: string, start: number): { value: string; end: number } {
  let value = "";
  let i = start + 1;
  let runStart = i;
  while (i < text.length) {
    const code = text.charCodeAt(i);
    if (code === Char.Quote) {
      value += text.slice(runStart, i);
      return { value, end: i + 1 };
    }
    if (code === Char.Backslash) {
      value += text.slice(runStart, i);
      const next = text[i + 1] ?? "";
      if (next in SIMPLE_ESCAPES) {
        value += SIMPLE_ESCAPES[next];
        i += 2;
      } else if (next === "x") {
        const hex = /^[0-9a-fA-F]{1,2}/.exec(text.slice(i + 2, i + 4))?.[0] ?? "";
        value += hex ? String.fromCharCode(parseInt(hex, 16)) : "x";
        i += 2 + hex.length;
      } else if (/[0-7]/.test(next)) {
        const oct = /^[0-7]{1,3}/.exec(text.slice(i + 1, i + 4))?.[0] ?? "";
        value += String.fromCharCode(parseInt(oct, 8));
        i += 1 + oct.length;
      } else {
        value += next;
        i += 2;
      }
      runStart = i;
      continue;
    }
    i++;
  }
  throw new SexprError("Unterminated string", start);
}

function toAtom(token: string): SAtom {
  return NUMBER_RE.test(token) ? Number(token) : token;
}

/** Parses a KiCad S-expression document and returns its single top-level list. */
export function parseSexpr(text: string): SNode {
  const stack: { head: string | undefined; items: SItem[]; offset: number }[] = [];
  let root: SNode | undefined;
  // A byte-order mark an editor left at the start of the file is stepped
  // over. Files are read with it in place, so that their hashes are those of
  // the bytes on disk; parsed, it was an atom outside of any list.
  let i = text.charCodeAt(0) === 0xfeff ? 1 : 0;

  const push = (item: SItem, offset: number) => {
    const top = stack[stack.length - 1];
    if (!top) throw new SexprError("Atom outside of a list", offset);
    if (top.head === undefined) {
      if (item instanceof SNode) throw new SexprError("List must start with a token name", offset);
      top.head = String(item);
    } else {
      top.items.push(item);
    }
  };

  while (i < text.length) {
    const code = text.charCodeAt(i);
    if (isSpace(code)) {
      i++;
    } else if (code === Char.OpenParen) {
      stack.push({ head: undefined, items: [], offset: i });
      i++;
    } else if (code === Char.CloseParen) {
      const frame = stack.pop();
      if (!frame) throw new SexprError("Unbalanced ')'", i);
      const node = new SNode(frame.head ?? "", frame.items);
      if (stack.length === 0) {
        if (root) throw new SexprError("Multiple top-level lists", frame.offset);
        root = node;
      } else {
        push(node, frame.offset);
      }
      i++;
    } else if (code === Char.Quote) {
      const { value, end } = readQuoted(text, i);
      push(value, i);
      i = end;
    } else if (code === Char.Bar) {
      const end = text.indexOf("|", i + 1);
      if (end < 0) throw new SexprError("Unterminated |…| token", i);
      push(text.slice(i + 1, end), i);
      i = end + 1;
    } else {
      const start = i;
      while (i < text.length && !isDelimiter(text.charCodeAt(i))) i++;
      push(toAtom(text.slice(start, i)), start);
    }
  }

  if (stack.length > 0) throw new SexprError("Unbalanced '('", stack[stack.length - 1]!.offset);
  if (!root) throw new SexprError("Empty document", 0);
  return root;
}
