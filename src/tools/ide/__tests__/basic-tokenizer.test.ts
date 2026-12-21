import { tokenize } from "@/tools/ide/lib/core/basic/tokenizer";
import { compileBasic } from "@/tools/ide/lib/core/basic/basic-compiler";
import { trs80Level2Dialect } from "@/tools/ide/lib/core/basic/dialects/trs80-level2";
import { trs80Level1Dialect } from "@/tools/ide/lib/core/basic/dialects/trs80-level1";
import { getDialect } from "@/tools/ide/lib/core/basic/dialects";

// Helper: extract just the body bytes from a tokenized line (skip header)
function getBodyBytes(binary: Uint8Array, lineIndex: number): number[] {
  // Walk the linked list to find the Nth line
  let offset = 0;
  for (let i = 0; i < lineIndex; i++) {
    const nextPtr = binary[offset] | (binary[offset + 1] << 8);
    if (nextPtr === 0) return [];
    offset = nextPtr - trs80Level2Dialect.programStartAddress;
  }
  // Skip next-ptr (2) + line-number (2) = 4 bytes header
  const bodyStart = offset + 4;
  const body: number[] = [];
  for (let j = bodyStart; binary[j] !== 0x00; j++) {
    body.push(binary[j]);
  }
  return body;
}

// ---------------------------------------------------------------------------
// Dialect registry
// ---------------------------------------------------------------------------

describe("Dialect registry", () => {
  it("has trs80-l2 registered", () => {
    expect(getDialect("trs80-l2")).toBeDefined();
    expect(getDialect("trs80-l2")!.name).toBe("TRS-80 Level II BASIC");
  });

  it("has trs80-l1 registered", () => {
    expect(getDialect("trs80-l1")).toBeDefined();
    expect(getDialect("trs80-l1")!.tokenize).toBe(false);
  });

  it("returns undefined for unknown dialect", () => {
    expect(getDialect("nonexistent")).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// Level II tokenization
// ---------------------------------------------------------------------------

describe("Level II BASIC tokenizer", () => {
  const dialect = trs80Level2Dialect;
  const BASE = dialect.programStartAddress;

  it("tokenizes a simple PRINT statement", () => {
    const result = tokenize('10 PRINT "HELLO"', dialect);
    expect(result.success).toBe(true);
    expect(result.errors).toHaveLength(0);

    const body = getBodyBytes(result.binary, 0);
    // PRINT = 0xB2 per the ROM keyword table, then space and "HELLO" as ASCII.
    expect(body[0]).toBe(0xb2); // PRINT token
    expect(body[1]).toBe(0x20); // space
    expect(body[2]).toBe(0x22); // opening quote
    expect(body[3]).toBe(0x48); // H
    expect(body[4]).toBe(0x45); // E
    expect(body[5]).toBe(0x4c); // L
    expect(body[6]).toBe(0x4c); // L
    expect(body[7]).toBe(0x4f); // O
    expect(body[8]).toBe(0x22); // closing quote
  });

  it("tokenizes multiple keywords on one line", () => {
    const result = tokenize("10 IF A=1 THEN GOTO 100", dialect);
    expect(result.success).toBe(true);

    const body = getBodyBytes(result.binary, 0);
    // ROM values: IF=0x8F, "="=0xD5, THEN=0xCA, GOTO=0x8D.
    expect(body[0]).toBe(0x8f); // IF
    // Space after IF
    expect(body[1]).toBe(0x20); // space
    expect(body[2]).toBe(0x41); // A
    expect(body[3]).toBe(0xd5); // = token
    expect(body[4]).toBe(0x31); // 1
    expect(body[5]).toBe(0x20); // space
    expect(body[6]).toBe(0xca); // THEN
    expect(body[7]).toBe(0x20); // space
    expect(body[8]).toBe(0x8d); // GOTO
  });

  it("does not tokenize keywords inside strings", () => {
    const result = tokenize('10 PRINT "PRINT GOTO"', dialect);
    expect(result.success).toBe(true);

    const body = getBodyBytes(result.binary, 0);
    expect(body[0]).toBe(0xb2); // PRINT token
    expect(body[1]).toBe(0x20); // space
    expect(body[2]).toBe(0x22); // opening quote
    // Inside string: PRINT as ASCII, not token
    expect(body[3]).toBe(0x50); // P (ASCII, not 0xB2)
    expect(body[4]).toBe(0x52); // R
  });

  it("REM causes rest of line to be literal ASCII", () => {
    const result = tokenize("10 REM THIS IS PRINT GOTO", dialect);
    expect(result.success).toBe(true);

    const body = getBodyBytes(result.binary, 0);
    expect(body[0]).toBe(0x93); // REM token
    // Rest is ASCII (no PRINT/GOTO tokens)
    expect(body[1]).toBe(0x20); // space
    expect(body[2]).toBe(0x54); // T
    expect(body[3]).toBe(0x48); // H
  });

  it("handles ? abbreviation for PRINT", () => {
    const result = tokenize('10 ?"HI"', dialect);
    expect(result.success).toBe(true);

    const body = getBodyBytes(result.binary, 0);
    expect(body[0]).toBe(0xb2); // PRINT token (expanded from ?)
  });

  it("handles case-insensitive keywords", () => {
    const result = tokenize("10 print x", dialect);
    expect(result.success).toBe(true);

    const body = getBodyBytes(result.binary, 0);
    expect(body[0]).toBe(0xb2); // PRINT token
  });

  it("does not match partial keywords (FOR in FOREST)", () => {
    const result = tokenize("10 A=FOREST", dialect);
    expect(result.success).toBe(true);

    const body = getBodyBytes(result.binary, 0);
    // Should be A, =, F, O, R, E, S, T (not FOR token + EST)
    expect(body[0]).toBe(0x41); // A
    expect(body[1]).toBe(0xd5); // = token
    expect(body[2]).toBe(0x46); // F (not FOR token 0x81)
  });

  describe("a keyword run up against a number", () => {
    // Listings were typed without spaces to save memory. The line number
    // after GOTO or THEN is not part of a name; the keyword is one all the same.
    const bodyOf = (line: string) => {
      const result = tokenize(line, dialect);
      expect(result.success).toBe(true);
      return [...getBodyBytes(result.binary, 0)];
    };
    const ascii = (text: string) => [...text].map((ch) => ch.charCodeAt(0));

    it("is crunched: GOTO100", () => {
      // It stayed the letters G, O, T, O, and the machine answered ?SN ERROR.
      expect(bodyOf("10 GOTO100")).toEqual([0x8d, ...ascii("100")]);
    });

    it("is crunched: THEN20, TO10 and STEP2", () => {
      expect(bodyOf("10 IF X=1THEN20")).toEqual([0x8f, ...ascii(" X"), 0xd5, ...ascii("1"), 0xca, ...ascii("20")]);
      expect(bodyOf("10 FOR I=1TO10STEP2")).toEqual([0x81, ...ascii(" I"), 0xd5, ...ascii("1"), 0xbd, ...ascii("10"), 0xcc, ...ascii("2")]);
    });

    it("is still left alone inside a name, where a letter follows it", () => {
      expect(bodyOf("10 A=FOREST")).toEqual([...ascii("A"), 0xd5, ...ascii("FOREST")]);
    });
  });

  describe("a DATA statement", () => {
    const bodyOf = (line: string) => [...getBodyBytes(tokenize(line, dialect).binary, 0)];
    const ascii = (text: string) => [...text].map((ch) => ch.charCodeAt(0));

    it("keeps its items as they were typed: ON and TO are words there", () => {
      // They were stored as the tokens of ON and TO, and READ handed the program one odd character for each.
      expect(bodyOf("10 DATA ON,TO,PRINT")).toEqual([0x88, ...ascii(" ON,TO,PRINT")]);
    });

    it("ends at a colon, and the statement after it is crunched again", () => {
      expect(bodyOf("10 DATA ON,1:PRINT A")).toEqual([0x88, ...ascii(" ON,1:"), 0xb2, ...ascii(" A")]);
    });

    it("does not end at a colon inside quotes", () => {
      expect(bodyOf('10 DATA "A:TO",ON:PRINT A')).toEqual([0x88, ...ascii(' "A:TO",ON:'), 0xb2, ...ascii(" A")]);
    });
  });

  it("multi-line program has correct next-line pointers", () => {
    const result = tokenize("10 A=1\n20 B=2\n30 C=3", dialect);
    expect(result.success).toBe(true);
    expect(result.sourceMap).toHaveLength(3);

    // First line's next-ptr should point to second line
    const nextPtr0 = result.binary[0] | (result.binary[1] << 8);
    expect(nextPtr0).toBe(result.sourceMap[1].memoryAddress);

    // Second line's next-ptr should point to third line
    const line1Start = result.sourceMap[1].memoryAddress - BASE;
    const nextPtr1 = result.binary[line1Start] | (result.binary[line1Start + 1] << 8);
    expect(nextPtr1).toBe(result.sourceMap[2].memoryAddress);
  });

  it("program ends with 0x00 0x00 marker", () => {
    const result = tokenize("10 END", dialect);
    expect(result.success).toBe(true);

    const len = result.binary.length;
    expect(result.binary[len - 2]).toBe(0x00);
    expect(result.binary[len - 1]).toBe(0x00);
  });

  it("line numbers are stored as 16-bit LE", () => {
    const result = tokenize("256 END", dialect);
    expect(result.success).toBe(true);

    // Skip next-ptr (2 bytes), then line number at offset 2-3
    expect(result.binary[2]).toBe(0x00); // 256 & 0xFF
    expect(result.binary[3]).toBe(0x01); // 256 >> 8
  });

  it("source map has correct editor line numbers", () => {
    const result = tokenize("\n10 A=1\n\n20 B=2\n", dialect);
    expect(result.success).toBe(true);
    expect(result.sourceMap).toHaveLength(2);
    expect(result.sourceMap[0].editorLine).toBe(2); // line "10 A=1" is on line 2
    expect(result.sourceMap[0].basicLineNumber).toBe(10);
    expect(result.sourceMap[1].editorLine).toBe(4); // line "20 B=2" is on line 4
  });

  it("generates system patches", () => {
    const result = tokenize("10 END", dialect);
    expect(result.success).toBe(true);
    expect(result.systemPatches.length).toBeGreaterThan(0);

    // Should have program-start patch
    const startPatch = result.systemPatches.find((p) => p.address === 0x40a4);
    expect(startPatch).toBeDefined();
    expect(startPatch!.value).toBe(BASE);
  });

  it("handles operators as tokens", () => {
    const result = tokenize("10 A=1+2*3", dialect);
    expect(result.success).toBe(true);

    const body = getBodyBytes(result.binary, 0);
    // A, =, 1, +, 2, *, 3
    expect(body[0]).toBe(0x41); // A
    expect(body[1]).toBe(0xd5); // = token
    expect(body[2]).toBe(0x31); // 1
    expect(body[3]).toBe(0xcd); // + token
    expect(body[4]).toBe(0x32); // 2
    expect(body[5]).toBe(0xcf); // * token
    expect(body[6]).toBe(0x33); // 3
  });
});

// ---------------------------------------------------------------------------
// Level II error handling
// ---------------------------------------------------------------------------

describe("Level II BASIC error handling", () => {
  const dialect = trs80Level2Dialect;

  it("rejects line without line number", () => {
    const result = tokenize("PRINT HELLO", dialect);
    expect(result.success).toBe(false);
    expect(result.errors[0].message).toContain("line number");
  });

  it("rejects non-ascending line numbers", () => {
    const result = tokenize("20 A=1\n10 B=2", dialect);
    expect(result.success).toBe(false);
    expect(result.errors[0].message).toContain("greater than");
  });

  it("rejects duplicate line numbers", () => {
    const result = tokenize("10 A=1\n10 B=2", dialect);
    expect(result.success).toBe(false);
  });

  it("rejects out-of-range line number", () => {
    const result = tokenize("99999 END", dialect);
    expect(result.success).toBe(false);
    expect(result.errors[0].message).toContain("out of range");
  });

  it("skips blank lines gracefully", () => {
    const result = tokenize("\n\n10 END\n\n", dialect);
    expect(result.success).toBe(true);
    expect(result.sourceMap).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
// Level I BASIC (ASCII mode)
// ---------------------------------------------------------------------------

describe("Level I BASIC tokenizer (ASCII mode)", () => {
  const dialect = trs80Level1Dialect;
  const BASE = dialect.programStartAddress;

  it("stores body as plain ASCII (no token bytes)", () => {
    const result = tokenize('10 PRINT "HELLO"', dialect);
    expect(result.success).toBe(true);

    // Skip next-ptr (2) + line-num (2) = 4 bytes header
    const bodyStart = 4;
    // Body should be the exact ASCII of 'PRINT "HELLO"'
    const bodyStr = 'PRINT "HELLO"';
    for (let i = 0; i < bodyStr.length; i++) {
      expect(result.binary[bodyStart + i]).toBe(bodyStr.charCodeAt(i));
    }
    // Followed by 0x00 terminator
    expect(result.binary[bodyStart + bodyStr.length]).toBe(0x00);
  });

  it("line number stored as 16-bit LE", () => {
    const result = tokenize("10 END", dialect);
    expect(result.success).toBe(true);
    // Offset 2-3: line number 10 = 0x0A, 0x00
    expect(result.binary[2]).toBe(0x0a);
    expect(result.binary[3]).toBe(0x00);
  });

  it("multi-line program has correct next-line pointers", () => {
    const result = tokenize("10 A=1\n20 B=2", dialect);
    expect(result.success).toBe(true);
    expect(result.sourceMap).toHaveLength(2);

    const nextPtr0 = result.binary[0] | (result.binary[1] << 8);
    expect(nextPtr0).toBe(result.sourceMap[1].memoryAddress);
  });

  it("ends with 0x00 0x00", () => {
    const result = tokenize("10 END", dialect);
    expect(result.success).toBe(true);
    const len = result.binary.length;
    expect(result.binary[len - 2]).toBe(0x00);
    expect(result.binary[len - 1]).toBe(0x00);
  });

  it("preserves exact case of source", () => {
    const result = tokenize("10 Print Hello", dialect);
    expect(result.success).toBe(true);
    const bodyStart = 4;
    expect(result.binary[bodyStart]).toBe(0x50); // P (uppercase)
    expect(result.binary[bodyStart + 6]).toBe(0x48); // H (uppercase)
  });

  it("generates source map", () => {
    const result = tokenize("10 A=1\n20 B=2\n30 C=3", dialect);
    expect(result.success).toBe(true);
    expect(result.sourceMap).toHaveLength(3);
    expect(result.sourceMap[0].basicLineNumber).toBe(10);
    expect(result.sourceMap[1].basicLineNumber).toBe(20);
    expect(result.sourceMap[2].basicLineNumber).toBe(30);
  });

  it("generates system patches", () => {
    const result = tokenize("10 END", dialect);
    expect(result.success).toBe(true);
    expect(result.systemPatches.length).toBeGreaterThan(0);
    const startPatch = result.systemPatches.find((p) => p.address === 0x40a4);
    expect(startPatch).toBeDefined();
    expect(startPatch!.value).toBe(BASE);
  });
});

// ---------------------------------------------------------------------------
// BASIC compiler service
// ---------------------------------------------------------------------------

describe("compileBasic service", () => {
  it("compiles Level II BASIC", () => {
    const result = compileBasic('10 PRINT "HI"', "trs80-l2");
    expect(result.success).toBe(true);
    expect(result.binary.length).toBeGreaterThan(0);
  });

  it("compiles Level I BASIC", () => {
    const result = compileBasic("10 PRINT A", "trs80-l1");
    expect(result.success).toBe(true);
    expect(result.binary.length).toBeGreaterThan(0);
  });

  it("returns error for unknown dialect", () => {
    const result = compileBasic("10 END", "nonexistent");
    expect(result.success).toBe(false);
    expect(result.errors[0].message).toContain("Unknown");
  });
});

describe("small letters in the source", () => {
  // A program typed in small letters was stored in them: `a=1` kept 61H for
  // its name. To the Level II ROM a name is in capitals, and it stores one so
  // however it is typed (basic-tokenizer-level2-rom.test.ts asks the ROM).
  // On the C64, 61H to 7AH are not letters at all but graphics, the same
  // characters as C1H to DAH.
  const bodyOf = (source: string, dialectId: string) => {
    const dialect = getDialect(dialectId)!;
    const { binary } = tokenize(source, dialect);
    return [...binary.slice(4, binary.indexOf(0x00, 4))].map((byte) => byte.toString(16).padStart(2, "0")).join(" ");
  };

  it("are capitals in a name, on both machines", () => {
    expect(bodyOf("10 a=1", "trs80-l2")).toBe("41 d5 31");
    expect(bodyOf("10 a=1", "c64-v2")).toBe("41 b2 31");
    expect(bodyOf("10 for i=1 to n:next i", "c64-v2")).toBe("81 20 49 b2 31 20 a4 20 4e 3a 82 20 49");
  });

  it("are capitals inside quotes and in DATA on the C64, which has no small letters to print", () => {
    expect(bodyOf('10 print "hi"', "c64-v2")).toBe("99 20 22 48 49 22");
    expect(bodyOf("10 data abc,Def", "c64-v2")).toBe("83 20 41 42 43 2c 44 45 46");
  });

  it("stay as written inside quotes and in DATA on the TRS-80, whose lower case kit shows them", () => {
    expect(bodyOf('10 print "hi"', "trs80-l2")).toBe("b2 20 22 68 69 22");
    expect(bodyOf("10 data abc,Def", "trs80-l2")).toBe("88 20 61 62 63 2c 44 65 66");
  });

  it("stay as written in a remark, on both", () => {
    expect(bodyOf("10 rem note", "trs80-l2")).toBe("93 20 6e 6f 74 65");
    expect(bodyOf("10 rem note", "c64-v2")).toBe("8f 20 6e 6f 74 65");
  });

  it("are left alone where the program is stored as text, on Level I", () => {
    expect(bodyOf("10 print a", "trs80-l1")).toBe([..."print a"].map((ch) => ch.charCodeAt(0).toString(16)).join(" "));
  });
});

describe("a character that is not ASCII", () => {
  // Each character went into the program as the low byte of its code,
  // whatever it was. An é is E9H, which is a token; an arrow → is 92H,
  // which is RETURN; a curly quote is 1CH, and opens no string. And the
  // keywords were looked for in a copy of the line in capitals, which is
  // longer than the line where a ß became SS: every keyword after one was
  // looked for a character out.
  const l2 = getDialect("trs80-l2")!;
  const c64 = getDialect("c64-v2")!;
  const bodyOf = (source: string, dialect = l2) => {
    const { binary } = tokenize(source, dialect);
    return [...binary.slice(4, binary.indexOf(0x00, 4))].map((byte) => byte.toString(16).padStart(2, "0")).join(" ");
  };

  it("is an error outside a string, which names it and its line", () => {
    const result = tokenize("10 PRINT 1\n20 PRINT é", l2);

    expect(result.success).toBe(false);
    expect(result.binary.length).toBe(0);
    expect(result.errors).toEqual([{ message: '"é" is not a character TRS-80 Level II BASIC has.', line: 2, basicLineNumber: 20, col: 10, severity: "error" }]);
  });

  it.each(["→", "≠", "×"])("is an error for %s too, where a statement was stored in its place", (character) => {
    expect(tokenize(`10 A=1${character}2`, l2)).toMatchObject({ success: false, errors: [{ message: `"${character}" is not a character TRS-80 Level II BASIC has.` }] });
  });

  it("says to use straight quotes for curly ones", () => {
    const result = tokenize("10 PRINT \u201cHI\u201d", l2);

    expect(result.success).toBe(false);
    expect(result.errors[0]).toMatchObject({ line: 1, severity: "error", message: '"\u201c" is not a character TRS-80 Level II BASIC has. A string is opened and closed with a straight quote (").' });
  });

  it("is a warning inside a string or a remark, and the program is still stored", () => {
    const result = tokenize('10 PRINT "caf\u00e9"\n20 REM na\u00efve\n30 \'d\u00e9j\u00e0 vu', l2);

    expect(result.success).toBe(true);
    expect(result.binary.length).toBeGreaterThan(0);
    expect(result.errors).toEqual([
      { message: '"é" is not a character TRS-80 Level II BASIC has. It is stored as E9H.', line: 1, basicLineNumber: 10, col: 14, severity: "warning" },
      { message: '"ï" is not a character TRS-80 Level II BASIC has. It is stored as EFH.', line: 2, basicLineNumber: 20, col: 10, severity: "warning" },
      { message: '"é" is not a character TRS-80 Level II BASIC has. It is stored as E9H.', line: 3, basicLineNumber: 30, col: 6, severity: "warning" },
      { message: '"à" is not a character TRS-80 Level II BASIC has. It is stored as E0H.', line: 3, basicLineNumber: 30, col: 8, severity: "warning" },
    ]);
  });

  it("does not put the keywords after a ß out of step", () => {
    // PRINT was looked for one character late: a P, the token, and the space after it gone.
    expect(bodyOf('10 A$="\u00df":PRINT A$')).toBe("41 24 d5 22 df 22 3a b2 20 41 24");
  });

  it("is the machine's own on a C64, where the keyboard has it: π, £, ↑ and ←", () => {
    // π is FFH, the pound is 5CH, and the arrows are 5EH and 5FH: the up one is the power operator, a token.
    expect(tokenize('10 PRINT π↑2:PRINT "£←"', c64)).toMatchObject({ success: true, errors: [] });
    expect(bodyOf('10 PRINT π↑2:PRINT "£←"', c64)).toBe("99 20 ff ae 32 3a 99 20 22 5c 5f 22");
  });

  it("is still an error on a C64 when it is not one of those", () => {
    expect(tokenize("10 PRINT é", c64)).toMatchObject({ success: false, errors: [{ message: '"é" is not a character Commodore 64 BASIC V2 has.' }] });
  });

  it("is told of in a Level I program, which is stored as text", () => {
    const l1 = getDialect("trs80-l1")!;

    expect(tokenize("10 P. é", l1)).toMatchObject({ success: false, errors: [{ severity: "error", line: 1 }] });
    expect(tokenize('10 P. "é"\n20 REM é', l1)).toMatchObject({ success: true, errors: [{ severity: "warning", line: 1 }, { severity: "warning", line: 2 }] });
  });
});
