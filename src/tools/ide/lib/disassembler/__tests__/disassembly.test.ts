import { assemble } from "@/tools/ide/lib/assembler-service";
import { registerAllCpus } from "@/tools/ide/lib/cpu/register-all";
import { getCpu } from "@/tools/ide/lib/cpu/registry";
import {
  asmFileName,
  disassembleBinary,
  exportAsm,
  formatForSyntax,
  formatHexValue,
  formatListing,
  labelTargets,
  ADDRESS_SPACE,
  parseAddress,
} from "@/tools/ide/lib/disassembler/disassembly";
import { openContainer } from "@/tools/ide/lib/disassembler/containers";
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
    expect([listing.length, listing[0]?.address, (listing.at(-1)?.address ?? 0) & 0xffff]).toEqual([ADDRESS_SPACE, 0, 0xffff]);
  });

  it("lists the bytes of an instruction the file ends inside, where it made the rest of it up", () => {
    // 21 34 is the start of LD HL,nn with one byte of nn missing. It was
    // listed as LD HL,0034h, with a 00 the file does not have.
    const listing = disassembleBinary(new Uint8Array([0x00, 0x21, 0x34]), z80, 0xc000);

    expect(listing.map((instr) => [instr.address, instr.mnemonic, instr.operands, instr.bytes])).toEqual([
      [0xc000, "NOP", "", [0x00]],
      [0xc001, "DB", "0x21", [0x21]],
      [0xc002, "DB", "0x34", [0x34]],
    ]);
  });

  it("does the same for a file that wraps, whose end is not the top of memory", () => {
    const listing = disassembleBinary(new Uint8Array([0x00, 0x00, 0x00, 0x21, 0x34]), z80, 0xfffe);

    expect(listing.map((instr) => [instr.address & 0xffff, instr.mnemonic, instr.operands])).toEqual([
      [0xfffe, "NOP", ""],
      [0xffff, "NOP", ""],
      [0x0000, "NOP", ""],
      [0x0001, "DB", "0x21"],
      [0x0002, "DB", "0x34"],
    ]);
  });

  it("writes those bytes in the syntax's own hex, and they assemble back to themselves", () => {
    const bytes = [0x3e, 0x01, 0x21, 0xc4];
    const listing = disassembleBinary(new Uint8Array(bytes), z80, 0x8000);
    const exported = exportAsm({ instructions: listing, profile: ZILOG, address: 0x8000, fileName: "cut.bin", cpuName: z80.name });

    expect(formatListing(listing, ZILOG).split("\n").at(-1)).toMatch(/DB\s+0C4h/);
    expect([...assemble(exported, "z80-zilog").binary]).toEqual(bytes);
  });

  it("lists no more of a file than an address reaches, once", () => {
    // 70,000 bytes at 0000: three-byte jumps all the way. Past FFFF the
    // listing went round and gave the same addresses again.
    const bytes = new Uint8Array(70_000);
    for (let i = 0; i + 2 < bytes.length; i += 3) bytes.set([0xc3, 0x00, 0x00], i);
    const listing = disassembleBinary(bytes, z80, 0);

    // 21,845 whole jumps to FFFE, and the one byte at FFFF that begins another.
    expect(listing.length).toBe(21_845 + 1);
    expect(new Set(listing.map((instr) => instr.address)).size).toBe(listing.length);
    expect([listing.at(-1)?.address, listing.at(-1)?.mnemonic]).toEqual([0xffff, "DB"]);
  });

  it("asks for no more instructions than an address space has bytes, however big the file", () => {
    const disassemble = jest.fn(() => []);
    disassembleBinary(new Uint8Array(200_000), { ...z80, disassemble }, 0);
    expect(disassemble).toHaveBeenCalledWith(0, ADDRESS_SPACE, expect.any(Function));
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

describe("an 8080 or 8085 listing, exported and assembled again", () => {
  // The Intel disassembler wrote a number as its digits and an H: C000H, FFH.
  // A number that starts with a letter is a name to the assembler, so the
  // exported file would not build: "Undefined symbol: C000H".
  const PROGRAM_8080 = [
    0xc3, 0x00, 0xc0, //  JMP  0C000H
    0x3e, 0xff, //        MVI  A,0FFH
    0x21, 0xcd, 0xab, //  LXI  H,0ABCDH
    0xfe, 0xe5, //        CPI  0E5H
    0x3a, 0x00, 0xf0, //  LDA  0F000H
    0xd3, 0xfe, //        OUT  0FEH
    0xcd, 0xdc, 0xfe, //  CALL 0FEDCH
    0x06, 0x12, //        MVI  B,12H
    0x32, 0x34, 0x12, //  STA  1234H
  ];

  it.each([
    ["i8080", "i8080-intel", PROGRAM_8080],
    ["i8085", "i8085-intel", [...PROGRAM_8080, 0x20, 0x30]], // RIM, SIM
  ] as const)("builds to the bytes it was made from, on the %s", (cpuId, variant, bytes) => {
    const cpu = getCpu(cpuId);
    const profile = syntax(cpu, variant);
    const instructions = disassembleBinary(new Uint8Array(bytes), cpu, 0xc000);
    const exported = exportAsm({ instructions, profile, address: 0xc000, fileName: "rom.bin", cpuName: cpu.name });

    const rebuilt = assemble(exported, variant);

    expect(rebuilt.errors.map((error) => error.message)).toEqual([]);
    expect([rebuilt.origin, [...rebuilt.binary]]).toEqual([0xc000, [...bytes]]);
  });

  it("writes a number that starts with a letter with a zero before it, and no other", () => {
    const listing = disassembleBinary(new Uint8Array(PROGRAM_8080), getCpu("i8080"), 0xc000);

    expect(listing.map((instr) => `${instr.mnemonic} ${instr.operands}`)).toEqual([
      "JMP 0C000H",
      "MVI A,0FFH",
      "LXI H,0ABCDH",
      "CPI 0E5H",
      "LDA 0F000H",
      "OUT 0FEH",
      "CALL 0FEDCH",
      "MVI B,12H",
      "STA 1234H",
    ]);
  });
});

/*
 * A listing names the places a program jumps to by their addresses alone.
 * Exported, it assembles only where it was: move its ORG and every jump goes
 * to where the code no longer is. With labels asked for, the places within
 * the listing that its jumps, calls and branches go to are given names, and
 * the instructions that go there name them.
 */
describe("labels for the places a listing jumps to", () => {
  /**
   * At 7000h:  LD B,3 · DJNZ 7002h · JR NZ,7002h · CALL 700Ch · JP 7000h · RET
   * and then:  JP (HL) · JP 9000h · LD HL,7000h
   */
  const LOOPS = new Uint8Array([0x06, 0x03, 0x10, 0xfe, 0x20, 0xfc, 0xcd, 0x0c, 0x70, 0xc3, 0x00, 0x70, 0xc9, 0xe9, 0xc3, 0x00, 0x90, 0x21, 0x00, 0x70]);
  const listed = () => disassembleBinary(LOOPS, z80, 0x7000);

  it("are the addresses within the listing that a jump, a call or a branch goes to", () => {
    expect([...labelTargets(listed(), "z80")].sort()).toEqual([0x7000, 0x7002, 0x700c]);
  });

  it("are not made for what is outside the listing, what is not an instruction's start, or what a register holds", () => {
    const targets = labelTargets(listed(), "z80");

    // JP 9000h goes nowhere in the listing; JP (HL) names no address.
    expect(targets.has(0x9000)).toBe(false);
    // A jump into the middle of an instruction has no line to put a label on.
    const intoTheMiddle = disassembleBinary(new Uint8Array([0xc3, 0x04, 0x70, 0x21, 0x00, 0x00]), z80, 0x7000);
    expect([...labelTargets(intoTheMiddle, "z80")]).toEqual([]);
  });

  it("are not made for an address a program only loads: LD HL,7000h is no jump", () => {
    const loadsOnly = disassembleBinary(new Uint8Array([0x21, 0x00, 0x70, 0xc9]), z80, 0x7000);

    expect([...labelTargets(loadsOnly, "z80")]).toEqual([]);
  });

  it("are written in the export before the instruction they name, and in place of its address where it is jumped to", () => {
    const exported = exportAsm({ instructions: listed(), profile: ZILOG, address: 0x7000, fileName: "loops.bin", cpuName: z80.name, labels: labelTargets(listed(), "z80") });
    const code = exported.split("\n").map((line) => line.replace(/\s*;.*$/, "").trim()).filter((line) => line && !/^\.?ORG\b/.test(line));

    expect(code).toEqual([
      "L7000:",
      "LD      B,03h",
      "L7002:",
      "DJNZ    L7002",
      "JR      NZ,L7002",
      "CALL    L700C",
      "JP      L7000",
      "L700C:",
      "RET",
      "JP      (HL)",
      // Outside the listing: still an address.
      "JP      9000h",
      // Not a jump: still an address, though it is one that has a label.
      "LD      HL,7000h",
    ]);
  });

  it("leave the export as it was where they are not asked for", () => {
    const exported = exportAsm({ instructions: listed(), profile: ZILOG, address: 0x7000, fileName: "loops.bin", cpuName: z80.name });

    expect(exported).not.toMatch(/L7000/);
    expect(exported).toContain("JP      7000h");
  });

  it("are written in the listing the same way, a line each", () => {
    const text = formatListing(listed(), ZILOG, labelTargets(listed(), "z80")).split("\n");

    expect(text.slice(0, 4)).toEqual(["L7000:", "7000  06 03       LD    B,03h", "L7002:", "7002  10 FE       DJNZ  L7002"]);
  });

  /*
   * A program with a loop, a jump and a call, for each kind of processor:
   * exported with labels, it builds to the bytes it was made from.
   */
  it.each([
    ["z80", 0x7000, [...LOOPS]],
    // MVI B,3 · DCR B · JNZ C002h · CALL C00Ch · JMP C000h · RET
    ["i8080", 0xc000, [0x06, 0x03, 0x05, 0xc2, 0x02, 0xc0, 0xcd, 0x0c, 0xc0, 0xc3, 0x00, 0xc0, 0xc9]],
    // LDX #3 · DEX · BNE C002 · JSR C00B · JMP C000 · RTS · JMP (C000)
    ["m6502", 0xc000, [0xa2, 0x03, 0xca, 0xd0, 0xfd, 0x20, 0x0b, 0xc0, 0x4c, 0x00, 0xc0, 0x60, 0x6c, 0x00, 0xc0]],
    // LDA A #3 · DEC A · BNE 0102 · BSR 010A · JMP 0100 · RTS
    ["m6800", 0x0100, [0x86, 0x03, 0x4a, 0x26, 0xfd, 0x8d, 0x03, 0x7e, 0x01, 0x00, 0x39]],
  ] as const)("build to the bytes the listing was made from, on the %s", (cpuId, address, bytes) => {
    const cpu = getCpu(cpuId);
    const profile = cpu.defaultSyntax;
    const instructions = disassembleBinary(new Uint8Array(bytes), cpu, address);
    const labels = labelTargets(instructions, cpuId);
    const exported = exportAsm({ instructions, profile, address, fileName: "loops.bin", cpuName: cpu.name, labels });

    // Every one of them has the loop's start and the routine it calls.
    expect(labels.size).toBeGreaterThanOrEqual(3);
    expect(exported).toMatch(/^L[0-9A-F]{4}:$/m);
    const rebuilt = assemble(exported, profile.variant);
    expect(rebuilt.errors.map((error) => error.message)).toEqual([]);
    expect([rebuilt.origin, [...rebuilt.binary]]).toEqual([address, [...bytes]]);
  });

  it("are given to an Intel HEX file's program at the address its records load at", () => {
    // JP 7003h · NOP · JP 7000h, in records for 7000h.
    const hex = new TextEncoder().encode(":07700000C3037000C3007020\n:00000001FF\n");
    const opened = openContainer("loop.hex", hex);
    const instructions = disassembleBinary(opened.bytes, z80, opened.address!);

    expect(instructions.map((instr) => instr.address)).toEqual([0x7000, 0x7003, 0x7004]);
    const exported = exportAsm({ instructions, profile: ZILOG, address: opened.address!, fileName: "loop.hex", cpuName: z80.name, labels: labelTargets(instructions, "z80") });
    expect(exported).toContain("JP      L7003");
    expect(exported).toMatch(/^L7003:$/m);
  });
});
