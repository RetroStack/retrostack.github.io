import { detectSyntax } from "@/tools/ide/lib/core/assembler/syntax/detect";

describe("Syntax auto-detection", () => {
  it("detects Z80 code", () => {
    const result = detectSyntax("LD A,B\nDJNZ loop\nLDIR");
    expect(result.cpu).toBe("z80");
  });

  it("detects 8080 code (Intel mnemonics)", () => {
    const result = detectSyntax("MOV A,B\nMVI C,0FFH\nLDA 4000H\nDAD H");
    expect(result.cpu).toBe("i8080");
  });

  it("detects 6502 code", () => {
    const result = detectSyntax("LDA #$FF\nSTA $0300\nTAX\nBNE loop");
    expect(result.cpu).toBe("m6502");
  });

  it("detects 6800 code (dual accumulator mnemonics)", () => {
    const result = detectSyntax("LDAA #$FF\nSTAB $0100\nTAB\nPSHA");
    expect(result.cpu).toBe("m6800");
  });

  it("returns confidence > 0 for recognized code", () => {
    const result = detectSyntax("LDAA #$FF\nLDAB #$00");
    expect(result.confidence).toBeGreaterThan(0);
  });

  it("returns low confidence for ambiguous code", () => {
    const result = detectSyntax("NOP");
    expect(result.confidence).toBe(0);
  });

  describe("the Z80's second set of registers", () => {
    // The pattern ended in a word boundary after the apostrophe, which is
    // there only when a letter or a digit follows it. `EX AF,AF'` is followed
    // by the end of the line, a space or a comment, and never matched.
    it.each(["  EX AF,AF'", "  EX AF,AF' ; swap", "  EX AF,AF'\n  RET"])("is a sign of Z80 code, as %j has it", (source) => {
      expect(detectSyntax(source)).toMatchObject({ cpu: "z80", variant: "z80-zilog", confidence: 5 / 15 });
    });

    it("outweighs a mnemonic an 8080 shares with it", () => {
      // RLC is three points for the 8080. Without the five for AF', the 8080 won.
      expect(detectSyntax("  EX AF,AF'\n  RLC B\n").cpu).toBe("z80");
    });

    it("is not seen in a name that only ends the same way, or in two letters in quotes", () => {
      // CHAF is not AF, and 'HL' is text.
      expect(detectSyntax("  CALL CHAF'").confidence).toBe(0);
      expect(detectSyntax("  DB 'HL'").confidence).toBe(0);
    });
  });
});
