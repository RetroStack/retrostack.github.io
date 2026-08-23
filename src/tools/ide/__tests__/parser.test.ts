import { Lexer } from "@/tools/ide/lib/core/assembler/lexer";
import { Parser } from "@/tools/ide/lib/core/assembler/parser";
import { z80ZilogProfile } from "@/tools/ide/lib/cpu/z80/syntax";
import { m6502StandardProfile, m6502DasmProfile, m6502MerlinProfile } from "@/tools/ide/lib/cpu/m6502/syntax";

function parse(source: string, profile = z80ZilogProfile) {
  const lexer = new Lexer(source, profile);
  const tokens = lexer.tokenize();
  const parser = new Parser(tokens, profile);
  return parser.parse();
}

describe("Parser", () => {
  it("parses a simple instruction", () => {
    const nodes = parse("LD A,B");
    expect(nodes).toHaveLength(1);
    expect(nodes[0].type).toBe("instruction");
    expect(nodes[0].mnemonic).toBe("LD");
    expect(nodes[0].operands).toHaveLength(2);
  });

  it("parses a label on its own line", () => {
    const nodes = parse("loop:");
    expect(nodes).toHaveLength(1);
    expect(nodes[0].type).toBe("label");
    expect(nodes[0].label).toBe("loop");
  });

  it("parses a label with instruction on same line", () => {
    const nodes = parse("loop: LD A,B");
    expect(nodes).toHaveLength(1);
    expect(nodes[0].label).toBe("loop");
    expect(nodes[0].mnemonic).toBe("LD");
  });

  it("parses directives", () => {
    const nodes = parse(".ORG 0x4000");
    expect(nodes).toHaveLength(1);
    expect(nodes[0].type).toBe("directive");
    expect(nodes[0].directive).toBe("ORG");
  });

  it("parses DB with multiple values", () => {
    const nodes = parse('.DB 1,2,3,"Hello"');
    expect(nodes).toHaveLength(1);
    expect(nodes[0].directive).toBe("DB");
    expect(nodes[0].directiveArgs).toHaveLength(4);
  });

  it("parses comments", () => {
    const nodes = parse("; this is a comment");
    expect(nodes).toHaveLength(1);
    expect(nodes[0].type).toBe("comment");
  });

  it("parses inline comments", () => {
    const nodes = parse("NOP ; do nothing");
    expect(nodes).toHaveLength(1);
    expect(nodes[0].mnemonic).toBe("NOP");
    expect(nodes[0].comment).toBeDefined();
  });

  it("parses multiline programs", () => {
    const nodes = parse("loop:\n  LD A,0\n  DEC A\n  JR NZ,loop");
    expect(nodes.length).toBeGreaterThanOrEqual(3);
  });

  it("parses parenthesized operands", () => {
    const nodes = parse("LD A,(HL)");
    expect(nodes[0].operands![1].type).toBe("indirect");
  });

  it("parses numeric operands", () => {
    const nodes = parse("LD A,42");
    expect(nodes[0].operands![1].type).toBe("address");
    expect(nodes[0].operands![1].value).toBe(42);
  });

  it("parses hex operands", () => {
    const nodes = parse("LD A,0FFh");
    expect(nodes[0].operands![1].value).toBe(255);
  });

  describe("6502 syntax", () => {
    it("parses immediate with #", () => {
      const nodes = parse("LDA #$FF", m6502StandardProfile);
      expect(nodes[0].mnemonic).toBe("LDA");
      expect(nodes[0].operands![0].type).toBe("immediate");
      expect(nodes[0].operands![0].value).toBe(255);
    });

    it("parses zero page", () => {
      const nodes = parse("LDA $10", m6502StandardProfile);
      expect(nodes[0].operands![0].value).toBe(16);
    });

    it("parses indirect indexed", () => {
      const nodes = parse("LDA ($10),Y", m6502StandardProfile);
      expect(nodes[0].operands![0].type).toBe("indirect");
    });
  });
});

describe("symbolic operands are classified by role, not guessed", () => {
  // The regression this pins: parseOperand returned "expression" for BOTH `#SYM` (a
  // symbolic immediate) and a bare `SYM` (a symbolic address), leaving the 6502/6800
  // opcode tables no way to tell them apart. Both tables tested "expression" first and
  // mapped it to immediate.
  it("tags a bare symbol as an address expression", () => {
    const nodes = parse("  LDA MESSAGE,X", m6502StandardProfile);
    expect(nodes[0].operands![0]).toMatchObject({ type: "expression", value: "MESSAGE" });
    expect(nodes[0].operands![1]).toMatchObject({ type: "register", value: "X" });
  });

  it("tags #symbol as an immediate", () => {
    const nodes = parse("  LDA #MESSAGE", m6502StandardProfile);
    expect(nodes[0].operands![0]).toMatchObject({ type: "immediate", value: "MESSAGE" });
  });

  it("tags a branch target as an address expression", () => {
    const nodes = parse("  BEQ DONE", m6502StandardProfile);
    expect(nodes[0].operands![0].type).toBe("expression");
  });

  it("still tags real registers as registers", () => {
    const nodes = parse("  LDA #$10", m6502StandardProfile);
    expect(nodes[0].operands![0]).toMatchObject({ type: "immediate", value: 0x10 });
  });

  it("tags a Z80 label as an expression, not a register", () => {
    const nodes = parse("  LD A,LABEL", z80ZilogProfile);
    expect(nodes[0].operands![1].type).toBe("expression");
  });
});

describe("`* = expr` origin", () => {
  it("parses it as an ORG directive under DASM", () => {
    // The star used to be consumed and the rest of the line dropped without a word.
    const nodes = parse("* = $0300\n LDA #1", m6502DasmProfile);
    expect(nodes[0]).toMatchObject({ type: "directive", directive: "ORG", directiveArgs: [{ kind: "expr", value: 0x300 }] });
    expect(nodes[1]).toMatchObject({ type: "instruction", mnemonic: "LDA" });
  });

  it("stays a comment under Merlin, whose column-1 star is a comment marker", () => {
    // Merlin sets the origin with ORG; `*` in column 1 opens a comment line there.
    const nodes = parse("* = $0300\n LDA #1", m6502MerlinProfile);
    expect(nodes[0]).toMatchObject({ type: "comment" });
    expect(nodes[1]).toMatchObject({ type: "instruction", mnemonic: "LDA" });
  });
});
