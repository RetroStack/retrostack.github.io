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

    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors.join(" ")).toContain("incompatible instruction sets");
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

    expect(result.errors[0]).toContain("Unknown source variant");
  });

  it("names an unknown target variant", () => {
    const result = convert({
      source: "NOP",
      fromVariant: "z80-zilog",
      toVariant: "z80-nonexistent" as SyntaxVariant,
    });

    expect(result.errors[0]).toContain("Unknown target variant");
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


describe("Z80 loads through a 16-bit address do not reach the 8080", () => {
  /*
   * `mapZ80LD` has arms for `LD (nn),A → STA`, `LD A,(nn) → LDA`,
   * `LD HL,(nn) → LHLD` and `LD (nn),HL → SHLD`, and none of them fire. Each is
   * guarded on `typeof ops[n].value === "number"`, but the parser keeps an
   * indirect operand's value as the text between the brackets - so the guard
   * never holds, whether the address is written in hex or in decimal.
   *
   * The consequence is asymmetric and worth stating: the 8080 → Z80 direction
   * maps `STA 1234H` to `LD (1234H),A` perfectly well, so a Z80 → 8080 → Z80
   * round trip turns a working store into a comment. Reported, not fixed.
   */
  it.each([
    ["\tLD (1234H),A\n", "STA"],
    ["\tLD A,(1234H)\n", "LDA"],
    ["\tLD HL,(1234H)\n", "LHLD"],
    ["\tLD (1234H),HL\n", "SHLD"],
  ])("%s becomes a comment rather than %s", (source, expected) => {
    const result = convert({ source, fromVariant: "z80-zilog", toVariant: "i8080-intel" });

    expect(result.output).toContain("No 8080 equivalent");
    expect(result.output).not.toContain(expected);
    expect(result.errors).toHaveLength(1);
  });

  it("is not about the number's base — decimal fails the same way", () => {
    const result = convert({ source: "\tLD (4660),A\n", fromVariant: "z80-zilog", toVariant: "i8080-intel" });
    expect(result.output).toContain("No 8080 equivalent");
  });

  it("maps the other direction without trouble", () => {
    const result = convert({ source: "\tSTA 1234H\n", fromVariant: "i8080-intel", toVariant: "z80-zilog" });

    expect(result.errors).toEqual([]);
    expect(result.output.toUpperCase()).toContain("LD");
  });

  it("comes back as a comment on a Z80 → 8080 → Z80 round trip", () => {
    // The text survives, because the comment quotes the original - but it is
    // no longer an instruction, so the program that comes back does nothing
    // where the original stored a byte.
    const to8080 = convert({ source: "\tLD (1234H),A\n", fromVariant: "z80-zilog", toVariant: "i8080-intel" });
    const back = convert({ source: to8080.output, fromVariant: "i8080-intel", toVariant: "z80-zilog" });

    expect(back.output).toContain(";");
    expect(back.output).toContain("No 8080 equivalent");
    expect(back.nodeCount).toBe(1);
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
