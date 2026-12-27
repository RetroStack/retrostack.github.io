/**
 * The error detection and correction of the SN74LS630 family: a modified
 * Hamming code that corrects one wrong bit and flags two.
 *
 * Each check bit is the parity of a group of data bits. Every data bit is in
 * exactly three groups, a set no other data bit has, so one wrong data bit
 * upsets three groups and names itself by which; one wrong check bit upsets
 * its own group alone; and two wrong bits upset an even number.
 *
 * From the Texas Instruments data sheets (SN54LS630, SN54LS631, SN74LS630,
 * SN74LS631; and SN54LS636, SN54LS637, SN74LS636, SN74LS637, D2728, April
 * 1983): the check word table, the error function table and the error
 * syndrome table of each.
 */

export interface EdacCode {
  dataBits: number;
  /** For each check bit, the data bits it is the parity of. */
  groups: readonly (readonly number[])[];
  /** The check bits whose sense is inverted. */
  inverted?: readonly number[];
}

export interface EdacReading {
  /** An error was found: one bit or two. */
  sef: boolean;
  /** Two bits are wrong, and the word is not corrected. */
  def: boolean;
  /** The data word with a single wrong data bit put right; as read otherwise. */
  corrected: number;
  /** As the part puts it on its check pins: a bit is high where its group's parity is right. */
  syndrome: number;
}

/**
 * The 'LS636's code: eight data bits, five check bits.
 *
 * No check bit's sense is inverted. The data sheet says of this part only
 * that all highs from memory are detected, where it says all lows or all
 * highs of the 'LS630, whose CB0 and CB1 it inverts for that purpose. With
 * none inverted, all lows is a word and all highs fails CB0 alone, which is
 * what it says.
 */
export const SN74LS636_CODE: EdacCode = {
  dataBits: 8,
  groups: [
    [0, 1, 3, 4],
    [0, 2, 3, 5, 6],
    [1, 2, 4, 5, 7],
    [0, 1, 2, 6, 7],
    [3, 4, 5, 6, 7],
  ],
};

/**
 * The 'LS630's code: sixteen data bits, six check bits, eight data bits to a
 * group. The sense of CB0 and CB1 is inverted, so that all lows and all
 * highs from memory are both detected.
 */
export const SN74LS630_CODE: EdacCode = {
  dataBits: 16,
  groups: [
    [0, 1, 3, 4, 8, 9, 10, 13],
    [0, 2, 3, 5, 6, 8, 11, 14],
    [1, 2, 4, 5, 7, 9, 12, 15],
    [0, 1, 2, 6, 7, 10, 11, 12],
    [3, 4, 5, 6, 7, 13, 14, 15],
    [8, 9, 10, 11, 12, 13, 14, 15],
  ],
  inverted: [0, 1],
};

/** Whether a number has an odd count of ones. */
function odd(value: number): number {
  let parity = 0;
  for (let rest = value; rest !== 0; rest &= rest - 1) parity ^= 1;
  return parity;
}

export function createEdac(code: EdacCode) {
  const masks = code.groups.map((group) => group.reduce((mask, bit) => mask | (1 << bit), 0));
  const invert = (code.inverted ?? []).reduce((mask, bit) => mask | (1 << bit), 0);
  const allGroups = (1 << masks.length) - 1;
  /** For each data bit, the groups it is in: what fails when that bit alone is wrong. */
  const signatures = Array.from({ length: code.dataBits }, (_, bit) => masks.reduce((groups, mask, i) => groups | (((mask >> bit) & 1) << i), 0));

  /** The check word a data word is written with. */
  const checkWord = (data: number): number => masks.reduce((word, mask, i) => word | (odd(data & mask) << i), 0) ^ invert;

  /** What a data word and its check word read back as. */
  const read = (data: number, check: number): EdacReading => {
    const failing = (check ^ checkWord(data)) & allGroups;
    if (failing === 0) return { sef: false, def: false, corrected: data, syndrome: allGroups };
    // Two wrong bits upset an even number of groups, one an odd number.
    const double = odd(failing) === 0;
    const wrongBit = double ? -1 : signatures.indexOf(failing);
    return { sef: true, def: double, corrected: wrongBit < 0 ? data : data ^ (1 << wrongBit), syndrome: ~failing & allGroups };
  };

  return { checkWord, read };
}
