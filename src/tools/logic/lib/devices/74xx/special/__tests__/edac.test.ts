/**
 * The error detection and correction of the 74LS636, held to the two tables
 * its datasheet gives: which data bits each check bit is the parity of, and
 * the syndrome each single error reads back as. The tables are written out
 * here apart from the code's own, so that each is a check on the other.
 */
import { createEdac, SN74LS636_CODE } from "@/tools/logic/lib/devices/74xx/special/edac";

/** ERROR SYNDROME TABLE: CB0 to CB4, a low where that check group's parity is wrong. */
const LS636_SYNDROMES: Record<string, string> = {
  DB0: "LLHLH",
  DB1: "LHLLH",
  DB2: "HLLLH",
  DB3: "LLHHL",
  DB4: "LHLHL",
  DB5: "HLLHL",
  DB6: "HLHLL",
  DB7: "HHLLL",
  CB0: "LHHHH",
  CB1: "HLHHH",
  CB2: "HHLHH",
  CB3: "HHHLH",
  CB4: "HHHHL",
  "NO ERROR": "HHHHH",
};

/** A syndrome as the table writes it: CB0 first. */
const levels = (syndrome: number, bits: number) => Array.from({ length: bits }, (_, i) => ((syndrome >> i) & 1 ? "H" : "L")).join("");

describe("the 74LS636's code", () => {
  const { dataBits, groups } = SN74LS636_CODE;
  const checkBits = groups.length;
  const edac = createEdac(SN74LS636_CODE);
  const words = Array.from({ length: 1 << dataBits }, (_, word) => word);

  it("is eight data bits under five check bits, each data bit in three check groups of its own", () => {
    expect([dataBits, checkBits]).toEqual([8, 5]);
    const membership = Array.from({ length: dataBits }, (_, bit) => groups.map((group, i) => (group.includes(bit) ? i : -1)).filter((i) => i >= 0));
    for (const of of membership) expect(of).toHaveLength(3);
    expect(new Set(membership.map((of) => of.join())).size).toBe(dataBits);
  });

  it("generates a check word of all lows for data of all lows, and has four data bits under CB0", () => {
    expect(edac.checkWord(0x00)).toBe(0b00000);
    // All highs: CB0 is the parity of four bits, the others of five.
    expect(levels(edac.checkWord(0xff), checkBits)).toBe("LHHHH");
    // DB0 alone is in the groups of CB0, CB1 and CB3.
    expect(levels(edac.checkWord(0x01), checkBits)).toBe("HHLHL");
  });

  it("reads every word back as written with no flag and the table's NO ERROR syndrome", () => {
    for (const data of words) {
      expect(edac.read(data, edac.checkWord(data))).toEqual({ sef: false, def: false, corrected: data, syndrome: 0b11111 });
    }
    expect(levels(0b11111, checkBits)).toBe(LS636_SYNDROMES["NO ERROR"]);
  });

  it.each(Array.from({ length: 8 }, (_, bit) => bit))("flags one wrong data bit, DB%i, as a single error, corrects it, and names it by the table's syndrome", (bit) => {
    for (const data of words) {
      const reading = edac.read(data ^ (1 << bit), edac.checkWord(data));
      expect(reading).toMatchObject({ sef: true, def: false, corrected: data });
      expect(levels(reading.syndrome, checkBits)).toBe(LS636_SYNDROMES[`DB${bit}`]);
    }
  });

  it.each(Array.from({ length: 5 }, (_, bit) => bit))("flags one wrong check bit, CB%i, as a single error and passes the data as it was read", (bit) => {
    for (const data of words) {
      const reading = edac.read(data, edac.checkWord(data) ^ (1 << bit));
      expect(reading).toMatchObject({ sef: true, def: false, corrected: data });
      expect(levels(reading.syndrome, checkBits)).toBe(LS636_SYNDROMES[`CB${bit}`]);
    }
  });

  it("flags any two wrong bits of the thirteen as a double error, and corrects nothing", () => {
    const total = dataBits + checkBits;
    for (const data of words) {
      const check = edac.checkWord(data);
      for (let a = 0; a < total; a++) {
        for (let b = a + 1; b < total; b++) {
          const flipped = (1 << a) | (1 << b);
          const read = data ^ (flipped & 0xff);
          const reading = edac.read(read, check ^ (flipped >> dataBits));
          if (!(reading.sef && reading.def && reading.corrected === read)) {
            throw new Error(`data ${data.toString(2)}, bits ${a} and ${b}: ${JSON.stringify(reading)}`);
          }
        }
      }
    }
  });

  it("detects all highs from memory, and takes all lows for a word, as the datasheet says of each", () => {
    expect(edac.read(0xff, 0b11111).sef).toBe(true);
    expect(edac.read(0x00, 0b00000)).toMatchObject({ sef: false, def: false });
  });
});
