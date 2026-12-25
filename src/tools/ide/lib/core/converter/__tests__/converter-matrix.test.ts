/**
 * The conversion matrix.
 *
 * `converter.test.ts` covers eight hand-picked pairs. This covers **every**
 * ordered pair the tool offers — legal and illegal — driven from
 * `getAvailableVariants()` rather than from a list written out here, so a new
 * variant is in the matrix the day it is registered.
 *
 * The reference program deliberately exercises each thing that varies between
 * variants: hex literals, indirection, a label, a comment and a directive. A
 * program of bare `NOP`s would convert cleanly between anything and prove
 * nothing.
 */
import { convert, getAvailableVariants, isCrossCpuSupported } from "@/tools/ide/lib/core/converter/converter";
import { detectSyntax } from "@/tools/ide/lib/core/assembler/syntax/detect";
import { assemble } from "@/tools/ide/lib/assembler-service";
import { registerAllCpus } from "@/tools/ide/lib/cpu/register-all";
import type { SyntaxVariant } from "@/tools/ide/lib/types/assembler";

registerAllCpus();

const GROUPS = getAvailableVariants();

/** Every variant the tool offers, with the CPU it belongs to. */
const VARIANTS: { cpu: string; variant: SyntaxVariant }[] = GROUPS.flatMap((group) =>
  group.variants.map((v) => ({ cpu: group.cpu, variant: v.variant })),
);

/** A short program per CPU, exercising the constructs that differ. */
const PROGRAMS: Record<string, string> = {
  z80: ["; header", "START:", "\tLD A,0FFH", "\tLD (1234H),A", "\tNOP", "\tRET"].join("\n"),
  i8080: ["; header", "START:", "\tMVI A,0FFH", "\tSTA 1234H", "\tNOP", "\tRET"].join("\n"),
  m6502: ["; header", "START:", "\tLDA #$FF", "\tSTA $1234", "\tNOP", "\tRTS"].join("\n"),
  m6800: ["; header", "START:", "\tLDAA #$FF", "\tSTAA $1234", "\tNOP", "\tRTS"].join("\n"),
};

function programFor(cpu: string): string {
  const source = PROGRAMS[cpu];
  if (!source) throw new Error(`No reference program for ${cpu} — add one when the CPU is registered`);
  return source;
}

/** Every ordered pair of distinct variants. */
const PAIRS = VARIANTS.flatMap((from) =>
  VARIANTS.filter((to) => to.variant !== from.variant).map((to) => [from, to] as const),
);

const LEGAL = PAIRS.filter(([from, to]) => isCrossCpuSupported(from.cpu, to.cpu));
const ILLEGAL = PAIRS.filter(([from, to]) => !isCrossCpuSupported(from.cpu, to.cpu));

describe("the matrix itself", () => {
  it("covers every registered variant, not a list written out by hand", () => {
    // Six Z80, four 6502, two 6800 and one Intel at the time of writing. The
    // assertion is that the matrix is derived, not that the count is fixed.
    expect(VARIANTS.length).toBeGreaterThanOrEqual(12);
    expect(PAIRS.length).toBe(VARIANTS.length * (VARIANTS.length - 1));
  });

  it("has both a legal and an illegal half", () => {
    expect(LEGAL.length).toBeGreaterThan(0);
    expect(ILLEGAL.length).toBeGreaterThan(0);
  });

  it("has a reference program for every registered CPU", () => {
    for (const group of GROUPS) expect(() => programFor(group.cpu)).not.toThrow();
  });
});

const SAME_CPU = LEGAL.filter(([from, to]) => from.cpu === to.cpu);
const CROSS_CPU = LEGAL.filter(([from, to]) => from.cpu !== to.cpu);

describe.each(SAME_CPU)("%s → %s", (from, to) => {
  it("produces output without erroring", () => {
    const result = convert({ source: programFor(from.cpu), fromVariant: from.variant, toVariant: to.variant });

    expect(result.errors).toEqual([]);
    expect(result.output.trim().length).toBeGreaterThan(0);
  });

  it("keeps every line of the program", () => {
    const result = convert({ source: programFor(from.cpu), fromVariant: from.variant, toVariant: to.variant });

    // The reference program has one label, one comment and four instructions.
    // A conversion that silently drops a node is the failure worth catching.
    expect(result.nodeCount).toBeGreaterThanOrEqual(4);
  });

  it("keeps the label", () => {
    const result = convert({ source: programFor(from.cpu), fromVariant: from.variant, toVariant: to.variant });
    expect(result.output.toUpperCase()).toContain("START");
  });
});

describe.each(CROSS_CPU)("%s → %s", (from, to) => {
  it("produces output, marking anything it could not map", () => {
    /*
     * A cross-CPU conversion is allowed to report per-line failures - the two
     * instruction sets are not in bijection - but it must still emit a file,
     * and anything it could not translate has to appear as a comment rather
     * than vanish. Silent loss is the failure worth catching.
     */
    const result = convert({ source: programFor(from.cpu), fromVariant: from.variant, toVariant: to.variant });

    expect(result.output.trim().length).toBeGreaterThan(0);
    for (const error of result.errors) {
      expect(error).toMatch(/^Line \d+: No .* equivalent for /);
    }
    expect(result.output.split("\n").filter((l) => l.includes("No 8080 equivalent")).length).toBe(
      result.errors.length,
    );
  });
});

describe.each(ILLEGAL)("%s → %s is refused", (from, to) => {
  it("errors rather than emitting plausible-looking wrong output", () => {
    /*
     * The worst failure mode this tool has. A 6502 program run through the
     * Z80 emitter would produce something that looks like assembly and
     * assembles to nonsense, and nothing downstream would notice.
     */
    const result = convert({ source: programFor(from.cpu), fromVariant: from.variant, toVariant: to.variant });

    // The reason it was not converted, which is no warning about a conversion.
    expect(result.error).toContain("incompatible instruction sets");
    expect(result.errors).toEqual([]);
    expect(result.output).toBe("");
  });
});

describe("round trips", () => {
  /** Every pair within one CPU, both ways. */
  const withinCpu = LEGAL.filter(([from, to]) => from.cpu === to.cpu);

  it.each(withinCpu)("%s → %s → back keeps the instructions", (from, to) => {
    const source = programFor(from.cpu);
    const there = convert({ source, fromVariant: from.variant, toVariant: to.variant });
    const back = convert({ source: there.output, fromVariant: to.variant, toVariant: from.variant });

    expect(back.errors).toEqual([]);
    // Not text equality: a variant that writes `0FFH` where another writes
    // `$FF` cannot round-trip character for character, and asserting that it
    // does would only be asserting the emitter against itself. The node count
    // is what has to survive.
    expect(back.nodeCount).toBe(there.nodeCount);
  });

  it("is text-identical when a variant is converted to itself", () => {
    // The one case where an exact comparison is meaningful: emitting a
    // variant's own parse must be a fixed point, or every round trip drifts.
    for (const { cpu, variant } of VARIANTS) {
      const once = convert({ source: programFor(cpu), fromVariant: variant, toVariant: variant });
      const twice = convert({ source: once.output, fromVariant: variant, toVariant: variant });
      expect(twice.output).toBe(once.output);
    }
  });
});

describe("the refusal path", () => {
  it("names an unknown source variant", () => {
    const result = convert({
      source: "NOP",
      fromVariant: "z80-nonexistent" as SyntaxVariant,
      toVariant: "z80-zilog",
    });

    expect(result.error).toContain("Unknown source variant");
  });

  it("names an unknown target variant", () => {
    const result = convert({
      source: "NOP",
      fromVariant: "z80-zilog",
      toVariant: "z80-nonexistent" as SyntaxVariant,
    });

    expect(result.error).toContain("Unknown target variant");
  });

  it("treats empty source as nothing to do, not as an error", () => {
    const result = convert({ source: "   \n\n  ", fromVariant: "z80-zilog", toVariant: "z80-edtasm" });

    expect(result).toEqual({ output: "", errors: [], nodeCount: 0 });
  });
});

describe("what the UI may disable", () => {
  /*
   * The cross-CPU restriction is invisible until you try it: the view shows
   * every target and disables the ones it cannot reach. This pins the rule the
   * view has to disable *by*, so the two cannot drift apart.
   */
  it("allows every pair inside the Intel/Zilog family", () => {
    for (const from of ["z80", "i8080", "i8085"]) {
      for (const to of ["z80", "i8080", "i8085"]) {
        expect(isCrossCpuSupported(from, to)).toBe(true);
      }
    }
  });

  it("allows a CPU to itself, whatever it is", () => {
    for (const group of GROUPS) expect(isCrossCpuSupported(group.cpu, group.cpu)).toBe(true);
  });

  it("refuses every pair that crosses out of that family", () => {
    for (const from of ["m6502", "m6800"]) {
      for (const to of ["z80", "i8080", "i8085"]) {
        expect(isCrossCpuSupported(from, to)).toBe(false);
        expect(isCrossCpuSupported(to, from)).toBe(false);
      }
    }
  });

  it("refuses 6502 to 6800, which share no lineage at all", () => {
    expect(isCrossCpuSupported("m6502", "m6800")).toBe(false);
  });

  it("hides the two variants that duplicate another CPU's syntax", () => {
    // The 6510 shares the 6502's syntax and the 8085 shares the 8080's, so
    // listing them would give the user two identical choices.
    const ids = GROUPS.map((g) => g.cpu);
    expect(ids).not.toContain("m6510");
    expect(ids).not.toContain("i8085");
  });
});

describe("auto-detection", () => {
  it.each([
    ["z80", "z80-zilog"],
    ["i8080", "i8080-intel"],
    ["m6502", "m6502-standard"],
    ["m6800", "m6800-motorola"],
  ])("recognises the %s reference program", (cpu, variant) => {
    expect(detectSyntax(programFor(cpu)).variant).toBe(variant);
  });

  it("scores an unambiguous program above an ambiguous one", () => {
    // `NOP` and `RET` exist in more than one instruction set, so nothing in
    // this program picks a side. It is the case the dropdown auto-populates
    // from, and the one that should not be trusted.
    const ambiguous = detectSyntax("\tNOP\n\tNOP\n");
    const clear = detectSyntax(programFor("z80"));

    expect(clear.confidence).toBeGreaterThan(ambiguous.confidence);
  });

  it("still returns a variant for input it cannot place", () => {
    // The caller populates a dropdown with this; returning nothing would leave
    // it blank. A low-confidence guess is the contract.
    const result = detectSyntax("this is not assembly at all");

    expect(result.variant).toBeTruthy();
    expect(result.cpu).toBeTruthy();
  });

  it("picks the higher-scoring CPU when a program could be either", () => {
    // `LDA`/`STA` are 6502 *and* 8080 mnemonics. The `#$` immediate is what
    // breaks the tie towards the 6502.
    expect(detectSyntax("\tLDA #$FF\n\tSTA $1234\n").cpu).toBe("m6502");
    expect(detectSyntax("\tLDA 1234H\n\tMOV B,A\n").cpu).toBe("i8080");
  });
});


describe("Z80 loads through a 16-bit address reach the 8080", () => {
  /*
   * `mapZ80LD` has arms for `LD (nn),A → STA`, `LD A,(nn) → LDA`,
   * `LD HL,(nn) → LHLD` and `LD (nn),HL → SHLD`, and none of them fired. Each
   * was guarded on the operand's value being a number, and the parser keeps an
   * indirect operand's value as the text with its brackets: every such load
   * came out as a "No 8080 equivalent" comment, in hex or decimal, with a
   * number or a label. The 8080 → Z80 direction mapped `STA 1234H` perfectly
   * well, so a round trip turned a working store into a comment. The arms go
   * by what the parser records as inside the brackets.
   */
  const to8080 = (source: string) => convert({ source, fromVariant: "z80-zilog", toVariant: "i8080-intel" });
  /** The instructions of the output: what is left of each line without its comment. */
  const instructions = (output: string) =>
    output
      .split("\n")
      .map((line) => line.replace(/;.*$/, "").trim().replace(/\s+/g, " "))
      .filter(Boolean);

  it.each([
    ["LD (1234H),A", "STA 1234H"],
    ["LD A,(1234H)", "LDA 1234H"],
    ["LD HL,(1234H)", "LHLD 1234H"],
    ["LD (1234H),HL", "SHLD 1234H"],
    ["LD (4660),A", "STA 1234H"],
    ["LD A,(BUFFER)", "LDA BUFFER"],
    ["LD (BUFFER),HL", "SHLD BUFFER"],
    ["LD HL,(BUFFER+2)", "LHLD BUFFER+2"],
  ])("%s becomes %s", (source, expected) => {
    const result = to8080(`\t${source}\n`);

    expect(result.errors).toEqual([]);
    expect(instructions(result.output)).toEqual([expected]);
  });

  it("maps the other direction as before", () => {
    const result = convert({ source: "\tSTA 1234H\n", fromVariant: "i8080-intel", toVariant: "z80-zilog" });

    expect(result.errors).toEqual([]);
    expect(result.output.toUpperCase()).toContain("LD");
  });

  it("comes back as the store it was on a Z80 → 8080 → Z80 round trip", () => {
    const there = to8080("\tLD (1234H),A\n");
    const back = convert({ source: there.output, fromVariant: "i8080-intel", toVariant: "z80-zilog" });

    expect(back.errors).toEqual([]);
    // The Zilog profile writes its hex suffix in lower case.
    expect(instructions(back.output)).toEqual(["LD (1234h),A"]);
  });

  it.each([
    ["LD A,(HL)", "MOV A,M"],
    ["LD (HL),A", "MOV M,A"],
    ["LD A,(DE)", "LDAX D"],
    ["LD (BC),A", "STAX B"],
  ])("leaves %s, a load through a register, as %s", (source, expected) => {
    expect(instructions(to8080(`\t${source}\n`).output)).toEqual([expected]);
  });

  it.each(["LD BC,(1234H)", "LD (1234H),DE", "LD A,(IX+5)", "LD B,(1234H)"])("still has no 8080 instruction for %s, and says so", (source) => {
    const result = to8080(`\t${source}\n`);

    expect(result.output).toContain("No 8080 equivalent");
    expect(instructions(result.output)).toEqual([]);
    expect(result.errors).toHaveLength(1);
  });

  it.each([
    ["IN A,(0FEH)", "IN 0FEH"],
    ["OUT (0FEH),A", "OUT 0FEH"],
    ["OUT (10H),A", "OUT 10H"],
    ["IN A,(254)", "IN 0FEH"],
    ["OUT (PORT),A", "OUT PORT"],
  ])("gives %s the port it names: %s", (source, expected) => {
    // The port was read with parseInt off the text in the brackets: 0FEH was
    // port 0, and 10H port 10 decimal - an instruction, and the wrong one.
    expect(instructions(to8080(`\t${source}\n`).output)).toEqual([expected]);
  });

  it.each([
    ["IN A,(11111110B)", "IN 0FEH"],
    ["IN A,(PORT+1)", "IN PORT+1"],
  ])("reads a port written as %s", (source, expected) => {
    expect(instructions(to8080(`\t${source}\n`).output)).toEqual([expected]);
  });

  it.each(["IN A,(C)", "OUT (C),A", "IN B,(C)", "OUT (C),B"])("has no 8080 instruction for %s, whose port is in a register, and says so", (source) => {
    // With A it was let through with the register for a port: IN A,(C) became
    // an IN of something called C, and no error.
    const result = to8080(`\t${source}\n`);

    expect(result.output).toContain("No 8080 equivalent");
    expect(instructions(result.output)).toEqual([]);
    expect(result.errors).toHaveLength(1);
  });

  it("still maps the register-pair loads it does handle", () => {
    // The arms that do not go through an indirect operand work, which is why
    // this is a guard problem rather than a missing feature.
    const result = convert({ source: "\tLD A,(BC)\n\tLD SP,HL\n", fromVariant: "z80-zilog", toVariant: "i8080-intel" });

    expect(result.errors).toEqual([]);
    expect(result.output.toUpperCase()).toContain("LDAX");
    expect(result.output.toUpperCase()).toContain("SPHL");
  });
});

describe("what the other processor has no instruction for", () => {
  const to8080 = (source: string) => convert({ source, fromVariant: "z80-zilog", toVariant: "i8080-intel" });
  const instructions = (output: string) => output.split("\n").map((line) => line.replace(/;.*$/, "").trim().replace(/\s+/g, " ")).filter(Boolean);

  it.each(["AND (IX+5)", "SUB (IY+1)", "CP (IX+0)", "ADD A,(IY+2)", "ADC A,(IX+3)", "SBC A,(IY-1)"])("is not written as an 8080 instruction: %s", (source) => {
    // `AND (IX+5)` came out as `ANA (IX+5)`, without a word: an 8080 has no IX.
    const result = to8080(`\t${source}\n`);

    expect(result.output).toContain("No 8080 equivalent");
    expect(instructions(result.output)).toEqual([]);
    expect(result.errors).toHaveLength(1);
  });

  it.each([
    ["AND (HL)", "ANA M"],
    ["ADD A,(HL)", "ADD M"],
    ["SUB B", "SUB B"],
    ["ADC A,C", "ADC C"],
    ["CP 5", "CPI 5"],
  ])("still maps %s, which an 8080 has, to %s", (source, expected) => {
    const result = to8080(`\t${source}\n`);

    expect(result.errors).toEqual([]);
    expect(instructions(result.output)).toEqual([expected]);
  });

  it.each(["RIM", "SIM"])("is said of an 8085's %s on the way to a Z80, where it was passed on as if a Z80 had it", (mnemonic) => {
    const result = convert({ source: `\t${mnemonic}\n`, fromVariant: "i8085-intel", toVariant: "z80-zilog" });

    expect(result.errors).toEqual([`Line 1: Failed to convert: ${mnemonic}`]);
  });
});

describe("a string through the converter", () => {
  // The lexer reads \n, \r, \t, \0 and a backslash before any other
  // character. The converter wrote the string back with only its double
  // quotes escaped: a newline in it broke the line in two, and a backslash
  // at its end took the closing quote for an escape.
  it.each([
    ["a newline", 'DB "Hi\\n",0'],
    ["a backslash at its end", 'DB "C:\\\\",0'],
    ["a quote", 'DB "say \\"hi\\"",0'],
    ["a tab, a return and a NUL", 'DB "a\\tb\\r\\0c"'],
  ])("assembles to the same bytes with %s in it", (_name, line) => {
    const source = `\tORG 8000H\n\t${line}\n\tNOP\n`;
    const original = assemble(source, "z80-zilog");
    expect(original.errors).toEqual([]);

    for (const toVariant of ["z80-zilog", "z80-modern", "i8080-intel"] as const) {
      const converted = convert({ source, fromVariant: "z80-zilog", toVariant });
      const rebuilt = assemble(converted.output, toVariant);

      expect([toVariant, converted.errors, rebuilt.errors.map((error) => error.message), [...rebuilt.binary]]).toEqual([toVariant, [], [], [...original.binary]]);
    }
  });
});

describe("a line with no 8080 equivalent", () => {
  const to8080 = (source: string) => convert({ source, fromVariant: "z80-zilog", toVariant: "i8080-intel" });

  it("keeps its label and its comment: both went with the instruction", () => {
    // `L1: DJNZ L1 ; c` became `; *** No 8080 equivalent: DJNZ L1`, and nothing else.
    const result = to8080("L1:\tDJNZ L1 ; count down\n");

    expect(result.output.trim()).toBe("L1: ; *** No 8080 equivalent: DJNZ L1 ; count down");
    expect(result.errors).toEqual(["Line 1: No 8080 equivalent for DJNZ"]);
  });

  it("leaves a jump to that label with somewhere to go", () => {
    const result = to8080("\tORG 100H\nCOPY:\tLDIR ; move the screen\n\tJP COPY\n");
    const rebuilt = assemble(result.output, "i8080-intel");

    // The LDIR is still missing, and said to be. The jump is to a label that is there.
    expect(result.errors).toEqual(["Line 2: No 8080 equivalent for LDIR"]);
    expect(rebuilt.errors.map((error) => error.message)).toEqual([]);
    expect([...rebuilt.binary]).toEqual([0xc3, 0x00, 0x01]);
  });

  it("is as it was without a label or a comment", () => {
    expect(to8080("\tLDIR\n").output.trim()).toBe("; *** No 8080 equivalent: LDIR");
  });
});

describe("between the 8080 and the 8085", () => {
  // The two are one instruction set, written one way; the 8085 has RIM and
  // SIM besides. The converter says it can go between them, and then sent
  // the program to the mapper, which knows only the way to and from a Z80:
  // "not supported", and the text it was given back.
  const PROGRAM = "\tORG 100H\nSTART:\tMVI A,42H\n\tSTA 2000H\n\tJMP START\n";
  const go = (source: string, fromVariant: "i8080-intel" | "i8085-intel", toVariant: "i8080-intel" | "i8085-intel") => convert({ source, fromVariant, toVariant });

  it.each([["i8080-intel", "i8085-intel"], ["i8085-intel", "i8080-intel"]] as const)("is the same program from %s to %s, and assembles to the same bytes", (from, to) => {
    const result = go(PROGRAM, from, to);

    expect(result.errors).toEqual([]);
    expect([...assemble(result.output, to).binary]).toEqual([...assemble(PROGRAM, from).binary]);
  });

  it("keeps RIM and SIM on the way to an 8085, which has them", () => {
    const result = go("\tRIM\n\tSIM\n", "i8080-intel", "i8085-intel");

    expect(result.errors).toEqual([]);
    expect([...assemble(result.output, "i8085-intel").binary]).toEqual([0x20, 0x30]);
  });

  it("says an 8080 has neither, and keeps the label and the comment of the line", () => {
    const result = go("READ:\tRIM ; the masks\n\tSIM\n\tRET\n", "i8085-intel", "i8080-intel");

    expect(result.errors).toEqual(["Line 1: No 8080 equivalent for RIM", "Line 2: No 8080 equivalent for SIM"]);
    expect(result.output.split("\n").map((line) => line.trim()).filter(Boolean)).toEqual([
      "READ: ; *** No 8080 equivalent: RIM ; the masks",
      "; *** No 8080 equivalent: SIM",
      "RET",
    ]);
  });
});
