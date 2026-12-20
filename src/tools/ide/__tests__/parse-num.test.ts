/**
 * parseNum is the one number parser for machine configs and assembler literals. It used
 * to hand malformed input to parseInt, which reads the longest valid prefix — so "1F"
 * was 1, and `LD A,1F` assembled as `LD A,1`.
 */
import { hexInputHint, parseHexInput, parseNum, parseNumOrNull } from "@/tools/ide/lib/parse-num";

describe("parseNum", () => {
  it.each([
    ["0x1F", 31],
    ["0X1f", 31],
    ["1Fh", 31],
    ["1fH", 31],
    ["$1F", 31],
    ["31", 31],
    [" 31 ", 31],
    ["-5", -5],
    [31, 31],
  ])("parses %j", (input, expected) => {
    expect(parseNum(input)).toBe(expected);
  });

  it.each(["1F", "0x", "0xZZ", "12abc", "", "$", "h", "3.5", "0x1F extra"])("rejects %j", (input) => {
    expect(parseNum(input)).toBeNaN();
  });

  it("parseNumOrNull maps the rejection to null", () => {
    expect(parseNumOrNull("1F")).toBeNull();
    expect(parseNumOrNull("0x1F")).toBe(31);
  });
});

describe("parseHexInput", () => {
  // The debugger's fields are hex, with or without the marks the assembler takes.
  it.each([
    ["4000", 0x4000],
    ["0x4000", 0x4000],
    ["0X4000", 0x4000],
    ["$4000", 0x4000],
    ["4000h", 0x4000],
    ["4000H", 0x4000],
    [" beef ", 0xbeef],
    ["0", 0],
    ["FFFF", 0xffff],
  ])("reads %j", (text, expected) => {
    expect(parseHexInput(text, 0xffff)).toBe(expected);
  });

  it.each(["12zz", "", "$", "0x", "h", "$4000h", "0x4000h", "40 00", "-1", "4000 extra"])("rejects %j, where parseInt read as far as it could", (text) => {
    // "12zz" was 12H: a breakpoint went in at an address nobody typed.
    expect(parseHexInput(text, 0xffff)).toBeNull();
  });

  it("rejects a value above what the field holds, where a byte was cut to its low eight bits", () => {
    expect(parseHexInput("1FF", 0xff)).toBeNull();
    expect(parseHexInput("FF", 0xff)).toBe(0xff);
    expect(parseHexInput("10000", 0xffff)).toBeNull();
  });

  it("says what a field takes, as wide as the field", () => {
    expect(hexInputHint(0xffff)).toBe("Enter a hex address 0000–FFFF");
    expect(hexInputHint(0xff)).toBe("Enter a hex address 00–FF");
  });
});
