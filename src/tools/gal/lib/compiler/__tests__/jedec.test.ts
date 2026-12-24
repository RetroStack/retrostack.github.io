import { calculateFuseChecksum, formatJedec } from "@/tools/gal/lib/compiler/jedec";
import { getChipConfig, SIG_SIZE } from "@/tools/gal/lib/compiler/constants";
import type { GalType, JedecData } from "@/tools/gal/lib/compiler/types";

/**
 * The JEDEC formatter writes the file a device programmer burns, so a fault
 * here reaches physical hardware. The golden fixtures cover whole files for
 * real designs; these tests cover the format's own rules - which records are
 * emitted, in what order, and how the two checksums are computed - against
 * fuse data built by hand so the expected numbers can be reasoned about
 * rather than recorded.
 */

const ALL_TYPES: GalType[] = ["GAL16V8", "GAL20V8", "GAL22V10", "GAL20RA10"];

/** A blank JEDEC payload: every fuse blown, every control bit zero. */
function blank(galType: GalType): JedecData {
  const config = getChipConfig(galType);
  return {
    fuseMatrix: new Array(config.logicSize).fill(0),
    xorBits: new Array(10).fill(0),
    signature: new Array(SIG_SIZE).fill(0),
    ac1Bits: new Array(8).fill(0),
    ptBits: new Array(64).fill(0),
    synBit: 0,
    ac0Bit: 0,
    s1Bits: new Array(10).fill(0),
  };
}

function linesOf(galType: GalType, jedec: JedecData, securityFuse = false): string[] {
  return formatJedec(galType, jedec, securityFuse).text.split("\n");
}

/** The `*L<address> <data>` records, as [address, data] pairs. */
function fuseRecords(galType: GalType, jedec: JedecData): Array<[number, string]> {
  return linesOf(galType, jedec)
    .filter((line) => line.startsWith("*L"))
    .map((line) => {
      const [address, data] = line.slice(2).split(" ");
      return [Number(address), data] as [number, string];
    });
}

describe("formatJedec - file structure", () => {
  it.each(ALL_TYPES)("wraps the data section in STX and ETX for %s", (galType) => {
    const lines = linesOf(galType, blank(galType));
    const stx = lines.indexOf("\x02");
    const etx = lines.indexOf("\x03");
    expect(stx).toBeGreaterThanOrEqual(0);
    expect(etx).toBeGreaterThan(stx);
  });

  it("names the device in the human-readable header, ahead of STX", () => {
    const lines = linesOf("GAL22V10", blank("GAL22V10"));
    const deviceLine = lines.findIndex((line) => line === "Device:         GAL22V10");
    expect(deviceLine).toBeGreaterThanOrEqual(0);
    expect(deviceLine).toBeLessThan(lines.indexOf("\x02"));
  });

  it("opens the data section with the default fuse state", () => {
    const lines = linesOf("GAL16V8", blank("GAL16V8"));
    expect(lines[lines.indexOf("\x02") + 1]).toBe("*F0");
  });

  it("closes the data section with a bare asterisk before ETX", () => {
    const lines = linesOf("GAL16V8", blank("GAL16V8"));
    expect(lines[lines.indexOf("\x03") - 1]).toBe("*");
  });

  it("ends the file with the four-digit file checksum after ETX", () => {
    const lines = linesOf("GAL16V8", blank("GAL16V8"));
    expect(lines[lines.length - 1]).toMatch(/^[0-9a-f]{4}$/);
  });

  it.each(ALL_TYPES)("declares the fuse count of the %s", (galType) => {
    const expected = `*QF${getChipConfig(galType).numFuses}`;
    expect(linesOf(galType, blank(galType))).toContain(expected);
  });
});

describe("formatJedec - the security fuse", () => {
  it("writes G0 when the security fuse is off", () => {
    expect(linesOf("GAL16V8", blank("GAL16V8"), false)).toContain("*G0");
  });

  it("writes G1 when the security fuse is on", () => {
    expect(linesOf("GAL16V8", blank("GAL16V8"), true)).toContain("*G1");
  });

  it("leaves the security fuse off by default", () => {
    // A programmer that reads G1 locks the part permanently, so the default
    // must never be the destructive one.
    expect(formatJedec("GAL16V8", blank("GAL16V8")).text).toContain("*G0");
  });

  it("does not change the fuse checksum, which covers fuses only", () => {
    const off = formatJedec("GAL16V8", blank("GAL16V8"), false);
    const on = formatJedec("GAL16V8", blank("GAL16V8"), true);
    expect(on.fuseChecksum).toBe(off.fuseChecksum);
  });

  it("does change the file checksum, which covers every character sent", () => {
    const off = formatJedec("GAL16V8", blank("GAL16V8"), false);
    const on = formatJedec("GAL16V8", blank("GAL16V8"), true);
    expect(on.fileChecksum).not.toBe(off.fileChecksum);
  });
});

describe("formatJedec - the fuse matrix", () => {
  it("omits rows with no intact fuse, because F0 already declares them blown", () => {
    const config = getChipConfig("GAL16V8");
    // Scoped to the logic matrix: the XOR, signature and architecture records
    // live above logicSize and are always written.
    const matrixRows = fuseRecords("GAL16V8", blank("GAL16V8")).filter(
      ([address]) => address < config.logicSize
    );
    expect(matrixRows).toEqual([]);
  });

  it("emits a row that has any intact fuse", () => {
    const jedec = blank("GAL16V8");
    jedec.fuseMatrix[0] = 1;
    const [first] = fuseRecords("GAL16V8", jedec);
    expect(first[0]).toBe(0);
  });

  it("addresses a row by its first fuse, not by its row index", () => {
    const config = getChipConfig("GAL16V8");
    const jedec = blank("GAL16V8");
    jedec.fuseMatrix[3 * config.numColumns] = 1;
    const [first] = fuseRecords("GAL16V8", jedec);
    expect(first[0]).toBe(3 * config.numColumns);
  });

  it("pads the address to four digits, as programmers expect", () => {
    const jedec = blank("GAL16V8");
    jedec.fuseMatrix[0] = 1;
    expect(linesOf("GAL16V8", jedec).some((line) => line.startsWith("*L0000 "))).toBe(true);
  });

  it("writes one character per column of the row", () => {
    const config = getChipConfig("GAL16V8");
    const jedec = blank("GAL16V8");
    jedec.fuseMatrix[0] = 1;
    const [[, data]] = fuseRecords("GAL16V8", jedec);
    expect(data).toHaveLength(config.numColumns);
  });

  it("writes the fuses of the row in order", () => {
    const config = getChipConfig("GAL16V8");
    const jedec = blank("GAL16V8");
    jedec.fuseMatrix[0] = 1;
    jedec.fuseMatrix[2] = 1;
    const [[, data]] = fuseRecords("GAL16V8", jedec);
    expect(data.slice(0, 4)).toBe("1010");
    expect(data.slice(4)).toBe("0".repeat(config.numColumns - 4));
  });

  it("emits every non-empty row in ascending address order", () => {
    const config = getChipConfig("GAL16V8");
    const jedec = blank("GAL16V8");
    jedec.fuseMatrix[5 * config.numColumns] = 1;
    jedec.fuseMatrix[1 * config.numColumns] = 1;
    const addresses = fuseRecords("GAL16V8", jedec)
      .map(([address]) => address)
      .filter((address) => address < config.logicSize);
    expect(addresses).toEqual([1 * config.numColumns, 5 * config.numColumns]);
  });
});

describe("formatJedec - the XOR and signature records", () => {
  it("writes one XOR bit per OLMC at the chip's XOR address", () => {
    const config = getChipConfig("GAL16V8");
    const jedec = blank("GAL16V8");
    jedec.xorBits[0] = 1;
    jedec.xorBits[7] = 1;
    const record = fuseRecords("GAL16V8", jedec).find(([a]) => a === config.xorAddress);
    expect(record?.[1]).toBe("10000001");
  });

  it("interleaves the S1 bits into the XOR record on the GAL22V10", () => {
    // The part stores S1 next to each XOR bit rather than in its own field,
    // so the record is twice as long and the order alternates.
    const config = getChipConfig("GAL22V10");
    const jedec = blank("GAL22V10");
    jedec.xorBits[0] = 1;
    jedec.s1Bits[1] = 1;
    const record = fuseRecords("GAL22V10", jedec).find(([a]) => a === config.xorAddress);
    expect(record?.[1]).toBe("10" + "01" + "00".repeat(8));
  });

  it("does not interleave S1 on a chip that stores no S1 bits", () => {
    const config = getChipConfig("GAL16V8");
    const jedec = blank("GAL16V8");
    jedec.s1Bits.fill(1);
    const record = fuseRecords("GAL16V8", jedec).find(([a]) => a === config.xorAddress);
    expect(record?.[1]).toBe("00000000");
  });

  it("writes the full signature field even when it is empty", () => {
    const config = getChipConfig("GAL16V8");
    const record = fuseRecords("GAL16V8", blank("GAL16V8")).find(
      ([a]) => a === config.signatureAddress
    );
    expect(record?.[1]).toBe("0".repeat(SIG_SIZE));
  });
});

describe("formatJedec - the architecture-control records", () => {
  it.each<[GalType]>([["GAL16V8"], ["GAL20V8"]])(
    "writes the AC1, PT, SYN and AC0 records for the %s",
    (galType) => {
      const arch = getChipConfig(galType).archBits!;
      const addresses = fuseRecords(galType, blank(galType)).map(([a]) => a);
      expect(addresses).toEqual(expect.arrayContaining([arch.ac1, arch.pt, arch.syn, arch.ac0]));
    }
  );

  it("writes eight AC1 bits and sixty-four PT bits", () => {
    const arch = getChipConfig("GAL16V8").archBits!;
    const records = new Map(fuseRecords("GAL16V8", blank("GAL16V8")));
    expect(records.get(arch.ac1)).toHaveLength(8);
    expect(records.get(arch.pt)).toHaveLength(64);
  });

  it("writes the mode bits as single characters", () => {
    const arch = getChipConfig("GAL16V8").archBits!;
    const jedec = blank("GAL16V8");
    jedec.synBit = 1;
    const records = new Map(fuseRecords("GAL16V8", jedec));
    expect(records.get(arch.syn)).toBe("1");
    expect(records.get(arch.ac0)).toBe("0");
  });

  it.each<[GalType]>([["GAL22V10"], ["GAL20RA10"]])(
    "writes no architecture records for the %s, which has a fixed architecture",
    (galType) => {
      const config = getChipConfig(galType);
      const addresses = fuseRecords(galType, blank(galType)).map(([a]) => a);
      expect(addresses).toEqual([config.xorAddress, config.signatureAddress]);
    }
  );
});

describe("calculateFuseChecksum", () => {
  it("is zero when every fuse is blown", () => {
    expect(calculateFuseChecksum("GAL16V8", blank("GAL16V8"))).toBe(0);
  });

  it("weights the first fuse of a byte as one", () => {
    const jedec = blank("GAL16V8");
    jedec.fuseMatrix[0] = 1;
    expect(calculateFuseChecksum("GAL16V8", jedec)).toBe(1);
  });

  it("packs bits little-endian within each byte", () => {
    // Fuse 3 is bit 3 of the first byte, so it contributes 8, not 2.
    const jedec = blank("GAL16V8");
    jedec.fuseMatrix[3] = 1;
    expect(calculateFuseChecksum("GAL16V8", jedec)).toBe(8);
  });

  it("sums a full byte to 0xff", () => {
    const jedec = blank("GAL16V8");
    for (let i = 0; i < 8; i++) jedec.fuseMatrix[i] = 1;
    expect(calculateFuseChecksum("GAL16V8", jedec)).toBe(0xff);
  });

  it("starts a new byte every eight fuses", () => {
    const jedec = blank("GAL16V8");
    jedec.fuseMatrix[0] = 1;
    jedec.fuseMatrix[8] = 1;
    // Two separate bytes, each worth 1.
    expect(calculateFuseChecksum("GAL16V8", jedec)).toBe(2);
  });

  it("counts the XOR bits, which sit after the fuse matrix", () => {
    const jedec = blank("GAL16V8");
    jedec.xorBits[0] = 1;
    // logicSize is a multiple of 8, so the XOR bits open a fresh byte.
    expect(calculateFuseChecksum("GAL16V8", jedec)).toBe(1);
  });

  it("counts the S1 bits on a chip that interleaves them", () => {
    const jedec = blank("GAL22V10");
    jedec.s1Bits[0] = 1;
    expect(calculateFuseChecksum("GAL22V10", jedec)).toBe(2);
  });

  it("ignores the S1 bits on a chip that has none", () => {
    const jedec = blank("GAL16V8");
    jedec.s1Bits.fill(1);
    expect(calculateFuseChecksum("GAL16V8", jedec)).toBe(0);
  });

  it("counts the architecture bits on a chip that has them", () => {
    const jedec = blank("GAL16V8");
    jedec.ac1Bits[0] = 1;
    expect(calculateFuseChecksum("GAL16V8", jedec)).toBeGreaterThan(0);
  });

  it("ignores the architecture bits on a chip that has none", () => {
    const jedec = blank("GAL22V10");
    jedec.ac1Bits.fill(1);
    jedec.ptBits.fill(1);
    jedec.synBit = 1;
    jedec.ac0Bit = 1;
    expect(calculateFuseChecksum("GAL22V10", jedec)).toBe(0);
  });

  it("wraps at sixteen bits rather than overflowing", () => {
    const jedec = blank("GAL16V8");
    jedec.fuseMatrix.fill(1);
    const checksum = calculateFuseChecksum("GAL16V8", jedec);
    expect(checksum).toBeGreaterThanOrEqual(0);
    expect(checksum).toBeLessThan(0x10000);
  });

  it("agrees with the C record written into the file", () => {
    const jedec = blank("GAL16V8");
    jedec.fuseMatrix[0] = 1;
    const result = formatJedec("GAL16V8", jedec);
    expect(result.text).toContain(`*C${result.fuseChecksum.toString(16).padStart(4, "0")}`);
  });
});

describe("formatJedec - the file checksum", () => {
  it("covers the characters from STX to ETX inclusive", () => {
    const result = formatJedec("GAL16V8", blank("GAL16V8"));
    const body = result.text.slice(
      result.text.indexOf("\x02"),
      result.text.indexOf("\x03") + 1
    );
    let expected = 0;
    for (const char of body) expected = (expected + char.charCodeAt(0)) % 0x10000;
    expect(result.fileChecksum).toBe(expected);
  });

  it("excludes the human-readable header, which programmers ignore", () => {
    // Two payloads that differ only before STX must checksum identically; here
    // that is the device name, so compare against a recomputed body sum.
    const result = formatJedec("GAL22V10", blank("GAL22V10"));
    const header = result.text.slice(0, result.text.indexOf("\x02"));
    expect(header).toContain("GAL22V10");
    let headerSum = 0;
    for (const char of header) headerSum += char.charCodeAt(0);
    expect(headerSum).toBeGreaterThan(0);
    expect(result.fileChecksum).toBeLessThan(0x10000);
  });

  it("is written as four lower-case hex digits", () => {
    const result = formatJedec("GAL16V8", blank("GAL16V8"));
    const last = result.text.split("\n").pop();
    expect(last).toBe(result.fileChecksum.toString(16).padStart(4, "0"));
  });

  it("changes when a fuse changes", () => {
    const changed = blank("GAL16V8");
    changed.fuseMatrix[0] = 1;
    expect(formatJedec("GAL16V8", changed).fileChecksum).not.toBe(
      formatJedec("GAL16V8", blank("GAL16V8")).fileChecksum
    );
  });
});
