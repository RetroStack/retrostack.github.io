/**
 * The error detection and correction of the 74LS630 and the 74LS636, held to
 * the two tables their data sheet gives for each: which data bits each check
 * bit is the parity of, and the syndrome each single error reads back as.
 * The syndrome tables are written out here, apart from the code's own check
 * word tables, so that each is a check on the other.
 */
import { createEdac, SN74LS630_CODE, SN74LS636_CODE, type EdacCode } from "@/tools/logic/lib/devices/74xx/special/edac";

/** ERROR SYNDROME TABLE of the 'LS636: CB0 to CB4, a low where that check group's parity is wrong. */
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

/** ERROR SYNDROME TABLE of the 'LS630: CB0 to CB5. */
const LS630_SYNDROMES: Record<string, string> = {
  DB0: "LLHLHH",
  DB1: "LHLLHH",
  DB2: "HLLLHH",
  DB3: "LLHHLH",
  DB4: "LHLHLH",
  DB5: "HLLHLH",
  DB6: "HLHLLH",
  DB7: "HHLLLH",
  DB8: "LLHHHL",
  DB9: "LHLHHL",
  DB10: "LHHLHL",
  DB11: "HLHLHL",
  DB12: "HHLLHL",
  DB13: "LHHHLL",
  DB14: "HLHHLL",
  DB15: "HHLHLL",
  CB0: "LHHHHH",
  CB1: "HLHHHH",
  CB2: "HHLHHH",
  CB3: "HHHLHH",
  CB4: "HHHHLH",
  CB5: "HHHHHL",
  "NO ERROR": "HHHHHH",
};

/** A check word or a syndrome as the tables write it: CB0 first. */
const levels = (word: number, bits: number) => Array.from({ length: bits }, (_, i) => ((word >> i) & 1 ? "H" : "L")).join("");

describe.each([
  ["74LS636", SN74LS636_CODE, LS636_SYNDROMES, 8, 5],
  ["74LS630", SN74LS630_CODE, LS630_SYNDROMES, 16, 6],
] as [string, EdacCode, Record<string, string>, number, number][])("the %s's code", (_part, code, syndromes, dataBits, checkBits) => {
  const edac = createEdac(code);
  const dataMask = 2 ** dataBits - 1;
  const allChecks = (1 << checkBits) - 1;
  /** Every word of the eight-bit part; of the sixteen-bit one, its ends and one in every 97. */
  const words = Array.from({ length: 2 ** dataBits }, (_, word) => word).filter((word) => dataBits === 8 || word % 97 === 0 || word === dataMask);
  const fail = (what: string, data: number, reading: unknown): never => {
    throw new Error(`${what}, data ${data.toString(2).padStart(dataBits, "0")}: ${JSON.stringify(reading)}`);
  };

  it("has its data bits under its check bits, each data bit in three check groups of its own", () => {
    expect([code.dataBits, code.groups.length]).toEqual([dataBits, checkBits]);
    const membership = Array.from({ length: dataBits }, (_, bit) => code.groups.map((group, i) => (group.includes(bit) ? i : -1)).filter((i) => i >= 0));
    for (const of of membership) expect(of).toHaveLength(3);
    expect(new Set(membership.map((of) => of.join())).size).toBe(dataBits);
  });

  it("reads every word back as written with no flag and the table's NO ERROR syndrome", () => {
    for (let data = 0; data <= dataMask; data++) {
      const reading = edac.read(data, edac.checkWord(data));
      if (reading.sef || reading.def || reading.corrected !== data || reading.syndrome !== allChecks) fail("read back clean", data, reading);
    }
    expect(levels(allChecks, checkBits)).toBe(syndromes["NO ERROR"]);
  });

  it("flags one wrong data bit as a single error, corrects it, and names it by the table's syndrome", () => {
    for (let bit = 0; bit < dataBits; bit++) {
      for (let data = 0; data <= dataMask; data++) {
        const reading = edac.read(data ^ (1 << bit), edac.checkWord(data));
        if (!reading.sef || reading.def || reading.corrected !== data || levels(reading.syndrome, checkBits) !== syndromes[`DB${bit}`]) fail(`DB${bit} wrong`, data, reading);
      }
    }
  });

  it("flags one wrong check bit as a single error, passes the data as it was read, and names the bit", () => {
    for (let bit = 0; bit < checkBits; bit++) {
      for (let data = 0; data <= dataMask; data++) {
        const reading = edac.read(data, edac.checkWord(data) ^ (1 << bit));
        if (!reading.sef || reading.def || reading.corrected !== data || levels(reading.syndrome, checkBits) !== syndromes[`CB${bit}`]) fail(`CB${bit} wrong`, data, reading);
      }
    }
  });

  it("flags any two wrong bits of the word as a double error, and corrects nothing", () => {
    const total = dataBits + checkBits;
    for (const data of words) {
      const check = edac.checkWord(data);
      for (let a = 0; a < total; a++) {
        for (let b = a + 1; b < total; b++) {
          const flipped = 2 ** a + 2 ** b;
          const read = data ^ (flipped & dataMask);
          const reading = edac.read(read, check ^ Math.floor(flipped / 2 ** dataBits));
          if (!(reading.sef && reading.def && reading.corrected === read)) fail(`bits ${a} and ${b} wrong`, data, reading);
        }
      }
    }
  });
});

describe("the 74LS636's check word", () => {
  const edac = createEdac(SN74LS636_CODE);

  it("is all lows for data of all lows, and has four data bits under CB0", () => {
    expect(edac.checkWord(0x00)).toBe(0b00000);
    // All highs: CB0 is the parity of four bits, the others of five.
    expect(levels(edac.checkWord(0xff), 5)).toBe("LHHHH");
    // DB0 alone is in the groups of CB0, CB1 and CB3.
    expect(levels(edac.checkWord(0x01), 5)).toBe("HHLHL");
  });

  it("detects all highs from memory, and takes all lows for a word, as the data sheet says of this part", () => {
    expect(edac.read(0xff, 0b11111).sef).toBe(true);
    expect(edac.read(0x00, 0b00000)).toMatchObject({ sef: false, def: false });
  });
});

describe("the 74LS630's check word", () => {
  const edac = createEdac(SN74LS630_CODE);

  it("has CB0 and CB1 in the inverted sense: they are high for data of all lows", () => {
    expect(levels(edac.checkWord(0x0000), 6)).toBe("HHLLLL");
    // Every group has eight data bits, so all highs has the same check word.
    expect(levels(edac.checkWord(0xffff), 6)).toBe("HHLLLL");
    // DB0 alone is in the groups of CB0, CB1 and CB3.
    expect(levels(edac.checkWord(0x0001), 6)).toBe("LLLHLL");
  });

  it("detects all lows and all highs from memory, which is what the two inverted bits are for", () => {
    expect(edac.read(0x0000, 0b000000)).toMatchObject({ sef: true, def: true });
    expect(edac.read(0xffff, 0b111111)).toMatchObject({ sef: true, def: true });
  });
});
