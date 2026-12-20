const ESCAPES: Record<string, string> = {
  slash: "/",
  backslash: "\\",
  dblquote: '"',
  quote: "'",
  lt: "<",
  gt: ">",
  bar: "|",
  comma: ",",
  colon: ":",
  space: " ",
  dollar: "$",
  tab: "\t",
  return: "\n",
  brace: "{",
};

const MARKUP_PREFIXES = new Set(["$", "~", "^", "_"]);

/**
 * Reverses KiCad's `EscapeString` (e.g. `A{slash}B` → `A/B`). A brace group that
 * directly follows `$ ~ ^ _` is markup or a variable and is kept verbatim.
 */
export function unescapeKicadString(text: string): string {
  if (!text.includes("{")) return text;
  let out = "";
  let i = 0;
  while (i < text.length) {
    const ch = text[i]!;
    if (ch === "{" && !MARKUP_PREFIXES.has(text[i - 1] ?? "")) {
      const close = text.indexOf("}", i + 1);
      const token = close > i ? text.slice(i + 1, close) : "";
      if (token in ESCAPES) {
        out += ESCAPES[token];
        i = close + 1;
        continue;
      }
    }
    out += ch;
    i++;
  }
  return out;
}

/** `EscapeString(…, CTX_NETNAME)`: slashes become `{slash}` and line breaks are dropped. */
export function escapeNetName(text: string): string {
  return text.replaceAll("/", "{slash}").replace(/[\r\n]/g, "");
}

export type VariableResolver = (name: string) => string | undefined;

/**
 * How much longer its variables may make a text. A title block's fields are
 * a line each; this is room for pages.
 */
export const MAX_EXPANDED_GROWTH = 4096;

/**
 * Expands `${NAME}` references. Unknown variables stay as written, as in KiCad.
 * Nested references are resolved up to a small depth to avoid cycles.
 *
 * Two things a project file can do are held off here. Variables that hold
 * many references to one another multiply with every pass - a thousand B in
 * A, a thousand C in B - and one variable can be a megabyte by itself. So a
 * text grows by MAX_EXPANDED_GROWTH at the most: a reference whose value
 * would take it further stays as written, as an unknown one does. And a
 * resolver that looks names up in a plain object finds `constructor` and
 * `toString` on it, which are not variables: only a string is a value.
 */
export function expandTextVariables(text: string, resolve: VariableResolver, depth = 4): string {
  if (!text.includes("${")) return text;
  const limit = text.length + MAX_EXPANDED_GROWTH;
  let result = text;
  for (let pass = 0; pass < depth && result.includes("${"); pass++) {
    let length = result.length;
    const next = result.replace(/\$\{([^{}]+)\}/g, (match, name: string) => {
      const value: unknown = resolve(name);
      if (typeof value !== "string") return match;
      // Looked at before the value goes in, so the limit holds whatever one value's size.
      const grown = length + value.length - match.length;
      if (grown > limit) return match;
      length = grown;
      return value;
    });
    if (next === result) break;
    result = next;
  }
  return result;
}

/**
 * `PrintableCharCount`: characters that are drawn, ignoring tabs and the
 * `^{…}`, `_{…}` and `~{…}` markup around them.
 */
export function printableCharCount(text: string): number {
  let count = 0;
  let nesting = 0;
  const markupDepths: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (ch === "\t") continue;
    if ((ch === "^" || ch === "_" || ch === "~") && text[i + 1] === "{") {
      markupDepths.push(nesting++);
      i++;
      continue;
    }
    if (ch === "{") nesting++;
    else if (ch === "}") {
      if (nesting > 0) nesting--;
      if (markupDepths[markupDepths.length - 1] === nesting) {
        markupDepths.pop();
        continue;
      }
    }
    count++;
  }
  return count;
}

const isDigitChar = (c: string | undefined) => c !== undefined && c >= "0" && c <= "9";

/** KiCad's `StrNumCmp`: compares runs of digits by value, everything else by character. */
export function strNumCompare(a: string, b: string): number {
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    let ca = a[i];
    let cb = b[j];
    if (isDigitChar(ca) && isDigitChar(cb)) {
      let na = 0;
      let nb = 0;
      do na = na * 10 + Number(a[i++]);
      while (isDigitChar(a[i]));
      do nb = nb * 10 + Number(b[j++]);
      while (isDigitChar(b[j]));
      if (na !== nb) return na < nb ? -1 : 1;
      ca = a[i] ?? "\0";
      cb = b[j] ?? "\0";
    }
    if (ca !== cb) return ca < cb ? -1 : 1;
    if (i < a.length) i++;
    if (j < b.length) j++;
  }
  if (i >= a.length && j < b.length) return -1;
  if (i < a.length && j >= b.length) return 1;
  return 0;
}
