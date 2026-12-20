/**
 * What a key press, the Reset button and Step Over do to a machine, through
 * the real worker in this thread.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { connectInProcessEmulator, loadInProcessWorker } from "@/tools/ide/__tests__/helpers/in-process-emulator";
import { getInstructionSize } from "@/tools/ide/lib/core/debugger/instruction-utils";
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

/** The registers as the worker reports them now, without running anything. */
const registers = () => {
  session.send({ type: "refreshDebugInfo" });
  return useEmulatorStore.getState().cpuState as { pc: number; sp: number };
};

const read = async (address: number, length: number) => {
  const answer = await session.request({ type: "readMemory", address, length });
  return answer.type === "memoryData" ? [...new Uint8Array(answer.data)] : [];
};

describe("a key pressed on the Apple I", () => {
  it("is latched for the monitor to read, and interrupts nothing", async () => {
    // The key went in, and then the CPU was sent through its NMI vector as well:
    // three bytes on the stack and the program counter somewhere else, for every key.
    session.loadMachine(machine("apple1"));
    session.loadProgram(new Uint8Array([0xea, 0xea]), 0x0300);
    const before = registers();

    session.send({ type: "keyDown", key: "A", code: 0xc1 });

    expect(registers()).toMatchObject({ pc: before.pc, sp: before.sp });
    // KBDCR: bit 7 says a key is waiting.
    expect((await read(0xd011, 1))[0]! & 0x80).toBe(0x80);
  });
});

describe("the Reset button", () => {
  it.each([
    ["altair8800", 0x0200],
    ["sdk85", 0x2000],
    ["et3400", 0x0100],
  ])("restarts the CPU of the %s, whose processor has no NMI to answer it with", async (id, loadAddress) => {
    session.loadMachine(machine(id));
    session.loadProgram(new Uint8Array([0x00, 0x00]), loadAddress);
    expect(registers().pc).toBe(loadAddress);

    // What the button sends for a machine that does not ask for a CPU reset by name.
    session.send({ type: "nmi" });

    // The 8080 and 8085 restart at zero; the 6800 at the address in its reset vector.
    const vector = await read(0xfffe, 2);
    expect(registers().pc).toBe(id === "et3400" ? (vector[0]! << 8) | vector[1]! : 0);
    expect(registers().pc).not.toBe(loadAddress);
  });
});

describe("Step Over on a 6502", () => {
  it("knows a JSR is three bytes", () => {
    const bus = { readByte: () => 0 };

    expect(getInstructionSize("m6502", 0x20, bus, 0)).toBe(3);
    expect(getInstructionSize("m6510", 0x20, bus, 0)).toBe(3);
    // And the rest of the table: one for each addressing form.
    expect([0xea, 0xa9, 0xa5, 0xad, 0xbd, 0x4c, 0x6c, 0x60, 0xd0].map((opcode) => getInstructionSize("m6502", opcode, bus, 0))).toEqual([1, 2, 2, 3, 3, 3, 3, 1, 2]);
  });

  it("stops after the call, on the instruction that follows it", () => {
    // JSR $0310 / NOP ... and at $0310: RTS. It waited for an address inside
    // the JSR's own operand and ran on for a hundred thousand instructions.
    session.loadMachine(machine("apple1"));
    session.loadProgram(new Uint8Array([0x60]), 0x0310);
    session.loadProgram(new Uint8Array([0x20, 0x10, 0x03, 0xea, 0xea]), 0x0300);

    session.stepOver();

    expect(useEmulatorStore.getState().cpuState).toMatchObject({ pc: 0x0303 });
  });
});
