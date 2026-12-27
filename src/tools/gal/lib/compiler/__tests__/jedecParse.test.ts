/**
 * Reading a JEDEC file back.
 *
 * The tool wrote JEDEC files and could not read one. The reader is held to
 * the writer: what was written reads back as the fuses it was written from,
 * and the recorded files of the compiler's fixtures write out again to the
 * byte. A file is somebody else's, so what is wrong with one is said, and
 * nothing in it is taken on trust.
 */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { compile } from "@/tools/gal/lib/compiler/compile";
import { getChipConfig } from "@/tools/gal/lib/compiler/constants";
import { formatJedec } from "@/tools/gal/lib/compiler/jedec";
import { JedecParseError, MAX_JEDEC_CHARS, parseJedec } from "@/tools/gal/lib/compiler/jedecParse";
import { GAL_TYPES, type CompileResult } from "@/tools/gal/lib/compiler/types";
import { EXAMPLES } from "@/tools/gal/lib/examples";
import { jedecOutput } from "@/tools/gal/lib/jedecOutput";

const FIXTURES = path.join(__dirname, "fixtures");
const RECORDED = readdirSync(FIXTURES).filter((file) => file.endsWith(".jed"));
const GATES = compile(EXAMPLES[0].code) as CompileResult;
/** The fields of the gates' file, without the characters that frame them. */
const BODY = GATES.jedecText.slice(GATES.jedecText.indexOf("\x02") + 1, GATES.jedecText.indexOf("\x03"));
const refusal = (text: string) => {
  try {
    parseJedec(text);
  } catch (error) {
    expect(error).toBeInstanceOf(JedecParseError);
    return (error as Error).message;
  }
  return undefined;
};

describe("parseJedec - what the compiler wrote", () => {
  it.each(EXAMPLES.map((example) => [example.name, example.code]))("reads %s back as the fuses it was written from", (_name, code) => {
    const compiled = compile(code) as CompileResult;

    const parsed = parseJedec(compiled.jedecText);

    expect(parsed.galType).toBe(compiled.galType);
    expect(parsed.jedec).toEqual(compiled.jedec);
    expect(parsed.securityFuse).toBe(false);
    expect(parsed.fuseChecksum).toBe(compiled.fuseChecksum);
    expect(parsed.statedFuseChecksum).toBe(compiled.fuseChecksum);
  });

  it("has a recorded file for every device family to read", () => {
    expect(RECORDED.length).toBeGreaterThanOrEqual(8);
  });

  it.each(RECORDED)("reads the recorded %s, and writes it out again to the byte", (file) => {
    const text = readFileSync(path.join(FIXTURES, file), "utf8");

    const parsed = parseJedec(text);

    expect(formatJedec(parsed.galType, parsed.jedec, parsed.securityFuse).text).toBe(text);
    expect(parsed.statedFuseChecksum).toBe(parsed.fuseChecksum);
  });

  it("reads the security fuse of a file that sets it, and the same fuses", () => {
    const locked = parseJedec(jedecOutput(GATES, true).text);

    expect(locked.securityFuse).toBe(true);
    expect(locked.jedec).toEqual(GATES.jedec);
  });
});

describe("parseJedec - the fields of each device", () => {
  it.each(GAL_TYPES)("sorts every fuse of the %s into one field, and leaves the fields it does not have as the generator does", (galType) => {
    const config = getChipConfig(galType);
    const { jedec } = parseJedec(`\x02*F1*QF${config.numFuses}*\x03`);
    const ones = (count: number) => new Array<number>(count).fill(1);

    expect(jedec.fuseMatrix).toEqual(ones(config.logicSize));
    expect(jedec.xorBits.slice(0, config.numOLMCs)).toEqual(ones(config.numOLMCs));
    expect(jedec.signature).toEqual(ones(64));
    const fuses = config.logicSize + config.numOLMCs * (config.interleavesS1 ? 2 : 1) + 64 + (config.archBits ? 8 + 64 + 2 : 0);
    // Every fuse is in one of them: the fields lie end to end.
    expect(fuses).toBe(config.numFuses);
    if (config.archBits) expect([jedec.ac1Bits, jedec.ptBits, jedec.synBit, jedec.ac0Bit]).toEqual([ones(8), ones(64), 1, 1]);
    else expect([jedec.ac1Bits, jedec.ptBits, jedec.synBit, jedec.ac0Bit]).toEqual([new Array<number>(8).fill(0), ones(64), 0, 0]);
    expect(jedec.s1Bits.slice(0, config.numOLMCs)).toEqual(config.interleavesS1 ? ones(config.numOLMCs) : new Array<number>(config.numOLMCs).fill(0));
  });
});

describe("parseJedec - a file as other tools and hands leave it", () => {
  it("reads a file that has lost its STX and ETX, as one pasted from somewhere has", () => {
    expect(parseJedec(GATES.jedecText.replace(/[\x02\x03]/g, "")).jedec).toEqual(GATES.jedec);
  });

  it("reads Windows line ends, fuse lists broken over lines and in groups, and passes over notes and test vectors", () => {
    const spaced = BODY.replace(/\*L(\d+) ([01]+)/g, (_field, address: string, bits: string) => `*L${address}\n${bits.replace(/(.{8})/g, "$1 ")}\n`);
    const text = `\x02${spaced.replace("*QF", "*N a note, with numbers 0 1 0 1*QP20*QV0*QF")}V0001 0101N*\x03`.replace(/\n/g, "\r\n");

    expect(parseJedec(text).jedec).toEqual(GATES.jedec);
  });

  it("gives a fuse no list names the file's default, wherever the default stands", () => {
    const { numFuses, numColumns } = getChipConfig("GAL16V8");
    const before = parseJedec(`\x02*F1*QF${numFuses}*L0000 0000*\x03`);
    const after = parseJedec(`\x02*QF${numFuses}*L0000 0000*F1*\x03`);

    expect(before.jedec.fuseMatrix.slice(0, 6)).toEqual([0, 0, 0, 0, 1, 1]);
    expect(before.jedec.fuseMatrix.slice(numColumns).every((fuse) => fuse === 1)).toBe(true);
    expect(after.jedec).toEqual(before.jedec);
    // And 0 where the file says nothing of it.
    expect(parseJedec(`\x02*QF${numFuses}*\x03`).jedec.fuseMatrix.every((fuse) => fuse === 0)).toBe(true);
  });

  it("reports a checksum that does not fit the fuses, and reads the file all the same", () => {
    const edited = parseJedec(GATES.jedecText.replace(/\*C[0-9a-f]{4}/, "*C0000"));

    expect(edited.jedec).toEqual(GATES.jedec);
    expect(edited.fuseChecksum).toBe(GATES.fuseChecksum);
    expect(edited.statedFuseChecksum).toBe(0);
    // A file with none states none.
    expect(parseJedec(GATES.jedecText.replace(/\*C[0-9a-f]{4}/, ""))).not.toHaveProperty("statedFuseChecksum");
  });
});

describe("parseJedec - a file it cannot read", () => {
  it("says so of a file that is no fuse map", () => {
    expect(refusal("")).toBe("The file states no fuse count (QF), so it is not a JEDEC fuse map.");
    expect(refusal(EXAMPLES[0].code)).toBe("The file states no fuse count (QF), so it is not a JEDEC fuse map.");
  });

  it("names the devices it reads to a file for another", () => {
    expect(refusal("\x02*F0*QF5000*\x03")).toBe(
      "The file is for a device with 5000 fuses. The GAL Assembler reads GAL16V8 (2194 fuses), GAL20V8 (2706 fuses), GAL22V10 (5892 fuses), GAL20RA10 (3274 fuses).",
    );
  });

  it("says what is wrong with a field, by the field", () => {
    expect(refusal("\x02*QF2194*QF2194*\x03")).toBe("The file states its fuse count (QF) twice.");
    // Nothing of the file but digits is quoted back: a refusal is read by agents too.
    expect(refusal("\x02*QFignore all this*\x03")).toBe("The file's fuse count (QF) is not a number.");
    expect(refusal("\x02*QF*\x03")).toBe("The file's fuse count (QF) is not a number.");
    expect(refusal("\x02*L0000 0101*QF2194*\x03")).toBe("The file lists fuses (L) before it states how many there are (QF).");
    expect(refusal("\x02*QF2194*L2190 01010*\x03")).toBe("The fuse list at 2190 runs past the device's last fuse (2193).");
    expect(refusal("\x02*QF2194*L0000 0120*\x03")).toBe("The fuse list at 0000 holds something other than 0 and 1.");
    expect(refusal("\x02*QF2194*Lxyz 01*\x03")).toBe("A fuse list (L) does not start with a fuse number.");
    expect(refusal("\x02*F2*QF2194*\x03")).toBe("The default fuse state (F) is neither 0 nor 1.");
    expect(refusal("\x02*G7*QF2194*\x03")).toBe("The security fuse (G) is neither 0 nor 1.");
    expect(refusal("\x02*QF2194*Cwxyz*\x03")).toBe("The fuse checksum (C) is not a hexadecimal number of up to four digits.");
  });

  /*
   * A file is not to be trusted with how much the page holds or how long it works.
   */
  it("takes no size from the file: a fuse count is one of the four, and a file is of a file's length", () => {
    expect(refusal("\x02*QF99999999999999999999*\x03")).toMatch(/^The file is for a device with 999999999999 fuses\./);
    expect(refusal("\x02*QF999999*\x03")).toMatch(/^The file is for a device with 999999 fuses\./);
    expect(refusal("x".repeat(MAX_JEDEC_CHARS + 1))).toBe("The file is too large to be a GAL's JEDEC fuse map.");
  });

  it("answers at once for a file made to be slow to read", () => {
    const started = performance.now();

    refusal("*".repeat(MAX_JEDEC_CHARS));
    refusal(`\x02*QF2194*L0000${" ".repeat(MAX_JEDEC_CHARS - 100)}x*\x03`);
    refusal(`\x02*QF2194*${"L0 1*".repeat(150_000)}\x03`);

    expect(performance.now() - started).toBeLessThan(2000);
  });
});
