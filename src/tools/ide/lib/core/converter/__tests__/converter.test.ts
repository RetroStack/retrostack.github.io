/**
 * Converter tests — verify assembly syntax conversion works correctly.
 */
import { convert, getAvailableVariants, isCrossCpuSupported } from "@/tools/ide/lib/core/converter/converter";
import { registerAllCpus } from "@/tools/ide/lib/cpu/register-all";

registerAllCpus();

// ---------------------------------------------------------------------------
// Utility: getAvailableVariants
// ---------------------------------------------------------------------------

describe("getAvailableVariants", () => {
  it("returns all CPU groups with variants", () => {
    const variants = getAvailableVariants();
    expect(variants.length).toBeGreaterThanOrEqual(4);

    const z80 = variants.find(v => v.cpu === "z80");
    expect(z80).toBeDefined();
    expect(z80!.variants.length).toBeGreaterThanOrEqual(6);

    const m6502 = variants.find(v => v.cpu === "m6502");
    expect(m6502).toBeDefined();
    expect(m6502!.variants.length).toBeGreaterThanOrEqual(4);
  });
});

describe("isCrossCpuSupported", () => {
  it("allows same-CPU conversions", () => {
    expect(isCrossCpuSupported("z80", "z80")).toBe(true);
    expect(isCrossCpuSupported("m6502", "m6502")).toBe(true);
  });

  it("allows 8080 <-> Z80", () => {
    expect(isCrossCpuSupported("i8080", "z80")).toBe(true);
    expect(isCrossCpuSupported("z80", "i8080")).toBe(true);
  });

  it("disallows incompatible CPUs", () => {
    expect(isCrossCpuSupported("m6502", "z80")).toBe(false);
    expect(isCrossCpuSupported("m6800", "m6502")).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Same-CPU syntax conversion: Z80 Zilog → EDTASM
// ---------------------------------------------------------------------------

describe("Z80 Zilog → EDTASM conversion", () => {
  it("converts hex format from 0x to H suffix", () => {
    const result = convert({
      source: "\tLD A,0xFF\n",
      fromVariant: "z80-zilog",
      toVariant: "z80-edtasm",
    });
    expect(result.errors).toHaveLength(0);
    expect(result.output).toContain("LD");
    expect(result.output).toContain("A");
    // Should use H-suffix hex
    expect(result.output).toMatch(/0FFH/i);
  });

  it("converts directive prefix from . to none", () => {
    const result = convert({
      source: "\t.ORG 0x4000\n",
      fromVariant: "z80-zilog",
      toVariant: "z80-edtasm",
    });
    expect(result.errors).toHaveLength(0);
    // EDTASM uses no directive prefix and DEFB/DEFW/DEFS names
    expect(result.output).toContain("ORG");
    // Should NOT have a dot prefix
    expect(result.output).not.toContain(".ORG");
  });

  it("converts label format from colon to no-colon", () => {
    const result = convert({
      source: "LOOP:\tLD A,B\n",
      fromVariant: "z80-zilog",
      toVariant: "z80-edtasm",
    });
    expect(result.errors).toHaveLength(0);
    expect(result.output).toContain("LOOP");
    expect(result.output).toContain("LD");
  });

  it("preserves comments", () => {
    const result = convert({
      source: "; This is a comment\n",
      fromVariant: "z80-zilog",
      toVariant: "z80-edtasm",
    });
    expect(result.errors).toHaveLength(0);
    expect(result.output).toContain("This is a comment");
  });
});

// ---------------------------------------------------------------------------
// Z80 Zilog → Modern (bracket syntax)
// ---------------------------------------------------------------------------

describe("Z80 Zilog → Modern conversion", () => {
  it("converts parens indirect to brackets", () => {
    const result = convert({
      source: "\tLD A,(HL)\n",
      fromVariant: "z80-zilog",
      toVariant: "z80-modern",
    });
    expect(result.errors).toHaveLength(0);
    // Modern Z80 uses [HL] not (HL)
    expect(result.output).toContain("[HL]");
  });
});

// ---------------------------------------------------------------------------
// Cross-CPU: 8080 Intel → Z80 Zilog
// ---------------------------------------------------------------------------

describe("8080 → Z80 conversion", () => {
  it("converts MOV to LD", () => {
    const result = convert({
      source: "\tMOV A,B\n",
      fromVariant: "i8080-intel",
      toVariant: "z80-zilog",
    });
    expect(result.errors).toHaveLength(0);
    expect(result.output).toContain("LD");
    expect(result.output).toContain("A");
    expect(result.output).toContain("B");
  });

  it("converts MVI to LD with immediate", () => {
    const result = convert({
      source: "\tMVI A,0FFH\n",
      fromVariant: "i8080-intel",
      toVariant: "z80-zilog",
    });
    expect(result.errors).toHaveLength(0);
    expect(result.output).toContain("LD");
    expect(result.output).toContain("A");
  });

  it("converts LDA to LD A,(addr)", () => {
    const result = convert({
      source: "\tLDA 4000H\n",
      fromVariant: "i8080-intel",
      toVariant: "z80-zilog",
    });
    expect(result.errors).toHaveLength(0);
    expect(result.output).toContain("LD");
    expect(result.output).toContain("A");
  });

  it("converts conditional jumps", () => {
    const result = convert({
      source: "\tJNZ 1234H\n",
      fromVariant: "i8080-intel",
      toVariant: "z80-zilog",
    });
    expect(result.errors).toHaveLength(0);
    expect(result.output).toContain("JP");
    expect(result.output).toContain("NZ");
  });

  it("converts HLT to HALT", () => {
    const result = convert({
      source: "\tHLT\n",
      fromVariant: "i8080-intel",
      toVariant: "z80-zilog",
    });
    expect(result.errors).toHaveLength(0);
    expect(result.output).toContain("HALT");
  });

  it("converts PUSH/POP PSW to PUSH/POP AF", () => {
    const result = convert({
      source: "\tPUSH PSW\n\tPOP PSW\n",
      fromVariant: "i8080-intel",
      toVariant: "z80-zilog",
    });
    expect(result.errors).toHaveLength(0);
    expect(result.output).toContain("PUSH");
    expect(result.output).toContain("AF");
    expect(result.output).toContain("POP");
  });

  it("converts register pair names", () => {
    const result = convert({
      source: "\tLXI B,1234H\n\tDAD H\n\tINX D\n",
      fromVariant: "i8080-intel",
      toVariant: "z80-zilog",
    });
    expect(result.errors).toHaveLength(0);
    expect(result.output).toContain("LD");
    expect(result.output).toContain("BC");
    expect(result.output).toContain("ADD");
    expect(result.output).toContain("HL");
    expect(result.output).toContain("INC");
    expect(result.output).toContain("DE");
  });

  it("converts ALU instructions", () => {
    const result = convert({
      source: "\tANA B\n\tORA C\n\tXRA D\n\tCMP E\n",
      fromVariant: "i8080-intel",
      toVariant: "z80-zilog",
    });
    expect(result.errors).toHaveLength(0);
    expect(result.output).toContain("AND");
    expect(result.output).toContain("OR");
    expect(result.output).toContain("XOR");
    expect(result.output).toContain("CP");
  });

  it("converts rotate instructions", () => {
    const result = convert({
      source: "\tRLC\n\tRRC\n\tRAL\n\tRAR\n",
      fromVariant: "i8080-intel",
      toVariant: "z80-zilog",
    });
    expect(result.errors).toHaveLength(0);
    expect(result.output).toContain("RLCA");
    expect(result.output).toContain("RRCA");
    expect(result.output).toContain("RLA");
    expect(result.output).toContain("RRA");
  });

  it("preserves labels and comments in cross-CPU conversion", () => {
    const result = convert({
      source: `; Test program
START:  MVI A,00H         ; Init
LOOP:   OUT 01H           ; Output
        INR A
        JNZ LOOP
        HLT
`,
      fromVariant: "i8080-intel",
      toVariant: "z80-zilog",
    });
    expect(result.errors).toHaveLength(0);
    expect(result.output).toContain("START");
    expect(result.output).toContain("LOOP");
    expect(result.output).toContain("Test program");
    expect(result.output).toContain("Init");
    expect(result.output).toContain("HALT");
  });
});

// ---------------------------------------------------------------------------
// Cross-CPU: Z80 → 8080 (with Z80-only instructions)
// ---------------------------------------------------------------------------

describe("Z80 → 8080 conversion", () => {
  it("converts LD to MOV", () => {
    const result = convert({
      source: "\tLD A,B\n",
      fromVariant: "z80-zilog",
      toVariant: "i8080-intel",
    });
    expect(result.output).toContain("MOV");
    expect(result.output).toContain("A");
    expect(result.output).toContain("B");
  });

  it("converts HALT back to HLT", () => {
    const result = convert({
      source: "\tHALT\n",
      fromVariant: "z80-zilog",
      toVariant: "i8080-intel",
    });
    expect(result.output).toContain("HLT");
  });

  it("flags Z80-only instructions as unconvertible", () => {
    const result = convert({
      source: "\tDJNZ LOOP\n",
      fromVariant: "z80-zilog",
      toVariant: "i8080-intel",
    });
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.output).toContain("No 8080 equivalent");
  });

  it("flags LDIR as unconvertible", () => {
    const result = convert({
      source: "\tLDIR\n",
      fromVariant: "z80-zilog",
      toVariant: "i8080-intel",
    });
    expect(result.errors.length).toBeGreaterThan(0);
  });

  /*
   * A relative jump was "No 8080 equivalent", with an error for each one. The
   * 8080 has no relative jump, and needs none for these: JMP and the four
   * conditional jumps JR's conditions have go to the same place.
   */
  describe("JR", () => {
    const to8080 = (source: string) => convert({ source, fromVariant: "z80-zilog", toVariant: "i8080-intel" });
    /** The converted lines that are instructions, without their indentation. */
    const code = (output: string) => output.split("\n").map((line) => line.trim()).filter((line) => line && !line.startsWith(";"));

    it("becomes JMP to the same label", () => {
      const result = to8080("\tJR LOOP\n");

      expect(result.errors).toEqual([]);
      expect(code(result.output)).toEqual(["JMP LOOP"]);
    });

    it.each([
      ["NZ", "JNZ"],
      ["Z", "JZ"],
      ["NC", "JNC"],
      ["C", "JC"],
    ])("with the condition %s becomes %s", (condition, jump) => {
      const result = to8080(`\tJR ${condition},LOOP\n`);

      expect(result.errors).toEqual([]);
      expect(code(result.output)).toEqual([`${jump} LOOP`]);
    });

    it("is left unconverted where its target is counted from the instruction, which is a byte longer as a JMP", () => {
      for (const source of ["\tJR $+3\n", "\tJR NZ,$-2\n"]) {
        const result = to8080(source);

        expect(result.errors.length).toBeGreaterThan(0);
        expect(result.output).toContain("No 8080 equivalent");
      }
    });

    it("leaves DJNZ, which counts as well as jumps, unconvertible", () => {
      expect(to8080("\tDJNZ LOOP\n").errors.length).toBeGreaterThan(0);
    });
  });
});

// ---------------------------------------------------------------------------
// 6502 same-CPU conversion
// ---------------------------------------------------------------------------

describe("6502 Standard → CA65 conversion", () => {
  it("converts label format from no-colon to colon", () => {
    const result = convert({
      source: "START\tLDA #$FF\n",
      fromVariant: "m6502-standard",
      toVariant: "m6502-ca65",
    });
    expect(result.errors).toHaveLength(0);
    expect(result.output).toContain("START:");
    expect(result.output).toContain("LDA");
  });
});

// ---------------------------------------------------------------------------
// 6800 same-CPU conversion
// ---------------------------------------------------------------------------

describe("6800 Motorola → AS conversion", () => {
  it("converts directives", () => {
    const result = convert({
      source: "\tORG $0200\n",
      fromVariant: "m6800-motorola",
      toVariant: "m6800-as",
    });
    expect(result.errors).toHaveLength(0);
    expect(result.output).toContain("ORG");
  });
});

// ---------------------------------------------------------------------------
// Empty and edge cases
// ---------------------------------------------------------------------------

describe("Edge cases", () => {
  it("handles empty input", () => {
    const result = convert({
      source: "",
      fromVariant: "z80-zilog",
      toVariant: "z80-modern",
    });
    expect(result.output).toBe("");
    expect(result.errors).toHaveLength(0);
  });

  it("handles whitespace-only input", () => {
    const result = convert({
      source: "   \n\n  \n",
      fromVariant: "z80-zilog",
      toVariant: "z80-modern",
    });
    expect(result.errors).toHaveLength(0);
  });

  it("rejects incompatible CPU pair", () => {
    const result = convert({
      source: "\tLDA #$FF\n",
      fromVariant: "m6502-standard",
      toVariant: "z80-zilog",
    });
    // Said as the reason nothing was converted, by the CPUs' names, and not as a warning.
    expect(result.error).toBe("MOS 6502 code cannot be converted to Zilog Z80: the two have incompatible instruction sets.");
    expect(result.errors).toEqual([]);
    expect(result.output).toBe("");
  });
});
