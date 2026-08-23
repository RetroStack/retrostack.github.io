/**
 * parseNum is the one number parser for machine configs and assembler literals. It used
 * to hand malformed input to parseInt, which reads the longest valid prefix — so "1F"
 * was 1, and `LD A,1F` assembled as `LD A,1`.
 */
import { parseNum, parseNumOrNull } from "@/tools/ide/lib/parse-num";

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
