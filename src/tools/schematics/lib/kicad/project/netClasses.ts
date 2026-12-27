import type { NetClassPattern, NetClassSettings } from "@/tools/schematics/lib/kicad/project/parseKicadPro";

/**
 * Which net class a net is in.
 *
 * A project names a class for a net with a flag on its wires or with a
 * pattern on the net's name; a net neither names is in Default. A flag
 * comes before a pattern, and of the patterns the first that matches.
 *
 * KiCad reads a pattern with * and ? and as a regular expression as well.
 * Here it is the first alone: a project file's expression is not run, since
 * one written to be slow would hold the page for as long as it liked.
 * `unmatchedPatterns` finds the patterns that this leaves matching nothing.
 */

/** How many patterns of a project are read, and how long one may be. */
export const MAX_NET_CLASS_PATTERNS = 512;
export const MAX_NET_CLASS_PATTERN_LENGTH = 512;

/** Whether `pattern` is the whole of `name`: `*` stands for any run of characters and `?` for one. */
export function matchesNetPattern(pattern: string, name: string): boolean {
  let p = 0;
  let n = 0;
  /** The last `*` passed, and how much of the name it has taken so far. */
  let star = -1;
  let taken = 0;
  while (n < name.length) {
    if (pattern[p] === "*") {
      star = p++;
      taken = n;
    } else if (p < pattern.length && (pattern[p] === "?" || pattern[p] === name[n])) {
      p++;
      n++;
    } else if (star >= 0) {
      // The run takes one more character, and what follows it is tried again.
      p = star + 1;
      n = ++taken;
    } else {
      return false;
    }
  }
  while (pattern[p] === "*") p++;
  return p === pattern.length;
}

type Rules = { netClasses: readonly NetClassSettings[]; netClassPatterns?: readonly NetClassPattern[] };

/** The patterns as they can be used. A bundle kept in a project file can hold anything in their place. */
function usablePatterns(value: unknown): NetClassPattern[] {
  if (!Array.isArray(value)) return [];
  const patterns: NetClassPattern[] = [];
  for (const entry of value.slice(0, MAX_NET_CLASS_PATTERNS) as unknown[]) {
    if (!entry || typeof entry !== "object") continue;
    const { netClass, pattern, exact } = entry as Record<string, unknown>;
    if (typeof netClass !== "string" || typeof pattern !== "string" || pattern.length > MAX_NET_CLASS_PATTERN_LENGTH) continue;
    patterns.push(exact === true ? { netClass, pattern, exact } : { netClass, pattern });
  }
  return patterns;
}

/**
 * The class of a net, by the net's name. `flagged` holds the class a netclass flag names
 * for a net. A flag or a pattern naming a class the project does not have decides nothing.
 */
export function netClassResolver(project: Rules, flagged?: ReadonlyMap<string, string>): (netName: string) => NetClassSettings | undefined {
  const classes = new Map<string, NetClassSettings>();
  if (Array.isArray(project.netClasses)) {
    for (const netClass of project.netClasses) if (netClass && typeof netClass.name === "string" && !classes.has(netClass.name)) classes.set(netClass.name, netClass);
  }
  const patterns = usablePatterns(project.netClassPatterns);
  return (netName) => {
    const flag = flagged?.get(netName);
    const byFlag = flag === undefined ? undefined : classes.get(flag);
    if (byFlag) return byFlag;
    for (const { netClass, pattern, exact } of patterns) {
      const named = classes.get(netClass);
      if (named && (exact ? pattern === netName : matchesNetPattern(pattern, netName))) return named;
    }
    return classes.get("Default");
  };
}

/** What a regular expression has that a net's name or a * and ? pattern seldom does. */
const EXPRESSION_SYNTAX = /[[\](){}|+^$\\]/;

/** The patterns that match none of the nets and are written as regular expressions, which are not read as such. */
export function unmatchedPatterns(project: Rules, netNames: readonly string[]): string[] {
  return usablePatterns(project.netClassPatterns)
    .filter(({ pattern, exact }) => !exact && EXPRESSION_SYNTAX.test(pattern) && !netNames.some((name) => matchesNetPattern(pattern, name)))
    .map(({ pattern }) => pattern);
}
