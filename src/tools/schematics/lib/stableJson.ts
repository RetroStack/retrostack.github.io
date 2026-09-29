/** A number rounded to `precision` decimals; never -0. */
export function roundNumber(value: number, precision: number): number {
  if (!Number.isFinite(value)) throw new Error(`Cannot store ${value} in JSON`);
  const scale = 10 ** precision;
  const rounded = Math.round(value * scale) / scale;
  return rounded === 0 ? 0 : rounded;
}

/** Compact JSON with every number rounded. */
export function compactJson(value: unknown, precision: number): string {
  return JSON.stringify(value, (_key, v: unknown) => (typeof v === "number" ? roundNumber(v, precision) : v));
}

const isRecord = (value: unknown) => typeof value === "object" && value !== null;

/** Top-level lists and maps of records print one record per line. */
function recordLines(value: unknown, precision: number): { open: string; close: string; lines: string[] } | undefined {
  if (Array.isArray(value)) {
    if (value.length === 0 || !value.every(isRecord)) return undefined;
    return { open: "[", close: "]", lines: value.map((item) => compactJson(item, precision)) };
  }
  if (!isRecord(value)) return undefined;
  const entries = Object.entries(value).filter(([, v]) => v !== undefined);
  if (entries.length === 0 || !entries.every(([, v]) => isRecord(v))) return undefined;
  return { open: "{", close: "}", lines: entries.map(([key, v]) => `${JSON.stringify(key)}: ${compactJson(v, precision)}`) };
}

/**
 * Formats a bundle file for readable, stable diffs: one top-level key per line, and
 * one record per line in top-level lists and maps of records. The same data always
 * gives the same bytes: key order as built, rounded numbers, LF, final newline.
 */
export function stableJson(doc: object, precision: number): string {
  const entries = Object.entries(doc).filter(([, v]) => v !== undefined);
  const lines = ["{"];
  entries.forEach(([key, value], i) => {
    const comma = i < entries.length - 1 ? "," : "";
    const records = recordLines(value, precision);
    if (!records) {
      lines.push(`  ${JSON.stringify(key)}: ${compactJson(value, precision)}${comma}`);
      return;
    }
    lines.push(`  ${JSON.stringify(key)}: ${records.open}`);
    records.lines.forEach((line, j) => lines.push(`    ${line}${j < records.lines.length - 1 ? "," : ""}`));
    lines.push(`  ${records.close}${comma}`);
  });
  lines.push("}");
  return `${lines.join("\n")}\n`;
}
