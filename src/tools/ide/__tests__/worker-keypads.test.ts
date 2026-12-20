/**
 * The trainers' keypads and the C64's keyboard, read the way each machine's
 * own monitor reads them: select a row, read the sense lines.
 *
 * The wiring asserted here is each board's, as its schematic has it and as
 * MAME's drivers model it (kim1.cpp, mpf1.cpp, et3400.cpp). None of it comes
 * from the code under test.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { connectInProcessEmulator, loadInProcessWorker } from "@/tools/ide/__tests__/helpers/in-process-emulator";
import type { EmulatorSession } from "@/tools/ide/lib/emulator-session";
import { createKeyboardHandler } from "@/tools/ide/lib/keyboard-handler";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";

const machine = (id: string) => readFileSync(path.join(process.cwd(), `src/tools/ide/lib/machines/${id}.json`), "utf8");

let session: EmulatorSession;
let disconnect: () => void;

beforeAll(loadInProcessWorker);

beforeEach(() => {
  jest.spyOn(console, "error").mockImplementation(() => undefined);
  ({ session, disconnect } = connectInProcessEmulator());
});

afterEach(() => {
  disconnect();
  jest.restoreAllMocks();
});

const read = async (address: number, space?: "io") => {
  const answer = await session.request({ type: "readMemory", address, length: 1, space });
  return answer.type === "memoryData" ? new Uint8Array(answer.data)[0]! : -1;
};
const write = (address: number, value: number, space?: "io") => session.send({ type: "writeMemory", address, data: [value], space });
const press = (code: number) => session.send({ type: "keyDown", key: "", code });
const release = (code: number) => session.send({ type: "keyUp", key: "", code });
const registers = () => {
  session.send({ type: "refreshDebugInfo" });
  return useEmulatorStore.getState().cpuState as { pc: number; sp: number };
};

describe("the KIM-1's keypad", () => {
  // The 6530-002 at $1740: PB1-PB4 go to a 74145 whose outputs 0-2 select a
  // keypad row; PA0-PA6 read the row, low for a pressed key.
  const SAD = 0x1740;
  const PADD = 0x1741;
  const SBD = 0x1742;
  const PBDD = 0x1743;

  /** The monitor's GETKEY, one row of it. */
  const scan = async (row: number) => {
    write(PBDD, 0x1e);
    write(PADD, 0x00);
    write(SBD, row << 1);
    return read(SAD);
  };

  // Code as the keypad sends it → [row, the bit it pulls low].
  const KEYS: [string, number, number, number][] = [
    ["0", 0x00, 0, 0x40], ["1", 0x01, 0, 0x20], ["2", 0x02, 0, 0x10], ["3", 0x03, 0, 0x08], ["4", 0x04, 0, 0x04], ["5", 0x05, 0, 0x02], ["6", 0x06, 0, 0x01],
    ["7", 0x07, 1, 0x40], ["8", 0x08, 1, 0x20], ["9", 0x09, 1, 0x10], ["A", 0x0a, 1, 0x08], ["B", 0x0b, 1, 0x04], ["C", 0x0c, 1, 0x02], ["D", 0x0d, 1, 0x01],
    ["E", 0x0e, 2, 0x40], ["F", 0x0f, 2, 0x20], ["AD", 0x10, 2, 0x10], ["DA", 0x11, 2, 0x08], ["+", 0x12, 2, 0x04], ["GO", 0x13, 2, 0x02], ["PC", 0x14, 2, 0x01],
  ];

  beforeEach(() => session.loadMachine(machine("kim1")));

  it("reads every line high with no key down, the TTY row included", async () => {
    // Row 3 is where the monitor looks for the TTY jumper: low there, and it stops reading the keypad at all.
    expect([await scan(0), await scan(1), await scan(2), await scan(3)]).toEqual([0xff, 0xff, 0xff, 0xff]);
  });

  it.each(KEYS)("shows %s in its row and in no other", async (_name, code, row, bit) => {
    press(code);

    for (const scanned of [0, 1, 2]) expect([scanned, await scan(scanned)]).toEqual([scanned, scanned === row ? 0xff & ~bit : 0xff]);

    release(code);
    expect(await scan(row)).toBe(0xff);
  });

  it("selects no row for the six values that light a digit instead", async () => {
    press(0x00);

    // 74145 outputs 4 to 9 are the LEDs.
    for (const digit of [4, 5, 6, 7, 8, 9]) expect([digit, await scan(digit)]).toEqual([digit, 0xff]);
  });

  it("resets the CPU on RS, which is on the reset line and not in the matrix", async () => {
    session.loadProgram(new Uint8Array([0xea, 0xea]), 0x0200);
    const vector = (await read(0xfffc)) | ((await read(0xfffd)) << 8);

    press(0x15);

    expect(registers().pc).toBe(vector);
    expect([await scan(0), await scan(1), await scan(2)]).toEqual([0xff, 0xff, 0xff]);
  });

  it("interrupts on ST, which is on NMI", async () => {
    session.loadProgram(new Uint8Array([0xea, 0xea]), 0x0200);
    const before = registers();
    const vector = (await read(0xfffa)) | ((await read(0xfffb)) << 8);

    press(0x16);

    // The return address and the flags went on the stack.
    expect(registers()).toMatchObject({ pc: vector, sp: (before.sp - 3) & 0xff });
  });
});

describe("the MPF-1's keypad", () => {
  // The 8255 at I/O ports 00-03: port C's low six lines scan, low to select;
  // port A reads a selected line's keys on bits 0-5, low for a pressed key.
  // Bit 6 is USER KEY, outside the matrix, and bit 7 the tape input.
  const KIN = 0x00;
  const DIGIT = 0x02;
  const P8255 = 0x03;

  /** The monitor's scan, one line of it; `lines` are the scan lines held low. */
  const scan = async (...lines: number[]) => {
    write(P8255, 0x90, "io"); // port A in, B and C out
    write(DIGIT, lines.reduce((value, line) => value & ~(1 << line), 0xff), "io");
    return read(KIN, "io");
  };

  // Code as the keypad sends it → [scan line, the bit it pulls low].
  const KEYS: [string, number, number, number][] = [
    ["3", 0x03, 0, 0x01], ["7", 0x07, 0, 0x02], ["B", 0x0b, 0, 0x04], ["F", 0x0f, 0, 0x08],
    ["2", 0x02, 1, 0x01], ["6", 0x06, 1, 0x02], ["A", 0x0a, 1, 0x04], ["E", 0x0e, 1, 0x08],
    ["1", 0x01, 2, 0x01], ["5", 0x05, 2, 0x02], ["9", 0x09, 2, 0x04], ["D", 0x0d, 2, 0x08], ["STEP", 0x14, 2, 0x10], ["TAPE RD", 0x11, 2, 0x20],
    ["0", 0x00, 3, 0x01], ["4", 0x04, 3, 0x02], ["8", 0x08, 3, 0x04], ["C", 0x0c, 3, 0x08], ["GO", 0x15, 3, 0x10], ["TAPE WR", 0x13, 3, 0x20],
    ["CBR", 0x1c, 4, 0x01], ["PC", 0x1a, 4, 0x02], ["REG", 0x1b, 4, 0x04], ["ADDR", 0x18, 4, 0x08], ["DEL", 0x1f, 4, 0x10], ["RELA", 0x21, 4, 0x20],
    ["SBR", 0x1d, 5, 0x01], ["-", 0x16, 5, 0x02], ["DATA", 0x19, 5, 0x04], ["+", 0x17, 5, 0x08], ["INS", 0x1e, 5, 0x10], ["MOVE", 0x20, 5, 0x20],
  ];

  beforeEach(() => session.loadMachine(machine("mpf1")));

  it("reads every key line high with no key down, and no tape", async () => {
    expect([await scan(0), await scan(1), await scan(2), await scan(3), await scan(4), await scan(5)]).toEqual([0x7f, 0x7f, 0x7f, 0x7f, 0x7f, 0x7f]);
  });

  it.each(KEYS)("shows %s on its scan line and on no other", async (_name, code, line, bit) => {
    press(code);

    for (const scanned of [0, 1, 2, 3, 4, 5]) expect([scanned, await scan(scanned)]).toEqual([scanned, scanned === line ? 0x7f & ~bit : 0x7f]);

    release(code);
    expect(await scan(line)).toBe(0x7f);
  });

  it("shows a key with every line low, which is how the monitor asks whether any is down", async () => {
    press(0x00);
    press(0x0f);

    expect(await scan(0, 1, 2, 3, 4, 5)).toBe(0x7f & ~0x01 & ~0x08);
    expect(await scan()).toBe(0x7f);
  });

  it("shows USER KEY on bit 6 whatever is scanned", async () => {
    press(0x12);

    expect([await scan(), await scan(0), await scan(5)]).toEqual([0x3f, 0x3f, 0x3f]);
  });

  it("interrupts on MONI, which is on NMI", async () => {
    session.loadProgram(new Uint8Array([0x00, 0x00]), 0x1800);
    const before = registers();

    press(0x10);

    expect(registers()).toMatchObject({ pc: 0x0066, sp: (before.sp - 2) & 0xffff });
  });

  it("resets the CPU on RS", async () => {
    session.loadProgram(new Uint8Array([0x00, 0x00]), 0x1800);
    expect(registers().pc).toBe(0x1800);

    press(0x22);

    expect(registers().pc).toBe(0x0000);
  });
});

describe("the ET-3400's keypad", () => {
  // No port chip: three buffers put the keys on the data bus for a read at
  // $C0xx, one for each of address lines A0-A2 that is low. The monitor reads
  // $C006, $C005 and $C003 for one column each.
  const COLUMN = [0xc006, 0xc005, 0xc003];

  // Code as the keypad sends it → [column, the bit it pulls low].
  const KEYS: [string, number, number, number][] = [
    ["D", 0x0d, 0, 0x01], ["A", 0x0a, 0, 0x02], ["7", 0x07, 0, 0x04], ["4", 0x04, 0, 0x08], ["1", 0x01, 0, 0x10], ["0", 0x00, 0, 0x20],
    ["E", 0x0e, 1, 0x01], ["B", 0x0b, 1, 0x02], ["8", 0x08, 1, 0x04], ["5", 0x05, 1, 0x08], ["2", 0x02, 1, 0x10],
    ["F", 0x0f, 2, 0x01], ["C", 0x0c, 2, 0x02], ["9", 0x09, 2, 0x04], ["6", 0x06, 2, 0x08], ["3", 0x03, 2, 0x10],
  ];

  beforeEach(() => session.loadMachine(machine("et3400")));

  it("reads every line high with no key down", async () => {
    expect([await read(COLUMN[0]!), await read(COLUMN[1]!), await read(COLUMN[2]!), await read(0xc000)]).toEqual([0xff, 0xff, 0xff, 0xff]);
  });

  it.each(KEYS)("shows %s in its column and in no other", async (_name, code, column, bit) => {
    press(code);

    for (const scanned of [0, 1, 2]) expect([scanned, await read(COLUMN[scanned]!)]).toEqual([scanned, scanned === column ? 0xff & ~bit : 0xff]);

    release(code);
    expect(await read(COLUMN[column]!)).toBe(0xff);
  });

  it("shows any key at $C000, which enables all three columns, and none at $C007, which enables none", async () => {
    press(0x0d);
    press(0x03);

    expect(await read(0xc000)).toBe(0xff & ~0x01 & ~0x10);
    expect(await read(0xc007)).toBe(0xff);
    // Only A0-A2 are decoded inside the page.
    expect(await read(0xc0fe)).toBe(0xff & ~0x01);
  });

  it("resets the CPU on RESET, the seventeenth key, which is not in the matrix", async () => {
    session.loadProgram(new Uint8Array([0x01, 0x01]), 0x0010);
    expect(registers().pc).toBe(0x0010);
    const vector = ((await read(0xfffe)) << 8) | (await read(0xffff));

    press(0x10);

    expect(registers().pc).toBe(vector);
  });
});

describe("the C64's keyboard", () => {
  // CIA 1: the KERNAL drives one line of port A low and reads port B, where
  // a pressed key on that line is a low bit. A key's number in the KERNAL's
  // table is its port A line times eight plus its port B bit.
  const PRA = 0xdc00;
  const PRB = 0xdc01;
  const DDRA = 0xdc02;
  const DDRB = 0xdc03;

  /** The KERNAL's SCNKEY, one line of it; `lines` are the port A lines held low. */
  const scan = async (...lines: number[]) => {
    write(DDRA, 0xff);
    write(DDRB, 0x00);
    write(PRA, lines.reduce((value, line) => value & ~(1 << line), 0xff));
    return read(PRB);
  };

  /** A key pressed on the host, through the handler the page gives the machine. */
  const hostKey = (key: string) => {
    const handler = createKeyboardHandler((JSON.parse(machine("c64")) as MachineConfig).keyboard!);
    const event = { key, preventDefault() {} } as KeyboardEvent;
    return { down: () => handler.handleKeyDown(event, session), up: () => handler.handleKeyUp(event, session) };
  };

  // Host key → the KERNAL's number for the key it should be.
  const KEYS: [string, string, number][] = [
    ["A", "a", 10], ["RETURN", "Enter", 1], ["SPACE", " ", 60], ["Q", "q", 62], ["1", "1", 56], ["2", "2", 59], ["0", "0", 35],
    ["DEL", "Backspace", 0], ["CRSR DOWN", "ArrowDown", 7], ["left SHIFT", "Shift", 15], ["M", "m", 36], ["/", "/", 55], [";", ";", 50],
  ];

  beforeEach(() => session.loadMachine(machine("c64")));

  it("reads every line high with no key down", async () => {
    for (const line of [0, 1, 2, 3, 4, 5, 6, 7]) expect([line, await scan(line)]).toEqual([line, 0xff]);
  });

  it.each(KEYS)("puts %s where the KERNAL looks for it", async (_name, key, number) => {
    const [line, bit] = [number >> 3, number & 7];
    const pressed = hostKey(key);

    expect(pressed.down()).toBe(true);

    for (const scanned of [0, 1, 2, 3, 4, 5, 6, 7]) expect([scanned, await scan(scanned)]).toEqual([scanned, scanned === line ? 0xff & ~(1 << bit) : 0xff]);

    pressed.up();
    expect(await scan(line)).toBe(0xff);
  });

  it("shows a key with every line low, which is how the KERNAL asks whether any is down", async () => {
    hostKey("a").down();

    expect(await scan(0, 1, 2, 3, 4, 5, 6, 7)).toBe(0xff & ~0x04);
    expect(await scan()).toBe(0xff);
  });

  it("selects nothing through a port A line that is an input", async () => {
    hostKey("a").down();
    write(DDRA, 0x00);
    write(DDRB, 0x00);
    write(PRA, 0x00);

    expect(await read(PRB)).toBe(0xff);
  });
});
