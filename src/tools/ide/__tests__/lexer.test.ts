import { Lexer } from "@/tools/ide/lib/core/assembler/lexer";
import { z80ZilogProfile } from "@/tools/ide/lib/cpu/z80/syntax";
import { m6502StandardProfile } from "@/tools/ide/lib/cpu/m6502/syntax";

describe("Lexer", () => {
  describe("Z80 Zilog syntax", () => {
    it("tokenizes a simple instruction", () => {
      const lexer = new Lexer("LD A,B", z80ZilogProfile);
      const tokens = lexer.tokenize();
      expect(tokens[0]).toMatchObject({ type: "identifier", value: "LD" });
      expect(tokens[1]).toMatchObject({ type: "identifier", value: "A" });
      expect(tokens[2]).toMatchObject({ type: "comma", value: "," });
      expect(tokens[3]).toMatchObject({ type: "identifier", value: "B" });
      expect(tokens[4]).toMatchObject({ type: "eof" });
    });

    it("tokenizes hex numbers with H suffix", () => {
      const lexer = new Lexer("LD A,0FFh", z80ZilogProfile);
      const tokens = lexer.tokenize();
      expect(tokens[3].type).toBe("number");
      expect(tokens[3].value).toBe("0FFh");
    });

    it("tokenizes hex numbers with 0x prefix", () => {
      const lexer = new Lexer("LD A,0xFF", z80ZilogProfile);
      const tokens = lexer.tokenize();
      expect(tokens[3].type).toBe("number");
      expect(tokens[3].value).toBe("0xFF");
    });

    it("tokenizes labels with colon", () => {
      const lexer = new Lexer("loop: LD A,0", z80ZilogProfile);
      const tokens = lexer.tokenize();
      expect(tokens[0]).toMatchObject({ type: "identifier", value: "loop" });
      expect(tokens[1]).toMatchObject({ type: "colon" });
      expect(tokens[2]).toMatchObject({ type: "identifier", value: "LD" });
    });

    it("tokenizes comments", () => {
      const lexer = new Lexer("NOP ; do nothing", z80ZilogProfile);
      const tokens = lexer.tokenize();
      expect(tokens[0]).toMatchObject({ type: "identifier", value: "NOP" });
      expect(tokens[1]).toMatchObject({ type: "comment" });
    });

    it("tokenizes parenthesized operands", () => {
      const lexer = new Lexer("LD A,(HL)", z80ZilogProfile);
      const tokens = lexer.tokenize();
      // LD(0) A(1) ,(2) ((3) HL(4) )(5)
      expect(tokens[3]).toMatchObject({ type: "lparen" });
      expect(tokens[4]).toMatchObject({ type: "identifier", value: "HL" });
      expect(tokens[5]).toMatchObject({ type: "rparen" });
    });

    it("tokenizes directives with . prefix", () => {
      const lexer = new Lexer(".ORG 0x4000", z80ZilogProfile);
      const tokens = lexer.tokenize();
      expect(tokens[0]).toMatchObject({ type: "directive", value: ".ORG" });
    });

    it("tokenizes strings", () => {
      const lexer = new Lexer('.DB "Hello"', z80ZilogProfile);
      const tokens = lexer.tokenize();
      expect(tokens[1]).toMatchObject({ type: "string", value: "Hello" });
    });

    it("tokenizes multiline source", () => {
      const lexer = new Lexer("NOP\nLD A,B\nHALT", z80ZilogProfile);
      const tokens = lexer.tokenize();
      const types = tokens.map((t) => t.type);
      expect(types).toContain("newline");
    });

    it("tokenizes binary numbers", () => {
      const lexer = new Lexer("LD A,10101010b", z80ZilogProfile);
      const tokens = lexer.tokenize();
      expect(tokens[3]).toMatchObject({ type: "number", value: "10101010b" });
    });

    it("tracks line numbers", () => {
      const lexer = new Lexer("NOP\nLD A,B\nHALT", z80ZilogProfile);
      const tokens = lexer.tokenize();
      const halt = tokens.find((t) => t.value === "HALT");
      expect(halt?.line).toBe(3);
    });
  });

  describe("6502 syntax", () => {
    it("tokenizes $ hex prefix", () => {
      const lexer = new Lexer("LDA #$FF", m6502StandardProfile);
      const tokens = lexer.tokenize();
      expect(tokens[1]).toMatchObject({ type: "hash" });
      expect(tokens[2]).toMatchObject({ type: "number", value: "$FF" });
    });

    it("tokenizes % binary prefix", () => {
      const lexer = new Lexer("LDA #%10101010", m6502StandardProfile);
      const tokens = lexer.tokenize();
      expect(tokens[2]).toMatchObject({ type: "number", value: "%10101010" });
    });

    it("tokenizes indirect addressing", () => {
      const lexer = new Lexer("JMP ($FFFC)", m6502StandardProfile);
      const tokens = lexer.tokenize();
      expect(tokens[1]).toMatchObject({ type: "lparen" });
      expect(tokens[2]).toMatchObject({ type: "number", value: "$FFFC" });
      expect(tokens[3]).toMatchObject({ type: "rparen" });
    });
  });
});
