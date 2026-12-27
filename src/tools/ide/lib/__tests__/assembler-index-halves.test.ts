/**
 * The halves of IX and IY as registers of their own, and the two port
 * instructions with no register of their own: undocumented, and what the
 * emulated Z80 runs and the disassembler prints.
 *
 * The assembler knew none of them. `LD A,IXH` took IXH for a label and failed
 * with "Undefined symbol: IXH", so a listing the disassembler wrote could not
 * be assembled again.
 *
 * Behind a DD or FD prefix the codes for H and L mean the halves of IX or IY
 * and the code for (HL) means (IX+d), so none of H, L, (HL) or the other
 * index register can be written beside a half.
 */
import { assemble } from "@/tools/ide/lib/assembler-service";
import { convert } from "@/tools/ide/lib/core/converter/converter";
import { cpuDefinition as z80 } from "@/tools/ide/lib/cpu/z80";
import { registerAllCpus } from "@/tools/ide/lib/cpu/register-all";

registerAllCpus();

type Variant = Parameters<typeof assemble>[1];
const build = (lines: string[], variant: Variant = "z80-zilog") => {
  const result = assemble([...lines.map((line) => `  ${line}`), ""].join("\n"), variant);
  return { bytes: [...result.binary], errors: result.errors.filter((error) => error.severity === "error").map((error) => error.message) };
};
const bytesOf = (line: string) => build([line]);

describe("the halves of IX and IY", () => {
  it.each([
    // Copies: the code of H or L, behind the index register's prefix.
    ["LD A,IXH", [0xdd, 0x7c]],
    ["LD A,IYL", [0xfd, 0x7d]],
    ["LD IXL,B", [0xdd, 0x68]],
    ["LD IYH,E", [0xfd, 0x63]],
    ["LD IXH,IXL", [0xdd, 0x65]],
    ["LD IYL,IYL", [0xfd, 0x6d]],
    // A value.
    ["LD IXH,12H", [0xdd, 0x26, 0x12]],
    ["LD IYL,0FFH", [0xfd, 0x2e, 0xff]],
    // One up, one down.
    ["INC IXH", [0xdd, 0x24]],
    ["DEC IXL", [0xdd, 0x2d]],
    ["INC IYL", [0xfd, 0x2c]],
    ["DEC IYH", [0xfd, 0x25]],
    // The eight operations on A, with A written or not.
    ["ADD A,IXH", [0xdd, 0x84]],
    ["ADC A,IXL", [0xdd, 0x8d]],
    ["SUB IXH", [0xdd, 0x94]],
    ["SBC A,IYH", [0xfd, 0x9c]],
    ["AND IYL", [0xfd, 0xa5]],
    ["XOR IXL", [0xdd, 0xad]],
    ["OR IYH", [0xfd, 0xb4]],
    ["CP IXL", [0xdd, 0xbd]],
  ])("%s", (line, bytes) => {
    expect(bytesOf(line)).toEqual({ bytes, errors: [] });
  });

  it("take a value by name, as any register does", () => {
    expect(build(["LD IXH,HIGH", "HIGH EQU 40H"])).toEqual({ bytes: [0xdd, 0x26, 0x40], errors: [] });
  });

  it.each([
    // H, L and (HL) are not what their codes mean behind the prefix.
    "LD IXH,H",
    "LD L,IXL",
    "LD IXH,(HL)",
    "LD (HL),IYL",
    // One prefix names one index register.
    "LD IXH,IYL",
    "LD IYH,IXH",
    // (IX+d) with H or L is LD H,(IX+d): there is no such instruction for a half.
    "LD IXH,(IX+1)",
    "LD (IY+2),IYL",
    // And nothing else takes one.
    "PUSH IXH",
    "ADD HL,IXH",
    "ADD IXH,A",
    "RLC IXL",
    "BIT 0,IYH",
    "LD IXH,(1234H)",
  ])("are refused in %s", (line) => {
    const { errors } = bytesOf(line);

    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/^Invalid operands for /);
  });

  it("are registers in each of the Z80's syntaxes", () => {
    for (const variant of ["z80-modern", "z80-edtasm", "z80-tdl", "z80-sjasm", "z80-tasm"] as const) {
      expect([variant, build(["LD A,IXH", "INC IYL"], variant)]).toEqual([variant, { bytes: [0xdd, 0x7c, 0xfd, 0x2c], errors: [] }]);
    }
  });

  it("are the registers where a program has given one of their names to a value, as H is", () => {
    // A label named H has always lost to the register; one named IXH won, there being no such register.
    expect(build(["LD A,H", "LD A,IXH", "H EQU 5", "IXH EQU 6"])).toEqual({ bytes: [0x7c, 0xdd, 0x7c], errors: [] });
  });

  it("come back from the disassembler as they were written", () => {
    const source = ["LD A,IXH", "LD IYL,0x12", "INC IXL", "XOR IYH"];
    const { bytes } = build(source);

    const listed = z80.disassemble(0, source.length, (address) => bytes[address] ?? 0).map((line) => `${line.mnemonic} ${line.operands}`);

    expect(listed).toEqual(source);
  });

  it("have no 8080 instruction to be converted to", () => {
    const converted = convert({ source: "  LD A,IXH\n  INC IYL\n  SUB IXL\n  LD B,C\n", fromVariant: "z80-zilog", toVariant: "i8080-intel" });

    // It made MOV A,IXH, INR IYL and SUB IXL of them: 8080 instructions on registers an 8080 has not got.
    const instructions = converted.output.split("\n").filter((line) => line.trim() !== "" && !line.trim().startsWith(";"));
    expect(instructions.map((line) => line.trim().replace(/\s+/g, " "))).toEqual(["MOV B,C"]);
    expect(converted.errors).toEqual(["Line 1: No 8080 equivalent for LD", "Line 2: No 8080 equivalent for INC", "Line 3: No 8080 equivalent for SUB"]);
  });
});

describe("the port instructions with no register of their own", () => {
  it("IN (C) reads a port for its flags alone, and is written IN F,(C) too", () => {
    expect(bytesOf("IN (C)")).toEqual({ bytes: [0xed, 0x70], errors: [] });
    expect(bytesOf("IN F,(C)")).toEqual({ bytes: [0xed, 0x70], errors: [] });
  });

  it("OUT (C),0 writes a zero", () => {
    expect(bytesOf("OUT (C),0")).toEqual({ bytes: [0xed, 0x71], errors: [] });
  });

  it("OUT (C) writes no other number, nor one a name stands for", () => {
    expect(bytesOf("OUT (C),1").errors).toEqual(["Invalid operands for OUT: (C),1"]);
    expect(build(["OUT (C),ZERO", "ZERO EQU 0"]).errors).toEqual(["Invalid operands for OUT: (C),ZERO"]);
  });

  it("leave the forms with a register as they were", () => {
    expect(build(["IN B,(C)", "OUT (C),A", "IN A,(12H)", "OUT (34H),A"])).toEqual({ bytes: [0xed, 0x40, 0xed, 0x79, 0xdb, 0x12, 0xd3, 0x34], errors: [] });
  });
});
