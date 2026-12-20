/**
 * BASIC detokenizers for the tape converter: BBC BASIC II and MSX-BASIC.
 *
 * Neither table has an in-repo oracle (the TRS-80 one is ROM-derived), so the byte vectors
 * here are hand-built from the published references and the tokens the review measured.
 */
import {
  BBC_TOKENS,
  MSX_EXTENDED_TOKENS,
  MSX_TOKENS,
  decodeBbcBasic,
  decodeMsBasic,
  detectAndDetokenize,
} from "@/tools/ide/lib/tape-converter/basic-detokenizers";

const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));

// A BBC BASIC line: CR, line number (big-endian), total length including this header, body.
function bbcLine(num: number, body: number[]): number[] {
  return [0x0d, num >> 8, num & 0xff, body.length + 4, ...body];
}
const bbcProgram = (lines: number[][], trailer: number[] = []) =>
  new Uint8Array([...lines.flat(), 0x0d, 0xff, ...trailer]);

describe("BBC BASIC detokenizer", () => {
  const program = bbcProgram([
    bbcLine(10, [0xf1, ...ascii(' "HI"')]),                 // PRINT "HI"
    bbcLine(20, [0xdb]),                                     // CLS
    bbcLine(30, [...ascii("A="), 0xa7, ...ascii('"AB","B")')]), // A=INSTR("AB","B")
    bbcLine(40, [...ascii("X="), 0x9b, ...ascii("(1)")]),    // X=COS(1)
    bbcLine(50, [0xe5, 0x20, 0x8d, 0x54, 0x4a, 0x40]),       // GOTO 10 (encoded line number)
    bbcLine(60, [0xf2, ...ascii("foo")]),                    // PROCfoo
    bbcLine(70, [0xf4, ...ascii(" a remark")]),              // REM a remark
    bbcLine(255, [0xe0]),                                    // END — line 255 is not a terminator
    bbcLine(300, [0xe4, 0x20, 0x8d, 0x54, 0x6c, 0x41]),      // GOSUB 300
  ]);

  it("lists statements, functions, encoded line numbers and PROC names", () => {
    const result = detectAndDetokenize(program, "bbc-micro");
    expect(result?.name).toBe("BBC BASIC");
    expect(result?.listing.split("\n")).toEqual([
      '10 PRINT "HI"',
      "20 CLS",
      '30 A=INSTR("AB","B")',
      "40 X=COS(1)",
      "50 GOTO 10",
      "60 PROCfoo",
      "70 REM a remark",
      "255 END",
      "300 GOSUB 300",
    ]);
  });

  describe("a line whose length byte is shorter than its own header", () => {
    // The length counts the four header bytes, so the next line starts
    // `length` bytes on. A length of zero put the next line where this one
    // began: the same line was listed again and again until memory ran out,
    // on the page's own thread.
    it("ends the listing instead of being read for ever", () => {
      expect(decodeBbcBasic(new Uint8Array([0x0d, 0x00, 0x0a, 0x00]))).toBe("");
      expect(decodeBbcBasic(new Uint8Array([0x0d, 0x00, 0x0a, 0x02, 0xf1, 0x0d, 0xff]))).toBe("");
    });

    it("keeps the lines before it", () => {
      const data = new Uint8Array([...bbcLine(10, [0xf1, ...ascii(' "HI"')]), 0x0d, 0x00, 0x14, 0x03, 0xe0, 0x0d, 0xff]);

      expect(decodeBbcBasic(data).split("\n")).toEqual(['10 PRINT "HI"']);
    });

    it("still lists a line of nothing but its header, and a last line the file cuts short", () => {
      expect(decodeBbcBasic(new Uint8Array([...bbcLine(10, []), ...bbcLine(20, [0xe0]), 0x0d, 0xff])).split("\n")).toEqual(["10 ", "20 END"]);
      // Says it is 20 bytes long; the file ends after the first of its body.
      expect(decodeBbcBasic(new Uint8Array([0x0d, 0x00, 0x1e, 0x14, 0xe0]))).toBe("30 END");
    });
  });

  it("stops at the 0D FF terminator, not at line number 255", () => {
    const withJunk = bbcProgram([bbcLine(255, [0xe0])], [...bbcLine(9, [0xf1])]);
    const result = detectAndDetokenize(withJunk, "bbc-micro");
    expect(result?.listing.split("\n")).toEqual(["255 END"]);
  });
});

// An MSX-BASIC line: next-line pointer (any non-zero), line number, body, 0x00.
// Digits 0–9 are the single bytes 0x11–0x1A (0x12 = 1).
function msxLine(num: number, body: number[]): number[] {
  return [0x10, 0x80, num & 0xff, num >> 8, ...body, 0x00];
}
const msxProgram = (lines: number[][]) => new Uint8Array([0xd3, ...lines.flat(), 0x00, 0x00]);

describe("MSX-BASIC detokenizer", () => {
  const program = msxProgram([
    msxLine(10, [0x82, 0x20, 0x49, 0xef, 0x12, 0x20, 0xd9, 0x20, 0x0f, 0x0a]), // FOR I=1 TO 10
    msxLine(20, [0x91, 0x20, 0x22, 0x41, 0x22]),                               // PRINT "A"
    msxLine(30, [0x41, 0xef, 0xff, 0x81, 0x28, 0x22, 0x41, 0x42, 0x22, 0x2c, 0x12, 0x29]), // A=LEFT$("AB",1)
    msxLine(40, [0x58, 0xef, 0x0c, 0x1f, 0x00]),                               // X=&H1F
    msxLine(50, [0x59, 0xef, 0x1c, 0xe8, 0x03]),                               // Y=1000
    msxLine(60, [0x5a, 0xef, 0x1d, 0x41, 0x15, 0x00, 0x00]),                   // Z=1.5 (single)
    msxLine(70, [0x3a, 0x8f, 0xe6, 0x68, 0x69]),                               // 'hi
    msxLine(80, [0x51, 0xef, 0xf2, 0x16]),                                     // Q=-5
    msxLine(90, [0xd8, 0x20, 0x12, 0x2c, 0x13, 0x3a, 0xc5, 0x20, 0x13]),        // LOCATE 1,2:SCREEN 2
    msxLine(100, [0x44, 0xef, 0x1f, 0x41, 0x31, 0x41, 0x59, 0x26, 0x53, 0x58, 0x98]), // D=3.14159265358980 (double)
    msxLine(110, [0x4f, 0xef, 0x0b, 0x0f, 0x00, 0x3a, 0x4e, 0xef, 0x1c, 0x10, 0x27]),  // O=&O17:N=10000
  ]);

  it("uses the MSX token table, the 0xFF-prefixed functions and the embedded numerics", () => {
    const result = detectAndDetokenize(program, "msx-1200");
    expect(result?.name).toBe("MSX BASIC");
    expect(result?.listing.split("\n")).toEqual([
      "10 FOR I=1 TO 10",
      '20 PRINT "A"',
      '30 A=LEFT$("AB",1)',
      "40 X=&H1F",
      "50 Y=1000",
      "60 Z=1.5",
      "70 'hi",
      "80 Q=-5",
      "90 LOCATE 1,2:SCREEN 2",
      "100 D=3.1415926535898",
      "110 O=&O17:N=10000",
    ]);
  });
});

describe("token tables (spot checks against the published references)", () => {
  it("BBC BASIC II", () => {
    const expected: Record<number, string> = {
      0x80: "AND", 0x8a: "TAB(", 0x8f: "PTR", 0x9b: "COS", 0xa7: "INSTR(", 0xbd: "CHR$",
      0xc0: "LEFT$(", 0xcd: "SAVE", 0xcf: "PTR", 0xda: "CLG", 0xdb: "CLS", 0xe3: "FOR",
      0xe5: "GOTO", 0xf1: "PRINT", 0xf2: "PROC", 0xf4: "REM", 0xff: "OSCLI",
    };
    for (const [token, keyword] of Object.entries(expected)) {
      expect(BBC_TOKENS[Number(token)]).toBe(keyword); // `0x${Number(token).toString(16)}`
    }
    expect(BBC_TOKENS[0x8d]).toBeUndefined(); // encoded line number, not a keyword
    expect(Object.keys(BBC_TOKENS)).toHaveLength(127);
  });

  it("MSX-BASIC", () => {
    const expected: Record<number, string> = {
      0x81: "END", 0x82: "FOR", 0x83: "NEXT", 0x8f: "REM", 0x91: "PRINT", 0x9f: "CLS",
      0xa1: "ELSE", 0xc1: "PLAY", 0xc5: "SCREEN", 0xd8: "LOCATE", 0xd9: "TO", 0xda: "THEN",
      0xe4: "USING", 0xec: "INKEY$", 0xef: "=", 0xf6: "AND", 0xfb: "MOD", 0xfc: "\\",
    };
    for (const [token, keyword] of Object.entries(expected)) {
      expect(MSX_TOKENS[Number(token)]).toBe(keyword); // `0x${Number(token).toString(16)}`
    }
    expect(MSX_TOKENS[0x80]).toBeUndefined();
    expect(Object.keys(MSX_TOKENS)).toHaveLength(124);
    const functions: Record<number, string> = {
      0x81: "LEFT$", 0x83: "MID$", 0x85: "INT", 0x88: "RND", 0x92: "LEN", 0x96: "CHR$",
      0x97: "PEEK", 0x9b: "HEX$", 0xab: "EOF", 0xb0: "MKD$",
    };
    for (const [token, keyword] of Object.entries(functions)) {
      expect(MSX_EXTENDED_TOKENS[Number(token)]).toBe(keyword); // `0xff 0x${Number(token).toString(16)}`
    }
    expect(Object.keys(MSX_EXTENDED_TOKENS)).toHaveLength(48);
  });

  it("decodes MSX reals with exponents below, inside and beyond the mantissa", () => {
    const real = (bytes: number[]) =>
      decodeMsBasic(new Uint8Array([0x10, 0x80, 0x01, 0x00, 0x1d, ...bytes, 0x00, 0x00, 0x00]), MSX_TOKENS, 0, true, { numericLiterals: true });
    expect(real([0x41, 0x15, 0x00, 0x00])).toBe("1 1.5");
    expect(real([0x3f, 0x25, 0x00, 0x00])).toBe("1 0.025");
    expect(real([0x48, 0x12, 0x34, 0x56])).toBe("1 12345600");
    expect(real([0xc1, 0x15, 0x00, 0x00])).toBe("1 -1.5");
    expect(real([0x00, 0x00, 0x00, 0x00])).toBe("1 0");
  });
});
