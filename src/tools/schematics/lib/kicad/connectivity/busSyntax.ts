import { escapeNetName, unescapeKicadString } from "@/tools/schematics/lib/kicad/common/kicadText";

/** Characters whose `{…}` is text markup rather than bus syntax. */
const isMarkup = (c: string | undefined) => c === "_" || c === "^" || c === "~";
const isDigit = (c: string | undefined) => c !== undefined && c >= "0" && c <= "9";

/** An odd run of backslashes before `pos` escapes the character there. */
function isEscaped(text: string, pos: number): boolean {
  let count = 0;
  for (let p = pos; p > 0 && text[p - 1] === "\\"; p--) count++;
  return count % 2 === 1;
}

/**
 * `NET_SETTINGS::ParseBusVector`: `PREFIX[a..b]` plus an optional suffix of `+ - P N`,
 * with members `PREFIX<i><suffix>` for i ascending. Spaces are allowed only quoted or
 * escaped; `{` only as markup. As in KiCad 9, markup open around the range stays in
 * the prefix and its closing braces in the suffix: `~{CS[1..2]}` is `~{CS1}`, `~{CS2}`.
 */
export function parseBusVector(bus: string): { prefix: string; members: string[] } | undefined {
  const len = bus.length;
  let prefix = "";
  let nesting = 0;
  let quoted = false;
  let i = 0;
  for (; i < len; i++) {
    const c = bus[i]!;
    if (c === '"' && !isEscaped(bus, i)) {
      quoted = !quoted;
      continue;
    }
    if (quoted) {
      prefix += c === "\\" && i + 1 < len ? bus[++i] : c;
      continue;
    }
    if (c === "{") {
      if (!isMarkup(bus[i - 1])) return undefined;
      nesting++;
      prefix += c;
      continue;
    }
    if (c === "}") {
      nesting--;
      prefix += c;
      continue;
    }
    if (c === "\\" && bus[i + 1] === " ") {
      prefix += bus[++i];
      continue;
    }
    if (c === " " || c === "]") return undefined;
    if (c === "[") break;
    prefix += c;
  }

  let begin = 0;
  let end = 0;
  let digits = "";
  if (++i >= len) return undefined;
  for (; i < len; i++) {
    if (bus[i] === "." && bus[i + 1] === ".") {
      if (digits) begin = Number(digits);
      i += 2;
      break;
    }
    if (!isDigit(bus[i])) return undefined;
    digits += bus[i];
  }
  digits = "";
  if (i >= len) return undefined;
  for (; i < len; i++) {
    if (bus[i] === "]") {
      if (digits) end = Number(digits);
      i++;
      break;
    }
    if (!isDigit(bus[i])) return undefined;
    digits += bus[i];
  }

  let suffix = "";
  for (; i < len; i++) {
    const c = bus[i]!;
    if (c === "}") nesting--;
    else if (c !== "+" && c !== "-" && c !== "P" && c !== "N") return undefined;
    suffix += c;
  }
  if (nesting !== 0 || begin === end) return undefined;
  if (begin > end) [begin, end] = [end, begin];
  return { prefix, members: Array.from({ length: end - begin + 1 }, (_, k) => `${prefix}${begin + k}${suffix}`) };
}

/**
 * `NET_SETTINGS::ParseBusGroup`: `NAME{m1 m2,m3}`, members split on spaces and commas
 * and escaped as net names. Markup braces stay part of names (`~{CAS}`).
 */
export function parseBusGroup(group: string): { name: string; members: string[] } | undefined {
  const len = group.length;
  let name = "";
  let nesting = 0;
  let quoted = false;
  let i = 0;
  for (; i < len; i++) {
    const c = group[i]!;
    if (c === '"' && !isEscaped(group, i)) {
      quoted = !quoted;
      continue;
    }
    if (quoted) {
      name += c === "\\" && i + 1 < len ? group[++i] : c;
      continue;
    }
    if (c === "{") {
      if (!isMarkup(group[i - 1])) break;
      nesting++;
      name += c;
      continue;
    }
    if (c === "}") {
      nesting--;
      name += c;
      continue;
    }
    if (c === "\\" && group[i + 1] === " ") {
      name += group[++i];
      continue;
    }
    if (c === " " || c === "[" || c === "]") return undefined;
    name += c;
  }
  if (nesting !== 0 || ++i >= len) return undefined;

  const members: string[] = [];
  const flush = (member: string) => {
    if (member) members.push(escapeNetName(member.replaceAll(" ", "\\ ")));
  };
  let member = "";
  quoted = false;
  for (; i < len; i++) {
    const c = group[i]!;
    if (c === '"' && !isEscaped(group, i)) {
      quoted = !quoted;
      continue;
    }
    if (quoted) {
      member += c === "\\" && i + 1 < len ? group[++i] : c;
      continue;
    }
    if (c === "{") {
      if (!isMarkup(group[i - 1])) return undefined;
      nesting++;
      member += c;
      continue;
    }
    if (c === "}") {
      if (nesting === 0) {
        flush(member);
        return { name, members };
      }
      nesting--;
      member += c;
      continue;
    }
    if (c === "\\" && group[i + 1] === " ") {
      member += group[++i];
      continue;
    }
    if (c === " " || c === ",") {
      flush(member);
      member = "";
      continue;
    }
    member += c;
  }
  return undefined;
}

/** `SCH_CONNECTION::IsBusLabel`. */
export function isBusLabel(text: string): boolean {
  const unescaped = unescapeKicadString(text);
  return parseBusVector(unescaped) !== undefined || parseBusGroup(unescaped) !== undefined;
}
