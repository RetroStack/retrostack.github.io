/**
 * The TRS-80 Level II token table, checked against the actual ROM.
 *
 * The tokenizer and the detokenizer used to carry independent tables that disagreed on
 * 122 of 124 entries — and the tokenizer's tests asserted the wrong values, so the suite
 * defended the bug. PRINT was emitted as 0xAD, which is SAVE on real hardware.
 *
 * These tests read the keyword list out of research/rom_a_L2_v13.bin so the table cannot
 * drift from the machine it targets.
 */
import { announceSkippedSuite } from "@/core/lib/testing/skippedSuite";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import {
  TRS80_LEVEL2_TOKENS,
  TRS80_LEVEL2_TOKEN_BY_KEYWORD,
  TRS80_LEVEL2_KEYWORD_BY_TOKEN,
  TRS80_EXPONENT_TOKEN,
} from "@/tools/ide/lib/core/basic/dialects/trs80-level2-tokens";
import { trs80Level2Dialect } from "@/tools/ide/lib/core/basic/dialects/trs80-level2";
import { tokenize } from "@/tools/ide/lib/core/basic/tokenizer";

const ROM_PATH = path.join(process.cwd(), "research/Z80/rom_a_L2_v13.bin");

/**
 * Extract the keyword list from the Level II ROM.
 *
 * The table lives at 0x1650 and stores each keyword in ASCII with bit 7 set on its FIRST
 * character, so a set high bit marks the start of a new word.
 */
function keywordsFromRom(): Record<number, string> {
  const data = readFileSync(ROM_PATH);
  let start = -1;
  for (let i = 0x1600; i < 0x1700; i++) {
    if (data[i] === (0x45 | 0x80) && data[i + 1] === 0x4e && data[i + 2] === 0x44) {
      start = i;
      break;
    }
  }
  if (start < 0) throw new Error("keyword table not found in ROM");

  const words: string[] = [];
  let cur = "";
  for (let j = start; j < data.length; j++) {
    const b = data[j];
    const c = b & 0x7f;
    if (c < 0x20 || c >= 0x7f) break;
    if (b & 0x80 && cur) {
      words.push(cur);
      cur = "";
    }
    cur += String.fromCharCode(c);
  }
  if (cur) words.push(cur);

  return Object.fromEntries(words.map((w, n) => [0x80 + n, w]));
}

const romAvailable = existsSync(ROM_PATH);
if (!romAvailable) {
  // research/ is gitignored, so a fresh clone and CI have no ROM dump: say so rather than
  // let a skipped suite look like a passing one.
  announceSkippedSuite("The Level II token-table suite", `${ROM_PATH} is absent`);
}

(!romAvailable ? describe.skip : describe)("token table matches the Level II ROM", () => {
  const rom = romAvailable ? keywordsFromRom() : {};

  it("extracts the expected number of keywords", () => {
    expect(Object.keys(rom)).toHaveLength(124);
  });

  it("agrees with the ROM on every token", () => {
    const mismatches: string[] = [];
    for (const [byte, keyword] of Object.entries(TRS80_LEVEL2_TOKENS)) {
      const romWord = rom[Number(byte)];
      if (romWord !== keyword) {
        mismatches.push(`0x${Number(byte).toString(16)}: ROM=${romWord} table=${keyword}`);
      }
    }
    expect(mismatches).toEqual([]);
  });

  it("pins the specific values that were wrong", () => {
    // Each of these shifted by five, because the five TRS-80-only keywords at 0x82-0x86
    // were missing from the old table.
    expect(rom[0x82]).toBe("RESET");
    expect(rom[0x83]).toBe("SET");
    expect(rom[0x84]).toBe("CLS");
    expect(rom[0x85]).toBe("CMD");
    expect(rom[0x86]).toBe("RANDOM");
    expect(rom[0xb2]).toBe("PRINT");
    // The value the old table used for PRINT. Emitting it meant every compiled program
    // told the ROM to SAVE.
    expect(rom[0xad]).toBe("SAVE");
  });
});

describe("tokenizer and detokenizer share one table", () => {
  it("round-trips every keyword", () => {
    for (const [keyword, byte] of TRS80_LEVEL2_TOKEN_BY_KEYWORD) {
      expect(TRS80_LEVEL2_KEYWORD_BY_TOKEN.get(byte)).toBe(keyword);
    }
  });

  it("renders the exponent operator as ^ rather than the ROM's up-arrow glyph", () => {
    // The ROM stores '[' in that slot: on the TRS-80 character set it is the up-arrow.
    expect(TRS80_LEVEL2_TOKENS[TRS80_EXPONENT_TOKEN]).toBe("[");
    expect(TRS80_LEVEL2_TOKEN_BY_KEYWORD.get("^")).toBe(TRS80_EXPONENT_TOKEN);
  });
});

describe("tokenizer emits ROM-correct bytes", () => {
  const body = (source: string) => {
    const r = tokenize(source, trs80Level2Dialect);
    expect(r.success).toBe(true);
    // Skip the 4-byte link/line-number header.
    return [...r.binary.slice(4)];
  };

  it("emits PRINT as 0xB2", () => {
    expect(body('10 PRINT "HI"')[0]).toBe(0xb2);
  });

  it("emits the TRS-80-only keywords the old table omitted", () => {
    expect(body("10 CLS")[0]).toBe(0x84);
    expect(body("10 RANDOM")[0]).toBe(0x86);
    expect(body("10 SET(1,1)")[0]).toBe(0x83);
    expect(body("10 RESET(1,1)")[0]).toBe(0x82);
  });
});
