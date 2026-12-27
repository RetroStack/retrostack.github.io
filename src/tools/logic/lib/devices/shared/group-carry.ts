/**
 * Carry look-ahead for a 4-bit slice: what the slice says of its carry
 * without waiting for the carry in.
 *
 * Each bit generates a carry or passes one on. The slice generates one where
 * a bit does and every bit above it passes it on, and passes one through
 * where every bit does:
 *
 *   G = g3 + p3.g2 + p3.p2.g1 + p3.p2.p1.g0
 *   P = p3.p2.p1.p0
 *
 * Its carry out is then G, or P with the carry in. A 74LS182 works the
 * carries of four slices from their Gs and Ps by the same two lines.
 */

/** Group generate and propagate, from each bit's own: bit 0 of each word is the slice's lowest. */
export function groupCarry(generate: number, propagate: number): { generate: boolean; propagate: boolean } {
  let carried = false;
  for (let bit = 0; bit < 4; bit++) {
    carried = ((generate >> bit) & 1) === 1 || (((propagate >> bit) & 1) === 1 && carried);
  }
  return { generate: carried, propagate: (propagate & 0xf) === 0xf };
}

/**
 * The same for the 74LS381 and 74LS382, whose three arithmetic functions
 * each add two words: B and NOT A, A and NOT B, A and B. Null for the other
 * five, which add nothing.
 */
export function aluGroupCarry(select: number, a: number, b: number): { generate: boolean; propagate: boolean } | null {
  if (select < 1 || select > 3) return null;
  const x = select === 1 ? ~a & 0xf : a;
  const y = select === 2 ? ~b & 0xf : b;
  return groupCarry(x & y, x | y);
}
