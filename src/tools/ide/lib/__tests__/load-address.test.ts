/**
 * Where a build loads. The field beside Assemble said "(hex)" and was read as
 * decimal unless it began 0x; `$C000` and `C000h`, which the assembler takes,
 * were not numbers to it, and what was not a number was dropped without a
 * word: the program went in at its origin instead.
 */
import { LOAD_ADDRESS_LABEL, loadedElsewhere, notALoadAddress, pastProgramRoom, resolveLoadAddress } from "@/tools/ide/lib/load-address";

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

describe("pastProgramRoom", () => {
  // The Commodore 64's file: 4K for a program at C000H, below the chips at D000H.
  const c64 = { name: "Commodore 64", programLoad: { address: "0xC000", maxSize: "0x1000" } };
  const segment = (address: number, length: number) => ({ address, bytes: new Uint8Array(length) });

  it("has nothing to say of a program that ends on the room's last byte", () => {
    expect(pastProgramRoom([segment(0xc000, 0x1000)], c64)).toBeNull();
    expect(pastProgramRoom([segment(0xcfff, 1)], c64)).toBeNull();
  });

  it("says how far one runs that goes a byte beyond it, and how far the room goes", () => {
    expect(pastProgramRoom([segment(0xc000, 0x1001)], c64)).toBe(
      "The program runs to 0xD000, and the Commodore 64 has room for one from 0xC000 to 0xCFFF. Nothing was loaded.",
    );
  });

  it("finds the segment that does, among those that do not", () => {
    expect(pastProgramRoom([segment(0xc000, 4), segment(0xcff0, 0x20), segment(0x0801, 9)], c64)).toMatch(/^The program runs to 0xD00F,/);
  });

  it("says nothing of a segment that begins somewhere else, however long: a BASIC-area program is its author's", () => {
    expect(pastProgramRoom([segment(0x0801, 0x9000)], c64)).toBeNull();
    expect(pastProgramRoom([segment(0xd000, 0x10)], c64)).toBeNull();
    expect(pastProgramRoom([segment(0xbfff, 0x2000)], c64)).toBeNull();
  });

  it("says nothing where the machine names no room, or none it can read, or there is no machine", () => {
    expect(pastProgramRoom([segment(0xc000, 0x4000)], { name: "Probe", programLoad: { address: "0xC000" } })).toBeNull();
    expect(pastProgramRoom([segment(0xc000, 0x4000)], { name: "Probe", programLoad: { address: "0xC000", maxSize: "lots" } })).toBeNull();
    expect(pastProgramRoom([segment(0xc000, 0x4000)], null)).toBeNull();
  });
});
