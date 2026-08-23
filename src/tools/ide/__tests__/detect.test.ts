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
});
