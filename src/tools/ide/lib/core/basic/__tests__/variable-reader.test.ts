/**
 * Reading a BASIC program's variables out of the machine.
 *
 * The reader took a Level II table to be two name bytes with the type in
 * their top bits and the value after them, which is no table a Level II
 * interpreter builds: read against a real one, every entry came out as
 * something else. The table here is the one the ROM built for the program
 * in the last suite, byte for byte.
 */
import { getDialect } from "@/tools/ide/lib/core/basic/dialects";
import { readBasicVariables } from "@/tools/ide/lib/core/basic/variable-reader";
import { Trs80TestHarness } from "@/tools/ide/testing/trs80-harness";
import { romsPresent } from "@/tools/ide/testing/roms";

const HAS_ROMS = romsPresent("trs80-level2-basic.rom");

/** A machine's memory with these bytes in it. */
function memory(...blocks: [address: number, bytes: number[]][]) {
  const ram = new Uint8Array(0x10000);
  for (const [address, bytes] of blocks) ram.set(bytes, address);
  return (address: number) => ram[address & 0xffff];
}
const text = (value: string) => [...value].map((char) => char.charCodeAt(0));
const word = (value: number) => [value & 0xff, value >> 8];

describe("Level II's simple variables", () => {
  const level2 = getDialect("trs80-l2")!;
  /** Level II keeps where its simple variables start at 40F9H, and where they end at 40FBH. */
  const table = (at: number, bytes: number[], ...more: [number, number[]][]) =>
    memory([0x40f9, [...word(at), ...word(at + bytes.length)]], [at, bytes], ...more);

  // 10 A=5 : 20 B%=7 : 30 C$="12" : 40 D#=1.5 : 50 AB=-2.5 : 60 E$="3"+"4"
  const BUILT_BY_THE_ROM = [
    0x04, 0x00, 0x41, 0x00, 0x00, 0x20, 0x83, // A, single
    0x02, 0x00, 0x42, 0x07, 0x00, // B%, integer
    0x03, 0x00, 0x43, 0x02, 0x02, 0x43, // C$, two characters at 4302H: in the program's own text
    0x08, 0x00, 0x44, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x40, 0x81, // D#, double
    0x04, 0x42, 0x41, 0x00, 0x00, 0xa0, 0x82, // AB, single: the second letter is stored first
    0x03, 0x00, 0x45, 0x02, 0xfe, 0x7f, // E$, two characters at 7FFEH: in string space
  ];

  it("are read as the interpreter stores them: each one's size, its name, then its value", () => {
    const peek = table(0x4337, BUILT_BY_THE_ROM, [0x4302, text("12")], [0x7ffe, text("34")]);

    // Each address is the value's, as VARPTR gives it.
    expect(readBasicVariables(peek, level2)).toEqual([
      { name: "A", type: "number", value: 5, address: 0x433a },
      { name: "B%", type: "integer", value: 7, address: 0x4341 },
      { name: "C$", type: "string", value: '"12"', address: 0x4346 },
      { name: "D#", type: "number", value: 1.5, address: 0x434c },
      { name: "AB", type: "number", value: -2.5, address: 0x4357 },
      { name: "E$", type: "string", value: '"34"', address: 0x435e },
    ]);
  });

  it("read an integer as sixteen bits with a sign", () => {
    expect(readBasicVariables(table(0x4300, [0x02, 0x00, 0x4e, 0xd6, 0xff]), level2)).toMatchObject([{ name: "N%", value: -42 }]);
  });

  it("read a number that was never given a value as zero, whatever its other bytes hold", () => {
    expect(readBasicVariables(table(0x4300, [0x04, 0x00, 0x5a, 0x12, 0x34, 0x56, 0x00]), level2)).toMatchObject([{ name: "Z", value: 0 }]);
  });

  // A = .1 is CD CC 4C 7D: the nearest 24 bits to a tenth, which is 0.100000001490116 as a double.
  it("give a number to the digits its precision holds, not the digits of the conversion", () => {
    expect(readBasicVariables(table(0x4300, [0x04, 0x00, 0x41, 0xcd, 0xcc, 0x4c, 0x7d]), level2)).toMatchObject([{ name: "A", value: 0.1 }]);
  });

  it("show a character that is no printable one as a question mark", () => {
    const peek = table(0x4300, [0x03, 0x00, 0x53, 0x03, 0x00, 0x60], [0x6000, [0x41, 0x0d, 0x42]]);

    expect(readBasicVariables(peek, level2)).toMatchObject([{ name: "S$", value: '"A?B"' }]);
  });

  it("are none while the table is empty, or its end is before its start", () => {
    expect(readBasicVariables(table(0x4300, []), level2)).toEqual([]);
    expect(readBasicVariables(memory([0x40f9, [...word(0x4400), ...word(0x4300)]]), level2)).toEqual([]);
  });

  it("stop at an entry of no size a variable has, rather than read on through what is no table", () => {
    const peek = table(0x4300, [0x04, 0x00, 0x41, 0x00, 0x00, 0x20, 0x83, 0x07, 0x00, 0x42, 0x00, 0x00, 0x00, 0x00]);

    expect(readBasicVariables(peek, level2)).toMatchObject([{ name: "A" }]);
  });

  it("leave out an entry the end of the table cuts short", () => {
    const whole = [0x04, 0x00, 0x41, 0x00, 0x00, 0x20, 0x83];
    const peek = memory([0x40f9, [...word(0x4300), ...word(0x4300 + whole.length + 4)]], [0x4300, [...whole, 0x04, 0x00, 0x42, 0x00, 0x00, 0x20, 0x83]]);

    expect(readBasicVariables(peek, level2)).toMatchObject([{ name: "A" }]);
  });
});

/*
 * No C64 ROM is here to build a table, so this one is laid out by hand as
 * BASIC V2 documents it: seven bytes a variable, two of name with the type in
 * their top bits, five of value.
 */
describe("C64 BASIC V2's simple variables", () => {
  const c64 = getDialect("c64-v2")!;
  /** VARTAB is at $2D and ARYTAB, where the simple variables end, at $2F. */
  const table = (at: number, bytes: number[], ...more: [number, number[]][]) =>
    memory([0x2d, [...word(at), ...word(at + bytes.length)]], [at, bytes], ...more);

  it("are read seven bytes at a time, the type in the top bits of the name", () => {
    const peek = table(
      0x0810,
      [
        0x41, 0x00, 0x83, 0x20, 0x00, 0x00, 0x00, // A = 5: exponent, then the mantissa from its top byte
        0xc2, 0x80, 0xff, 0xfe, 0x00, 0x00, 0x00, // B% = -2: both top bits, the high byte first
        0x43, 0x80, 0x02, 0x00, 0xc0, 0x00, 0x00, // C$: the second top bit, two characters at $C000
        0x58, 0x59, 0x82, 0xa0, 0x00, 0x00, 0x00, // XY = -2.5
      ],
      [0xc000, text("HI")],
    );

    expect(readBasicVariables(peek, c64)).toEqual([
      { name: "A", type: "number", value: 5, address: 0x0812 },
      { name: "B%", type: "integer", value: -2, address: 0x0819 },
      { name: "C$", type: "string", value: '"HI"', address: 0x0820 },
      { name: "XY", type: "number", value: -2.5, address: 0x0827 },
    ]);
  });

  // DEF FN keeps its function among the variables, with the first top bit alone.
  it("leave out a function DEF FN defined, and read on past it", () => {
    const peek = table(0x0810, [0xd8, 0x00, 0x10, 0x08, 0x20, 0x08, 0x00, 0x41, 0x00, 0x81, 0x00, 0x00, 0x00, 0x00]);

    expect(readBasicVariables(peek, c64)).toMatchObject([{ name: "A", value: 1 }]);
  });

  // A = .1 is 7D 4C CC CC CD: 0.10000000000582077 as a double.
  it("give a number to the nine digits BASIC V2 holds", () => {
    expect(readBasicVariables(table(0x0810, [0x41, 0x00, 0x7d, 0x4c, 0xcc, 0xcc, 0xcd]), c64)).toMatchObject([{ value: 0.1 }]);
  });
});

describe("a BASIC whose variables are kept some other way", () => {
  // Level I keeps A to Z in cells of their own. Where is not known from a ROM here, so nothing is read.
  it("is not read at all: there is nothing to say, which is not the same as no variables", () => {
    expect(readBasicVariables(() => 0, getDialect("trs80-l1")!)).toBeNull();
  });
});

(!HAS_ROMS ? describe.skip : describe)("on the Level II ROM", () => {
  it("reads the variables a running program has set", () => {
    const trs = new Trs80TestHarness();
    trs.boot();
    // Digits in the strings: the harness types a capital with Shift, which a Model I stores as lower case.
    trs.loadBasicProgram(["10 A=5", "20 B%=7", '30 C$="12"', "40 D#=1.5", "50 AB=-2.5", '60 E$="3"+"4"', "70 GOTO 70"]);
    trs.runMs(800);

    const variables = readBasicVariables((address) => trs.machine.bus.readByteRaw(address), getDialect("trs80-l2")!);

    expect(variables?.map(({ name, type, value }) => [name, type, value])).toEqual([
      ["A", "number", 5],
      ["B%", "integer", 7],
      ["C$", "string", '"12"'],
      ["D#", "number", 1.5],
      ["AB", "number", -2.5],
      ["E$", "string", '"34"'],
    ]);
  });
});
