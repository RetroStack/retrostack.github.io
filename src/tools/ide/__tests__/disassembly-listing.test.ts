import { registerAllCpus } from "@/tools/ide/lib/cpu/register-all";
import { getCpu } from "@/tools/ide/lib/cpu/registry";
import {
  asmFileName,
  disassembleBinary,
  exportAsm,
  formatForSyntax,
  formatHexValue,
  formatListing,
  MAX_INSTRUCTIONS,
  parseAddress,
} from "@/tools/ide/lib/disassembler/disassembly";
import type { SyntaxProfile } from "@/tools/ide/lib/types/assembler";
import type { CpuDefinition } from "@/tools/ide/lib/types/cpu-definition";

registerAllCpus();

const z80 = getCpu("z80");
const syntax = (cpu: CpuDefinition, variant: string): SyntaxProfile => cpu.syntaxProfiles.find((profile) => profile.variant === variant)!;
const ZILOG = syntax(z80, "z80-zilog");
const MODERN = syntax(z80, "z80-modern");
const TASM = syntax(z80, "z80-tasm");

/** LD A,1 · LD (4000h),A · LD A,(IX+5) · JP C000h, loaded at C000h. */
const PROGRAM = new Uint8Array([0x3e, 0x01, 0x32, 0x00, 0x40, 0xdd, 0x7e, 0x05, 0xc3, 0x00, 0xc0]);

describe("disassembling a binary", () => {
  it("lists each instruction at its address, and stops where the bytes end", () => {
    const listing = disassembleBinary(PROGRAM, z80, 0xc000);
    expect(listing.map((instr) => [instr.address, instr.mnemonic, instr.operands])).toEqual([
      [0xc000, "LD", "A,0x01"],
      [0xc002, "LD", "(0x4000),A"],
      [0xc005, "LD", "A,(IX+5)"],
      [0xc008, "JP", "0xC000"],
    ]);
  });

  it("follows the address space round from FFFF to 0000", () => {
    const listing = disassembleBinary(new Uint8Array(4), z80, 0xfffe);
    expect(listing.map((instr) => instr.address & 0xffff)).toEqual([0xfffe, 0xffff, 0x0000, 0x0001]);
  });

  it("reads the bytes that follow it round, where it read them as 00", () => {
    // LD HL,1234h begins at FFFE and ends at 0000; LD A,41h follows at 0001.
    // A byte below the load address was taken to be outside the file.
    const listing = disassembleBinary(new Uint8Array([0x21, 0x34, 0x12, 0x3e, 0x41]), z80, 0xfffe);

    expect(listing.map((instr) => [instr.address & 0xffff, instr.mnemonic, instr.operands])).toEqual([
      [0xfffe, "LD", "HL,0x1234"],
      [0x0001, "LD", "A,0x41"],
    ]);
  });

  it("lists a file that fills the address space, where it listed nothing", () => {
    // The end of a 64 KB file is its own start, and nothing is below that.
    const listing = disassembleBinary(new Uint8Array(0x10000), z80, 0);

    // 65,536 NOPs, one to a byte, from 0000 to FFFF.
    expect([listing.length, listing[0]?.address, (listing.at(-1)?.address ?? 0) & 0xffff]).toEqual([0x10000, 0, 0xffff]);
  });

  it("still reads 00 past the end of a file that wraps", () => {
    // The last instruction is cut short by the end of the file, not by the top of memory.
    const listing = disassembleBinary(new Uint8Array([0x00, 0x00, 0x00, 0x21, 0x34]), z80, 0xfffe);

    expect(listing.map((instr) => [instr.address & 0xffff, instr.mnemonic, instr.operands])).toEqual([
      [0xfffe, "NOP", ""],
      [0xffff, "NOP", ""],
      [0x0000, "NOP", ""],
      [0x0001, "LD", "HL,0x0034"],
    ]);
  });

  it(`asks for at most ${MAX_INSTRUCTIONS.toLocaleString("en")} instructions, however big the file`, () => {
    const disassemble = jest.fn(() => []);
    disassembleBinary(new Uint8Array(200_000), { ...z80, disassemble }, 0);
    expect(disassemble).toHaveBeenCalledWith(0, MAX_INSTRUCTIONS, expect.any(Function));
  });

  it("lists nothing for an empty file", () => {
    expect(disassembleBinary(new Uint8Array(0), z80, 0)).toEqual([]);
  });

  it("reads the address field as hex, and an empty field as 0", () => {
    expect(parseAddress("C000")).toBe(0xc000);
    expect(parseAddress("")).toBe(0);
  });
});

describe("writing operands in a syntax's style", () => {
  it("writes hex as the syntax does, with a leading zero before a letter", () => {
    expect(formatForSyntax("(0x4000),A", ZILOG)).toBe("(4000h),A");
    expect(formatForSyntax("0xC000", ZILOG)).toBe("0C000h");
    expect(formatForSyntax("0xC000", TASM)).toBe("$C000");
    expect(formatHexValue(0xc000, 4, ZILOG)).toBe("0C000h");
    expect(formatHexValue(0x10, 2, MODERN)).toBe("0x10");
  });

  it("brackets indirect registers for a syntax that uses brackets", () => {
    expect(formatForSyntax("A,(IX+5)", MODERN)).toBe("A,[IX+5]");
    expect(formatForSyntax("A,(IX+5)", ZILOG)).toBe("A,(IX+5)");
  });
});

describe("the listing and the export", () => {
  const instructions = disassembleBinary(PROGRAM, z80, 0xc000);

  it("lists address, bytes, mnemonic and operands a line each, in the chosen syntax", () => {
    expect(formatListing(instructions, ZILOG).split("\n")).toEqual([
      "C000  3E 01       LD    A,01h",
      "C002  32 00 40    LD    (4000h),A",
      "C005  DD 7E 05    LD    A,(IX+5)",
      "C008  C3 00 C0    JP    0C000h",
    ]);
  });

  it("keeps a file's name on its comment line, though the name has line breaks in it", () => {
    // A file name is not the site's text, and macOS allows a line break in
    // one. It ended the comment and put the rest of the name into the source
    // as a line of its own.
    const text = exportAsm({ instructions, profile: ZILOG, address: 0xc000, fileName: "game.rom\n        JP 0000h\r\n; ", cpuName: z80.name });

    const lines = text.split("\n");
    expect(lines[0]).toBe("; Disassembly of game.rom         JP 0000h ; ");
    expect(lines[1]).toBe("; CPU: Zilog Z80");
    expect(lines.filter((line) => /^\s*JP\s+0000h/.test(line))).toEqual([]);
  });

  it("exports an .asm source that names the file, CPU and syntax, ORGs at the address, and notes each instruction's bytes", () => {
    const text = exportAsm({ instructions, profile: ZILOG, address: 0xc000, fileName: "game.rom", cpuName: z80.name });
    expect(text.split("\n")).toEqual([
      "; Disassembly of game.rom",
      "; CPU: Zilog Z80",
      "; Syntax: Zilog",
      "; Generated by Retro Assembly IDE",
      "",
      "        .ORG     0C000h",
      "",
      "        LD      A,01h           ; C000: 3E 01",
      "        LD      (4000h),A       ; C002: 32 00 40",
      "        LD      A,(IX+5)        ; C005: DD 7E 05",
      "        JP      0C000h          ; C008: C3 00 C0",
      "",
    ]);
  });

  it("names the export after the binary", () => {
    expect(asmFileName("game.rom")).toBe("game.asm");
    expect(asmFileName("")).toBe("disassembly.asm");
    // A name with no extension had nothing to replace, and was downloaded as it was: "rom".
    expect(asmFileName("rom")).toBe("rom.asm");
    expect(asmFileName("my.game.bin")).toBe("my.game.asm");
  });
});
