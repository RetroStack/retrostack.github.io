export interface SubpartNaming {
  /** Character code placed between reference and unit ("U1.A"); 0 for none. */
  separator: number;
  /** Character code of the first unit id: 'A' gives A, B…, '1' gives 1, 2…. */
  firstId: number;
}

/** `SCHEMATIC_SETTINGS::SubReference`: unit suffix of a multi-unit reference. */
export function unitSuffix(unit: number, naming: SubpartNaming = { separator: 0, firstId: 65 }): string {
  if (unit < 1) return "";
  let suffix = "";
  if (naming.firstId >= 48 && naming.firstId <= 57) suffix = String(unit);
  else {
    let n = unit;
    do {
      const u = (n - 1) % 26;
      suffix = String.fromCharCode(naming.firstId + u) + suffix;
      n = (n - u - 1) / 26;
    } while (n > 0);
  }
  return (naming.separator ? String.fromCharCode(naming.separator) : "") + suffix;
}
