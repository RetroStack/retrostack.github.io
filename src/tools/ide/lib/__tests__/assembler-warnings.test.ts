/**
 * What the assembler says when it assembles something other than what was
 * written. None of these fail the build: the bytes are what they were. They
 * were only never mentioned.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { assemble } from "@/tools/ide/lib/assembler-service";
import { CONVERTER_EXAMPLES } from "@/tools/ide/lib/converter-examples";
import { examplesFor } from "@/tools/ide/lib/examples";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";

type Variant = Parameters<typeof assemble>[1];

const build = (source: string, variant: Variant = "z80-zilog") => {
  const result = assemble(source, variant);
  const said = (severity: string) => result.errors.filter((error) => error.severity === severity).map((error) => `${error.line}: ${error.message}`);
  return { ok: result.success, bytes: [...result.binary], warnings: said("warning"), errors: said("error") };
};

describe("a value too large for where it goes", () => {
  it("is cut to eight bits as before, and said", () => {
    // LD A,300 loaded 44, and nothing anywhere said so.
    expect(build("  LD A,300\n")).toEqual({ ok: true, bytes: [0x3e, 0x2c], errors: [], warnings: ["1: 300 does not fit in 8 bits. It was cut to 44 (2CH)."] });
    expect(build("  NOP\n  LD A,-129\n").warnings).toEqual(["2: -129 does not fit in 8 bits. It was cut to 127 (7FH)."]);
    expect(build("  LDA #300\n", "m6502-standard")).toMatchObject({ bytes: [0xa9, 0x2c], warnings: [expect.stringMatching(/^1: 300 does not fit in 8 bits/)] });
    expect(build("  LDAA #$1FF\n", "m6800-motorola").warnings).toEqual([expect.stringMatching(/^1: 511 does not fit in 8 bits/)]);
    expect(build("  MVI A,256\n", "i8080-intel").warnings).toEqual([expect.stringMatching(/^1: 256 does not fit in 8 bits/)]);
  });

  it("is cut to sixteen bits as before, and said", () => {
    expect(build("  LD HL,70000\n")).toEqual({ ok: true, bytes: [0x21, 0x70, 0x11], errors: [], warnings: ["1: 70000 does not fit in 16 bits. It was cut to 4464 (1170H)."] });
  });

  it("is said for data too", () => {
    expect(build("  DB 1, 300, 2\n  DW 70000\n  DS 2, 999\n")).toMatchObject({
      ok: true,
      bytes: [1, 0x2c, 2, 0x70, 0x11, 0xe7, 0xe7],
      warnings: [expect.stringMatching(/^1: 300 does not fit in 8 bits/), expect.stringMatching(/^2: 70000 does not fit in 16 bits/), expect.stringMatching(/^3: 999 does not fit in 8 bits/)],
    });
  });

  it("is not said of a value that fits, signed or unsigned", () => {
    const fits = ["  LD A,255", "  LD A,-1", "  LD A,-128", "  LD A,0", "  LD HL,65535", "  LD HL,-1", "  LD HL,-32768", '  DB 255, -128, "text", 0', "  DW 65535, -32768", "  DS 4, 255", "  LD (IX+127),A", "  LD (IX-128),A", "  OUT (255),A", ""];

    expect(build(fits.join("\n")).warnings).toEqual([]);
  });
});

describe("a label defined twice", () => {
  it("is said, with both lines, and the later one is the one used as before", () => {
    // JP START went to the second START, and the first was forgotten without a word.
    expect(build("START:\n  NOP\nSTART:\n  NOP\n  JP START\n")).toEqual({
      ok: true,
      bytes: [0x00, 0x00, 0xc3, 0x01, 0x00],
      errors: [],
      warnings: ["3: START is defined twice, on line 1 and here. The later one is used."],
    });
  });

  it("is said of an EQU as of a label, and in any case of letters", () => {
    expect(build("SIZE: EQU 1\nsize: EQU 2\n  LD A,SIZE\n").warnings).toEqual(["2: SIZE is defined twice, on line 1 and here. The later one is used."]);
  });

  it("is said once, however often the source is gone through to settle its symbols", () => {
    // COUNT is used before the lines that give it a value, which takes a second pass.
    const source = "COUNT: EQU TEND-TABLE\n  LD B,COUNT\nTABLE:\n  DB 1,2,3\nTEND:\nTABLE:\n  NOP\n";

    expect(build(source).warnings).toEqual(["6: TABLE is defined twice, on line 3 and here. The later one is used."]);
  });
});

describe("a line, or the rest of one, that is left out", () => {
  it("is said of a line that is not understood at all", () => {
    expect(build("  5 + 3\n  NOP\n")).toEqual({ ok: true, bytes: [0x00], errors: [], warnings: ["1: This line was not understood and was left out: 5 + 3"] });
    expect(build("  NOP\n  , ,\n").warnings).toEqual(["2: This line was not understood and was left out: , ,"]);
  });

  it("is said of what follows a label and is neither an instruction nor a comment", () => {
    expect(build("LOOP: 5\n  NOP ; a remark\n")).toMatchObject({ bytes: [0x00], warnings: ["1: The rest of this line was left out: 5"] });
  });

  it("is not said of a comment, a blank line or a label alone", () => {
    expect(build("; a remark\n\nLOOP:\n  NOP ; another\nEND_: ; and one\n").warnings).toEqual([]);
  });
});

/*
 * Where a label needs no colon, a name that starts in column 1 is a label. So
 * is an instruction typed there: RTS at the left edge was a label called RTS,
 * no byte was assembled for it, the routine ran on into whatever followed,
 * and nothing said so.
 */
describe("an instruction in column 1 where a label needs no colon", () => {
  const SAID = (name: string) => `"${name}" starts in column 1, so it is read as a label and not as the instruction. Indent it to assemble it.`;

  it("is said of an instruction alone on its line, which assembles what it did", () => {
    expect(build("START LDA #1\nRTS\n  NOP\n", "m6502-standard")).toEqual({ ok: true, bytes: [0xa9, 0x01, 0xea], errors: [], warnings: [`2: ${SAID("RTS")}`] });
  });

  it("names it as the source wrote it, with a comment after it or at the end of the source", () => {
    expect(build("  NOP\nrts ; back\n", "m6502-standard").warnings).toEqual([`2: ${SAID("rts")}`]);
    expect(build("  NOP\nRTS", "m6502-standard").warnings).toEqual([`2: ${SAID("RTS")}`]);
  });

  it("is said where a name follows, beside the error that the name is no instruction", () => {
    // JMP is the label here, and START the instruction that is not known.
    const { ok, warnings, errors } = build("START NOP\nJMP START\n", "m6502-standard");

    expect(warnings).toEqual([`2: ${SAID("JMP")}`]);
    expect(ok).toBe(false);
    expect(errors).toHaveLength(1);
  });

  it("is said in every syntax whose labels need no colon", () => {
    expect(build("  NOP\nRET\n", "z80-edtasm").warnings).toEqual([`2: ${SAID("RET")}`]);
    expect(build("  NOP\nRET\n", "z80-tdl").warnings).toEqual([`2: ${SAID("RET")}`]);
    expect(build("  NOP\nRTS\n", "m6800-motorola").warnings).toEqual([`2: ${SAID("RTS")}`]);
    expect(build("  NOP\nRTS\n", "m6502-merlin").warnings).toEqual([`2: ${SAID("RTS")}`]);
  });

  it("is not said of an instruction that is indented, or that has its operand in column 1 too", () => {
    expect(build("  LDA #1\n  RTS\n", "m6502-standard")).toMatchObject({ bytes: [0xa9, 0x01, 0x60], warnings: [] });
    // What follows is no name, so this was an instruction before as well.
    expect(build("LDA #1\n", "m6502-standard")).toMatchObject({ bytes: [0xa9, 0x01], warnings: [] });
  });

  it("is not said of a label that is no instruction, of one with its colon, or of a name given a value", () => {
    expect(build("LOOP\nDONE NOP\n  JMP LOOP\n", "m6502-standard").warnings).toEqual([]);
    expect(build("RTS:\n  NOP\n", "m6502-standard").warnings).toEqual([]);
    expect(build("INC EQU 5\n  LDA #INC\n", "m6502-standard")).toMatchObject({ bytes: [0xa9, 0x05], warnings: [] });
  });

  it("is not said where a label needs its colon: the instruction is assembled there", () => {
    expect(build("RET\n", "z80-zilog")).toMatchObject({ bytes: [0xc9], warnings: [] });
    expect(build("RTS\n", "m6502-ca65")).toMatchObject({ bytes: [0x60], warnings: [] });
  });
});

describe("a string that is not closed, and a character that is no part of the language", () => {
  it("is said of the string, which runs to the end of its line as before", () => {
    expect(build('  DB "abc\n  NOP\n')).toEqual({ ok: true, bytes: [0x61, 0x62, 0x63, 0x00], errors: [], warnings: ['1: This string is not closed: "abc'] });
  });

  it("is said of the character, by name", () => {
    const { warnings } = build("  NOP\n  LD A,5 `\n");

    expect(warnings).toEqual(['2: "`" is not a character of this assembly language.']);
  });
});

describe("what is shipped", () => {
  const DIR = path.join(process.cwd(), "src/tools/ide/lib/machines");
  const examples = readdirSync(DIR)
    .filter((file) => file.endsWith(".json"))
    .flatMap((file) => {
      const config = JSON.parse(readFileSync(path.join(DIR, file), "utf8")) as MachineConfig;
      return examplesFor(config, "assembly").map((example) => [`${config.id}: ${example.title}`, example.source, config.defaultSyntax] as const);
    });

  it("has examples to check", () => {
    expect(examples.length).toBeGreaterThan(10);
  });

  it.each(examples)("says nothing new about %s", (_name, source, variant) => {
    expect(build(source, variant).warnings).toEqual([]);
  });

  it.each(CONVERTER_EXAMPLES.map((example) => [example.label, example.code, example.fromVariant] as const))("says nothing new about the converter's %s", (_name, source, variant) => {
    expect(build(source, variant as Variant).warnings).toEqual([]);
  });
});
