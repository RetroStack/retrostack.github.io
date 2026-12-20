/**
 * Where a build loads. The field beside Assemble said "(hex)" and was read as
 * decimal unless it began 0x; `$C000` and `C000h`, which the assembler takes,
 * were not numbers to it, and what was not a number was dropped without a
 * word: the program went in at its origin instead.
 */
import { LOAD_ADDRESS_LABEL, loadedElsewhere, notALoadAddress, resolveLoadAddress } from "@/tools/ide/lib/load-address";

describe("resolveLoadAddress", () => {
  it.each([
    ["0x4000", 0x4000],
    ["0X4000", 0x4000],
    ["$C000", 0xc000],
    ["4000h", 0x4000],
    ["C000H", 0xc000],
    [" 0x0200 ", 0x0200],
  ])("reads %j as hex", (text, expected) => {
    expect(resolveLoadAddress(text, 0x1234)).toBe(expected);
  });

  it("reads bare digits as decimal, as the agent's tool says they are", () => {
    expect(resolveLoadAddress("8000", 0x1234)).toBe(8000);
    expect(resolveLoadAddress("16384", 0x1234)).toBe(0x4000);
  });

  it("is the program's own origin when nothing is typed", () => {
    expect(resolveLoadAddress("", 0x1234)).toBe(0x1234);
    expect(resolveLoadAddress("   ", 0x1234)).toBe(0x1234);
  });

  it.each(["C000", "1F00", "12abc", "0x", "$", "40 00", "4000h extra"])("has no address for %j", (text) => {
    // "12abc" loaded at 12; "C000" loaded at the origin. Neither said so.
    expect(resolveLoadAddress(text, 0x1234)).toBeNull();
  });

  it("stays within the 64K the machines address", () => {
    expect(resolveLoadAddress("0x14000", 0)).toBe(0x4000);
    expect(resolveLoadAddress("65536", 0)).toBe(0);
  });
});

describe("what the build says about a load address", () => {
  it("names what was typed and the forms that are read", () => {
    expect(notALoadAddress(" C000 ")).toBe('Load address "C000" is not a number. Write 0xC000, $C000, C000h or 49152.');
  });

  it("names both addresses when a program is loaded somewhere it was not assembled for", () => {
    expect(loadedElsewhere(0x0400, 0x0200)).toBe(
      "Assembled for 0x0400 but loaded at 0x0200, the load address: its jumps and data addresses still point at 0x0400. Use {$ORG} as the origin, or set the load address to 0x0400.",
    );
  });

  it("labels the field with the forms it takes", () => {
    expect(LOAD_ADDRESS_LABEL).toBe("Load address (0x4000, $4000, 4000h or decimal)");
  });
});
