/**
 * The Level II tokenizer against the Level II ROM.
 *
 * The IDE crunches a BASIC program itself and puts the bytes in memory, where
 * the machine's own ROM would have crunched each line as it was typed. The
 * two have to agree, or the program in memory is one the ROM never makes:
 *
 * - An apostrophe was stored as a bare REM. The ROM stores a colon, REM and a
 *   token of its own (3A 93 FB), and a REM with no colon before it after a
 *   statement is ?SN ERROR.
 * - ELSE was stored bare. The ROM puts a colon before it (3A 95), always,
 *   one already there or not.
 * - A small letter was stored as typed everywhere. The ROM stores a capital,
 *   except inside quotes, in a DATA statement and in a remark.
 *
 * Here each line is typed into the ROM, and what it stored is what the
 * tokenizer has to store. Skips, loudly, without the ROM.
 */
import { tokenize } from "@/tools/ide/lib/core/basic/tokenizer";
import { trs80Level2Dialect } from "@/tools/ide/lib/core/basic/dialects/trs80-level2";
import { Trs80TestHarness } from "@/tools/ide/testing/trs80-harness";
import { romsPresent } from "@/tools/ide/testing/roms";

const HAS_ROM = romsPresent("trs80-level2-basic.rom");

/** The harness holds SHIFT for a capital, and on a Model I SHIFT is what makes a small letter. */
const asTyped = (line: string) => line.replace(/[a-zA-Z]/g, (ch) => (ch === ch.toUpperCase() ? ch.toLowerCase() : ch.toUpperCase()));

/** Each line's bytes, between its number and its 00, from a program in a machine's memory or in a tokenizer's result. */
function bodies(read: (address: number) => number, start: number): Record<number, string> {
  const word = (address: number) => read(address) | (read(address + 1) << 8);
  const found: Record<number, string> = {};
  for (let at = start, next = word(at); next !== 0; at = next, next = word(at)) {
    const bytes: string[] = [];
    for (let address = at + 4; address < next - 1; address++) bytes.push(read(address).toString(16).padStart(2, "0"));
    found[word(at + 2)] = bytes.join(" ");
  }
  return found;
}

const LINES = [
  "10 A=1 'NOTE",
  '20 IF A=1 THEN PRINT "Y" ELSE PRINT "N"',
  "30 'TOP",
  "40 A=1:'X",
  "50 IF A THEN 60:ELSE 70",
  "60 REM X",
  "70 PRINT A:REM B",
  "80 IF A THEN 90ELSE 60",
  "90 PRINT\"A'B\":'C",
  '100 print "hi": a=1',
  '110 data abc,Def,"ghi":b=2',
  "120 rem note",
  "130 'note",
  "140 for i=1 to 3:next i",
  '150 input "name";n$',
  "160 Print A;a",
];

(HAS_ROM ? describe : describe.skip)("a program as the Level II ROM stores it", () => {
  it("is what the tokenizer stores, line for line", () => {
    const trs = new Trs80TestHarness();
    trs.boot();
    trs.respondToMemorySize();
    for (const line of LINES) {
      trs.typeLineAndEnter(asTyped(line));
      trs.runMs(80);
    }
    const bus = trs.machine.bus;
    const rom = bodies((address) => bus.readByteRaw(address), bus.readByteRaw(0x40a4) | (bus.readByteRaw(0x40a5) << 8));

    const ours = tokenize(LINES.join("\n"), trs80Level2Dialect);
    const mine = bodies((address) => ours.binary[address - ours.loadAddress] ?? 0, ours.loadAddress);

    expect(Object.keys(rom)).toHaveLength(LINES.length);
    expect(mine).toEqual(rom);
  });

  it("runs: a remark after a statement and an ELSE are no syntax error", () => {
    const program = tokenize(['10 A=1 \'NOTE', '20 IF A=2 THEN PRINT "TWO" ELSE PRINT "NOT TWO"', '30 PRINT "DONE" \'TAIL'].join("\n"), trs80Level2Dialect);
    const trs = new Trs80TestHarness();
    trs.boot();
    trs.respondToMemorySize();
    const bus = trs.machine.bus;
    program.binary.forEach((byte, offset) => bus.writeByte(program.loadAddress + offset, byte));
    for (const { address, value } of program.systemPatches) {
      bus.writeByte(address, value & 0xff);
      bus.writeByte(address + 1, value >> 8);
    }

    trs.typeLineAndEnter("run");
    trs.runMs(400);

    const screen = trs.getScreenText();
    expect(screen).not.toMatch(/\?SN ERROR/);
    expect(screen).toMatch(/NOT TWO\s+DONE/);
  });
});

describe("what the ROM was seen to store, without it", () => {
  const body = (line: string) => bodies((address) => tokenize(line, trs80Level2Dialect).binary[address - 0x42e9] ?? 0, 0x42e9)[10];

  it("is a colon, REM and the apostrophe's own token for an apostrophe", () => {
    expect(body("10 A=1 'NOTE")).toBe("41 d5 31 20 3a 93 fb 4e 4f 54 45");
    expect(body("10 'TOP")).toBe("3a 93 fb 54 4f 50");
    // One colon more, where there is one already.
    expect(body("10 A=1:'X")).toBe("41 d5 31 3a 3a 93 fb 58");
    // And an apostrophe inside quotes is a character.
    expect(body("10 PRINT\"A'B\"")).toBe("b2 22 41 27 42 22");
  });

  it("is a colon and ELSE for ELSE, one already there or not", () => {
    expect(body("10 IF A THEN 90ELSE 60")).toBe("8f 20 41 20 ca 20 39 30 3a 95 20 36 30");
    expect(body("10 IF A THEN 60:ELSE 70")).toBe("8f 20 41 20 ca 20 36 30 3a 3a 95 20 37 30");
  });

  it("is a capital for a small letter, outside quotes, DATA and remarks", () => {
    expect(body('10 print "hi": a=1')).toBe("b2 20 22 68 69 22 3a 20 41 d5 31");
    expect(body('10 data abc,Def,"ghi":b=2')).toBe("88 20 61 62 63 2c 44 65 66 2c 22 67 68 69 22 3a 42 d5 32");
    expect(body("10 rem note")).toBe("93 20 6e 6f 74 65");
    expect(body("10 'note")).toBe("3a 93 fb 6e 6f 74 65");
    expect(body('10 input "name";n$')).toBe("89 20 22 6e 61 6d 65 22 3b 4e 24");
  });
});
