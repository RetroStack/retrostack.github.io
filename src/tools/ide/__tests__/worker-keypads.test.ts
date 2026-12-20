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
