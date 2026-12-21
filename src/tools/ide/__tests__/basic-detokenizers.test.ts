/**
 * BASIC detokenizers for the tape converter: BBC BASIC II and MSX-BASIC.
 *
 * Neither table has an in-repo oracle (the TRS-80 one is ROM-derived), so the byte vectors
 * here are hand-built from the published references and the tokens the review measured.
 */
import { tokenize } from "@/tools/ide/lib/core/basic/tokenizer";
import { trs80Level2Dialect } from "@/tools/ide/lib/core/basic/dialects/trs80-level2";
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

/**
 * A Microsoft BASIC program as the 8080, Z80 and 6502 machines hold it: for
 * each line the address of the next and its number, low byte first, then the
 * line and a 00; two zeros end it. `base` is where the first line sits.
 */
function msProgram(lines: [num: number, body: number[]][], base: number): number[] {
  const out: number[] = [];
  for (const [num, body] of lines) {
    const next = base + out.length + 4 + body.length + 1;
    out.push(next & 0xff, next >> 8, num & 0xff, num >> 8, ...body, 0x00);
  }
  return [...out, 0x00, 0x00];
}

// An MSX-BASIC line: its number and body. Digits 0–9 are the single bytes 0x11–0x1A (0x12 = 1).
const msxLine = (num: number, body: number[]): [number, number[]] => [num, body];
const msxProgram = (lines: [number, number[]][]) => new Uint8Array([0xd3, ...msProgram(lines, 0x8001)]);

describe("MSX-BASIC's ELSE", () => {
  // "The "ELSE" token (A1H) is preceded by a statement separator (3AH)", and
  // on listing "the statement separator (3AH) preceding an "ELSE" token
  // (A1H) is scrubbed out" (The MSX Red Book, the tokenizer at 42B2H and the
  // detokenizer at 5284H). It was listed with the colon the machine hides.
  it("is listed without the colon stored before it", () => {
    // 10 IF A THEN 20 ELSE 30: IF, A, THEN, line 20, the hidden colon, ELSE, line 30.
    const program = msxProgram([msxLine(10, [0x8b, 0x20, 0x41, 0x20, 0xda, 0x20, 0x0e, 0x14, 0x00, 0x20, 0x3a, 0xa1, 0x20, 0x0e, 0x1e, 0x00])]);

    expect(detectAndDetokenize(program, "msx-1200")?.listing).toBe("10 IF A THEN 20 ELSE 30");
  });

  it("keeps a colon that separates two statements", () => {
    const program = msxProgram([msxLine(10, [0x91, 0x20, 0x12, 0x3a, 0x91, 0x20, 0x13])]);

    expect(detectAndDetokenize(program, "msx-1200")?.listing).toBe("10 PRINT 1:PRINT 2");
  });
});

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

describe("Color BASIC and Dragon BASIC detokenizers", () => {
  /**
   * A program as the 6809 machines hold it: for each line the address of the
   * next and its number, both high byte first, then the line and a 00; two
   * zeros end it. Tokens as MAME's imgtool lists them (filtbas.cpp).
   */
  function program(lines: [number, number[]][], base = 0x2601): Uint8Array {
    const out: number[] = [];
    for (const [num, body] of lines) {
      const next = base + out.length + 4 + body.length + 1;
      out.push(next >> 8, next & 0xff, num >> 8, num & 0xff, ...body, 0x00);
    }
    return new Uint8Array([...out, 0x00, 0x00]);
  }
  const list = (data: Uint8Array) => detectAndDetokenize(data, "dragon-coco");

  describe("on a CoCo", () => {
    it("reads line numbers high byte first: 10 was listed as 2560", () => {
      // The flag that says which way round they are was read the same way for both its values, and passed wrongly.
      const listing = list(program([[10, [0x87]], [250, [0x87]], [1000, [0x87]], [63999, [0x8a]]]));

      expect(listing).toEqual({ name: "Color BASIC (CoCo)", listing: "10 PRINT\n250 PRINT\n1000 PRINT\n63999 END" });
    });

    it("names the functions, which are FF and a second byte", () => {
      // PRINT CHR$(65) was listed as PRINT {ff}NEXT(65): 8B on its own is NEXT.
      const listing = list(program([
        [10, [0x87, 0x20, 0xff, 0x8b, ...ascii("(65)")]],
        [20, [...ascii("A"), 0xb3, 0xff, 0x84, ...ascii("(10)"), 0xab, 0xff, 0x87, ...ascii("(A$)")]],
        [30, [...ascii("B$"), 0xb3, 0xff, 0x92, 0xab, 0xff, 0x90, ...ascii('(A$,2,1)')]],
      ]));

      expect(listing?.listing).toBe('10 PRINT CHR$(65)\n20 A=RND(10)+LEN(A$)\n30 B$=INKEY$+MID$(A$,2,1)');
    });

    it("names the Extended, Disk and CoCo 3 statements, which the table stopped short of", () => {
      const listing = list(program([
        [10, [0xc8, ...ascii("4,1:"), 0xbf, ...ascii("1,1:"), 0xbc]],
        [20, [0xbb, ...ascii("(0,0)-(255,191),"), 0xbd]],
        [30, [0xb9, 0xcc, ...ascii("A(X)"), 0xb3, ...ascii("X"), 0xad, ...ascii("2")]],
        [40, [0xd3, ...ascii('"GAME"'), 0x3a, 0xce]],
        [50, [0xe4, ...ascii("2:"), 0xe3, ...ascii("0,63:"), 0xf8, ...ascii("1,2")]],
      ]));

      expect(listing?.listing).toBe(
        ['10 PMODE4,1:SCREEN1,1:PCLS', "20 LINE(0,0)-(255,191),PSET", "30 DEFFNA(X)=X*2", '40 LOAD"GAME":DIR', "50 HSCREEN2:PALETTE0,63:ATTR1,2"].join("\n"),
      );
    });

    it("leaves what is in quotes and after REM as it is", () => {
      const listing = list(program([[10, [0x87, ...ascii('"A=B"')]], [20, [0x82, ...ascii(" A=B")]], [30, [...ascii("A"), 0xb3, ...ascii("1")]]]));

      expect(listing?.listing).toBe('10 PRINT"A=B"\n20 REM A=B\n30 A=1');
    });

    it("is recognised wherever in memory its lines sit", () => {
      // The next line's address was read low byte first too: one ending in 80 or more was no program at all.
      const data = program([[10, [...ascii("A"), 0xb3, ...ascii("1")]]], 0x267c);
      expect([data[0], data[1]]).toEqual([0x26, 0x84]);

      expect(list(data)?.listing).toBe("10 A=1");
    });
  });

  describe("on a Dragon, whose tokens are in another order", () => {
    // LET at 8E moves everything after it, DEF at 98 again, and the operators sit after the graphics statements.
    const DRAGON = program([
      [10, [0xb7, ...ascii("4,1:"), 0xae, ...ascii("1,1")]],
      [20, [0x80, ...ascii("I"), 0xcb, ...ascii("1"), 0xbc, ...ascii("10")]],
      [30, [0x87, 0x20, 0xff, 0x91, ...ascii("(65)"), 0xc3, 0xff, 0x96, ...ascii('(A$,1)')]],
      [40, [0x85, ...ascii("I"), 0xcb, ...ascii("5"), 0xbf, 0x8f]],
      [50, [0x8b]],
    ], 0x1e01);

    it("is told from a CoCo program by which token is its equals sign, and listed with its own table", () => {
      expect(list(DRAGON)).toEqual({
        name: "Dragon BASIC",
        listing: ["10 PMODE4,1:SCREEN1,1", "20 FORI=1TO10", "30 PRINT CHR$(65)+LEFT$(A$,1)", "40 IFI=5THENRUN", "50 NEXT"].join("\n"),
      });
    });

    it("leaves a CoCo program a CoCo program, with the same statements in it", () => {
      const coco = program([
        [10, [0xc8, ...ascii("4,1:"), 0xbf, ...ascii("1,1")]],
        [20, [0x80, ...ascii("I"), 0xb3, ...ascii("1"), 0xa5, ...ascii("10")]],
        [30, [0x8b]],
      ]);

      expect(list(coco)).toEqual({ name: "Color BASIC (CoCo)", listing: "10 PMODE4,1:SCREEN1,1\n20 FORI=1TO10\n30 NEXT" });
    });

    it("takes a program with no equals sign in it for a CoCo one", () => {
      expect(list(program([[10, [0x87, ...ascii('"HI"')]]]))?.name).toBe("Color BASIC (CoCo)");
    });

    it("does not count an equals sign's byte inside quotes, after REM or as a function's second byte", () => {
      // CB in a string, CB in a remark, and FF CB: none of them is Dragon's "=". The one B3 is the CoCo's.
      const coco = program([[10, [0x87, 0x22, 0xcb, 0xcb, 0x22]], [20, [0x82, 0xcb, 0xcb]], [30, [...ascii("A"), 0xb3, 0xff, 0x84, ...ascii("(1)")]]]);

      expect(list(coco)?.name).toBe("Color BASIC (CoCo)");
    });
  });
});

describe("what is taken for a BASIC program", () => {
  // When the tape's own lister declined, every other one was tried, and three
  // of them took almost any four bytes for the head of a program: HELLO was
  // "Detected: Commodore BASIC 2.0", listed as "19532 O{0a}".
  const SOURCES = ["kcs", "c64", "apple2", "trs80-cas", "msx-1200", "dragon-coco", "zx-spectrum", "bbc-micro", "basicode", null];

  it.each([
    ["a word", ascii("HELLO\n")],
    ["a sentence", ascii("The quick brown fox jumps over the lazy dog.\r\n")],
    ["bytes counting down", Array.from({ length: 16 }, (_, index) => 0xff - index)],
    ["machine code", [0x21, 0x00, 0x40, 0x3e, 0x41, 0x77, 0x23, 0x10, 0xfc, 0xc9, 0x00, 0x00, 0x00, 0x00]],
    ["a run of zeros", new Array<number>(64).fill(0)],
  ])("is not %s, whatever the tape was", (_what, bytes) => {
    for (const source of SOURCES) expect([source, detectAndDetokenize(new Uint8Array(bytes), source)]).toEqual([source, null]);
  });

  // 10 PRINT "HI" and 20 GOTO 10, in Commodore's tokens.
  const C64_LINES: [number, number[]][] = [
    [10, [0x99, 0x20, ...ascii('"HI"')]],
    [20, [0x89, 0x20, ...ascii("10")]],
    [30, [0x80]],
  ];
  const c64 = (lines = C64_LINES) => new Uint8Array([0x01, 0x08, ...msProgram(lines, 0x0801)]);
  const LISTING = '10 PRINT "HI"\n20 GOTO 10\n30 END';

  it("is a program whose lines follow one another: each address the last one's and the line's length on", () => {
    expect(detectAndDetokenize(c64(), "c64")).toEqual({ name: "Commodore BASIC 2.0", listing: LISTING });
    // And is known for what it is when the tape was decoded as something else.
    expect(detectAndDetokenize(c64(), "kcs")).toEqual({ name: "Commodore BASIC 2.0", listing: LISTING });
  });

  it("is listed as far as its lines hold, and no further", () => {
    // Three lines, then bytes that are no line: an address that goes backwards.
    const program = [...c64().slice(0, -2), 0x05, 0x08, 0x28, 0x00, 0x99, 0x00, 0x00, 0x00];

    expect(detectAndDetokenize(new Uint8Array(program), "c64")?.listing).toBe(LISTING);
  });

  it("stops at a line number that does not go up", () => {
    const program = c64([...C64_LINES, [25, [0x80]], [40, [0x80]]]);

    expect(detectAndDetokenize(program, "c64")?.listing).toBe(LISTING);
  });

  it("stops at a line the file cuts short", () => {
    const whole = c64();
    // Cut inside line 30: its 00 and the program's end are gone.
    const cut = whole.slice(0, whole.length - 4);

    expect(detectAndDetokenize(cut, "c64")?.listing).toBe('10 PRINT "HI"\n20 GOTO 10');
  });

  it("stops where the addresses stop adding up", () => {
    const program = c64();
    // Line 20's address of the next line, moved on by one.
    const second = 2 + 4 + C64_LINES[0]![1].length + 1;
    program[second]! += 1;

    expect(detectAndDetokenize(program, "c64")?.listing).toBe('10 PRINT "HI"');
  });

  it("is a TRS-80 program after its D3, an Applesoft one from its first line", () => {
    const trs80 = new Uint8Array([0xd3, ...msProgram([[10, [0xb2, 0x20, ...ascii('"HI"')]]], 0x42e9)]);
    const apple = new Uint8Array(msProgram([[10, [0xba, ...ascii('"HI"')]], [20, [0x80]]], 0x0801));

    expect(detectAndDetokenize(trs80, "trs80-cas")).toEqual({ name: "TRS-80 Level II BASIC", listing: '10 PRINT "HI"' });
    expect(detectAndDetokenize(apple, "apple2")).toEqual({ name: "Applesoft BASIC", listing: '10 PRINT"HI"\n20 END' });
  });

  it("is BASICODE when it is text in numbered lines, and not text of any other kind", () => {
    const basicode = ascii('1000 A=5:GOTO 20:REM BASICODE\r1010 PRINT "HI"\r');

    expect(detectAndDetokenize(new Uint8Array(basicode), "basicode")).toEqual({ name: "BASICODE", listing: '1000 A=5:GOTO 20:REM BASICODE\n1010 PRINT "HI"\n' });
    expect(detectAndDetokenize(new Uint8Array([0x02, ...basicode]), "kcs")?.name).toBe("BASICODE");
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

describe("a Level II program as the ROM stores it", () => {
  // The ROM stores an apostrophe as a colon, REM and a token of its own, and
  // puts a colon before ELSE; its LIST shows neither colon, nor the REM. The
  // listing here showed all three: `10 A=1 :REM'NOTE`.
  const SOURCE = ["10 A=1 'NOTE", '20 IF A=1 THEN PRINT "Y" ELSE PRINT "N"', "30 'TOP", "40 A=1:'X", "50 IF A THEN 60:ELSE 70", "60 REM X", "80 IF A THEN 90ELSE 60", "90 PRINT\"A'B\":'C"];

  it("is listed as the machine lists it", () => {
    // What the IDE's tokenizer stores is what the ROM stores: basic-tokenizer-level2-rom.test.ts.
    const tape = new Uint8Array([0xd3, ...tokenize(SOURCE.join("\n"), trs80Level2Dialect).binary]);

    expect(detectAndDetokenize(tape, "trs80-cas")).toEqual({ name: "TRS-80 Level II BASIC", listing: SOURCE.join("\n") });
  });

  it("keeps a colon before ELSE that the program has of its own, and one before a REM", () => {
    const line = (body: number[]) => new Uint8Array([0xd3, ...msProgram([[10, body]], 0x42e9)]);

    // 3A 3A 95: the program's colon, then the ROM's.
    expect(detectAndDetokenize(line([0x41, 0x3a, 0x3a, 0x95, 0x42]), "trs80-cas")?.listing).toBe("10 A:ELSEB");
    // 3A 93 with no FB after it is a colon and a REM.
    expect(detectAndDetokenize(line([0x41, 0x3a, 0x93, 0x20, 0x58]), "trs80-cas")?.listing).toBe("10 A:REM X");
  });
});
