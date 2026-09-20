/**
 * The vendor-neutral comparison key for a part number.
 *
 * A deliberate mirror of norm_part() in the datasheet corpus's
 * scripts/ic_database.py, which its tests/test_part_keys.py pins. The corpus
 * keys part_alias.name_norm, claims.target_norm and every lookup on it, so a
 * key that disagrees here does not produce slightly different answers - it
 * produces cross-references that do not line up at all.
 *
 * @module resources/catalog/lib/partKey
 */

/**
 * Vendor prefixes the corpus strips, longest first.
 *
 * The single letters come off only when what is left is still a part number
 * (see SINGLE_PREFIX_MIN): in a databook index a leading letter is more often
 * the logic family than the vendor - "F373" is a 74F373 printed without its
 * 74, and V150..V181 are ITT tuner diodes.
 */
const PREFIXES: readonly string[] = [
  "SN", "DM", "MK", "HD", "TC", "TMM", "MSM", "IDT", "KM", "GM", "MT", "M5M",
  "UPD", "CD", "CDP", "LM", "LF", "UA", "MC", "MCM", "HM", "HN", "AM", "WS",
  "ST", "HCC", "HCF", "KS", "MB", "TMS", "TMX", "NE", "SE", "DS", "ICL", "ICM",
  "ITT", "ITI", "F", "N", "S", "P", "T", "X", "V", "Z",
]
  // Stable sort by descending length, matching Python's sorted(key=len,
  // reverse=True): TMS must be tried before T, or TMS2716 keys as MS2716.
  .map((p, i) => [p, i] as const)
  .sort((a, b) => b[0].length - a[0].length || a[1] - b[1])
  .map(([p]) => p);

/** A single-letter prefix comes off only if at least this much remains. */
const SINGLE_PREFIX_MIN = 4;

/** µ in any of its three Unicode spellings is a U. */
function foldMicro(s: string): string {
  return s.replace(/[µμΜ]/g, "U");
}

/**
 * Uppercase, drop punctuation, strip a known vendor prefix, then fold the
 * 54-series (military) onto the 74-series (commercial) - the same die at a
 * different temperature grade, which is why the fold runs after the prefix
 * comes off and ITT5400 and ITT7400 collide.
 */
export function partKey(printed: string): string {
  if (!printed) return "";
  let s = foldMicro(printed).toUpperCase().replace(/[^A-Z0-9]/g, "");
  for (const p of PREFIXES) {
    if (
      s.startsWith(p) &&
      s.length > p.length &&
      /\d/.test(s[p.length]) &&
      (p.length > 1 || s.length - p.length >= SINGLE_PREFIX_MIN)
    ) {
      s = s.slice(p.length);
      break;
    }
  }
  return s.replace(/^54([A-Z]*\d)/, "74$1");
}

/**
 * A key for the printed spelling, not the part.
 *
 * partKey() folds SN74LS00, DM74LS00 and T74LS00 onto one key, which is what
 * makes it a part key - and exactly why it cannot answer "do we already list
 * this spelling". That question is about the characters on the package.
 */
export function spellingKey(printed: string): string {
  return foldMicro(printed ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/**
 * Whether two printed part numbers name the same part.
 */
export function samePart(a: string, b: string): boolean {
  const ka = partKey(a);
  return ka !== "" && ka === partKey(b);
}
