/**
 * What a key press, the Reset button and Step Over do to a machine, through
 * the real worker in this thread.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { connectInProcessEmulator, loadInProcessWorker } from "@/tools/ide/__tests__/helpers/in-process-emulator";
import { isReturnInstruction } from "@/tools/ide/lib/core/debugger/instruction-utils";
import type { EmulatorSession } from "@/tools/ide/lib/emulator-session";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import { useToastStore } from "@/tools/ide/store/toast-store";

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

describe("Step Over on an 8080 and an 8085", () => {
  it.each([
    ["altair8800", 0x0200, 0xdd],
    ["altair8800", 0x0200, 0xed],
    ["altair8800", 0x0200, 0xfd],
    ["sdk85", 0x2000, 0xdd],
    ["sdk85", 0x2000, 0xed],
    ["sdk85", 0x2000, 0xfd],
  ])("steps over the undocumented call on the %s at %i, opcode %i", (id, base, opcode) => {
    // Both cores run DD, ED and FD as CALL. Step Over did not count them as
    // calls, so it took one step and stopped inside the routine.
    const routine = base + 0x10;
    session.loadMachine(machine(id));
    session.loadProgram(new Uint8Array([0xc9]), routine); // RET
    session.loadProgram(new Uint8Array([opcode, routine & 0xff, routine >> 8, 0x00, 0x00]), base);
    session.send({ type: "writeRegister", register: "sp", value: base + 0x80 });

    session.stepOver();

    expect(registers().pc).toBe(base + 3);
  });

  it("still steps over the documented call", () => {
    session.loadMachine(machine("altair8800"));
    session.loadProgram(new Uint8Array([0xc9]), 0x0210);
    session.loadProgram(new Uint8Array([0xcd, 0x10, 0x02, 0x00]), 0x0200);
    session.send({ type: "writeRegister", register: "sp", value: 0x0280 });

    session.stepOver();

    expect(registers().pc).toBe(0x0203);
  });
});

describe("Step Over and Step Out go by the stack and the return, not by an address", () => {
  // Z80 programs on the Model I, in RAM at 4000H, with the stack below 5000H.
  const MAIN = 0x4000;
  const ROUTINE = 0x4010;
  const place = (main: number[], routine: number[]) => {
    session.loadMachine(machine("trs80-model1"));
    session.loadProgram(new Uint8Array(routine), ROUTINE);
    session.loadProgram(new Uint8Array(main), MAIN);
    session.send({ type: "writeRegister", register: "sp", value: 0x5000 });
  };
  const CALL_ROUTINE = [0xcd, ROUTINE & 0xff, ROUTINE >> 8];
  const toasts = () => useToastStore.getState().toasts.map((toast) => toast.message);

  beforeEach(() => useToastStore.setState({ toasts: [] }));

  describe("Step Out", () => {
    it("runs to the return, not to the first thing taken off the stack", () => {
      // PUSH AF / POP AF / NOP / RET. It stopped as soon as the stack was
      // higher than where it began: after the POP, still inside the routine.
      place([...CALL_ROUTINE, 0x00], [0xf5, 0xf1, 0x00, 0xc9]);
      session.step(); // the CALL
      session.step(); // PUSH AF
      expect(registers().pc).toBe(ROUTINE + 1);

      session.stepOut();

      expect(registers()).toMatchObject({ pc: MAIN + 3, sp: 0x5000 });
    });

    it("goes past the return of a routine called on the way", () => {
      // CALL inner / RET, and inner is a RET of its own.
      place([...CALL_ROUTINE, 0x00], [0xcd, 0x20, 0x40, 0xc9]);
      session.loadProgram(new Uint8Array([0xc9]), 0x4020, false);
      session.step();
      expect(registers().pc).toBe(ROUTINE);

      session.stepOut();

      expect(registers()).toMatchObject({ pc: MAIN + 3, sp: 0x5000 });
    });

    it("goes past a conditional return that is not taken", () => {
      // XOR A / RET NZ / NOP / RET.
      place([...CALL_ROUTINE, 0x00], [0xaf, 0xc0, 0x00, 0xc9]);
      session.step();

      session.stepOut();

      expect(registers()).toMatchObject({ pc: MAIN + 3, sp: 0x5000 });
    });

    it("says so when the routine does not return", () => {
      // JR to itself.
      place([...CALL_ROUTINE, 0x00], [0x18, 0xfe]);
      session.step();

      session.stepOut();

      expect(toasts()).toEqual(["Step Out ran 1,000,000 instructions without reaching a return, and stopped there."]);
      expect(registers().pc).toBe(ROUTINE);
    });
  });

  describe("Step Over", () => {
    it("comes back from the call it is on, not from one made at the same place further in", () => {
      // DEC B / CALL NZ to itself / RET. The call at 4011H calls the routine
      // it is in, and the first return to 4014H is the innermost one's.
      place([...CALL_ROUTINE, 0x00], [0x05, 0xc4, ROUTINE & 0xff, ROUTINE >> 8, 0xc9]);
      session.send({ type: "writeRegister", register: "b", value: 3 });
      session.step(); // the CALL
      session.step(); // DEC B
      const before = registers();
      expect(before.pc).toBe(ROUTINE + 1);

      session.stepOver();

      expect(registers()).toMatchObject({ pc: ROUTINE + 4, sp: before.sp });
    });

    it("comes back from a routine that returns past data put after the call", () => {
      // EX (SP),HL / INC HL three times / EX (SP),HL / RET: three bytes of
      // data follow the call, and the routine returns to what is after them.
      place([...CALL_ROUTINE, 0x01, 0x02, 0x03, 0x00], [0xe3, 0x23, 0x23, 0x23, 0xe3, 0xc9]);

      session.stepOver();

      expect(registers()).toMatchObject({ pc: MAIN + 6, sp: 0x5000 });
      expect(toasts()).toEqual([]);
    });

    it("is one step on a conditional call that is not taken", () => {
      // XOR A / CALL NZ.
      place([0xaf, 0xc4, ROUTINE & 0xff, ROUTINE >> 8, 0x00], [0xc9]);
      session.step();

      session.stepOver();

      expect(registers()).toMatchObject({ pc: MAIN + 4, sp: 0x5000 });
    });

    it("says so when the routine does not return", () => {
      place([...CALL_ROUTINE, 0x00], [0x18, 0xfe]);

      session.stepOver();

      expect(toasts()).toEqual(["Step Over ran 100,000 instructions without coming back from the call, and stopped there."]);
    });
  });

  it("knows a return on each processor", () => {
    const at = (bytes: number[]) => ({ readByte: (address: number) => bytes[address] ?? 0 });
    const returns = (cpu: string, ...programs: number[][]) => programs.map((bytes) => isReturnInstruction(cpu, bytes[0]!, at(bytes), 0));

    // RET, RET NZ, RET C, RETI, RETN; and not CALL, JP or another ED instruction.
    expect(returns("z80", [0xc9], [0xc0], [0xd8], [0xed, 0x4d], [0xed, 0x45], [0xcd], [0xc3], [0xed, 0xb0])).toEqual([true, true, true, true, true, false, false, false]);
    expect(returns("i8080", [0xc9], [0xc0], [0xcd], [0xed, 0x4d])).toEqual([true, true, false, false]);
    expect(returns("i8085", [0xc9], [0xf8], [0xc3])).toEqual([true, true, false]);
    // RTS and RTI; not JSR.
    expect(returns("m6502", [0x60], [0x40], [0x20])).toEqual([true, true, false]);
    expect(returns("m6510", [0x60], [0x40], [0x4c])).toEqual([true, true, false]);
    expect(returns("m6800", [0x39], [0x3b], [0xbd])).toEqual([true, true, false]);
  });
});

describe("the stack the debugger shows", () => {
  /** The first bytes of the stack dump the worker sends with each step, top first. */
  const stack = (count: number) => useDebuggerStore.getState().stackData.slice(0, count);
  const asked = async (sp: number) => {
    const answer = await session.request({ type: "getStack", sp, count: 2 });
    return answer.type === "stackData" ? answer.entries : [];
  };

  it("starts at the return address on a 6502, whose pointer is a byte in page 1 and one below the top", async () => {
    // LDX #$F0 / TXS / JSR $0210. The dump started at the pointer's own value: $00EE, in the zero page.
    session.loadMachine(machine("kim1"));
    session.loadProgram(new Uint8Array([0xa2, 0xf0, 0x9a, 0x20, 0x10, 0x02]), 0x0200);

    session.step();
    session.step();
    session.step();

    expect(registers()).toMatchObject({ pc: 0x0210, sp: 0xee });
    // A JSR pushes the address of its own last byte: $0205, high byte first, so the low byte is on top.
    expect(stack(2)).toEqual([{ address: 0x01ef, value: 0x05 }, { address: 0x01f0, value: 0x02 }]);
    expect(await asked(0xee)).toEqual(stack(2));
  });

  it("stays in page 1 on a 6502 when the stack is nearly empty", async () => {
    session.loadMachine(machine("kim1"));
    session.loadProgram(new Uint8Array([0xa2, 0xfd, 0x9a, 0xea]), 0x0200);

    session.step();
    session.step();

    // Pointer $FD: two bytes on the stack, $01FE and $01FF, and then round to $0100 - not on into $0200, where the program is.
    expect(stack(3).map((entry) => entry.address)).toEqual([0x01fe, 0x01ff, 0x0100]);
  });

  it("starts at the return address on a 6800, whose pointer is one below the top", async () => {
    // LDS #$00F0 / JSR $0020, from $0010.
    session.loadMachine(machine("et3400"));
    session.loadProgram(new Uint8Array([0x8e, 0x00, 0xf0, 0xbd, 0x00, 0x20]), 0x0010);

    session.step();
    session.step();

    expect(registers()).toMatchObject({ pc: 0x0020, sp: 0x00ee });
    // The return address is $0016, high byte on top.
    expect(stack(2)).toEqual([{ address: 0x00ef, value: 0x00 }, { address: 0x00f0, value: 0x16 }]);
    expect(await asked(0x00ee)).toEqual(stack(2));
  });

  it("starts at the pointer on a Z80, where the pointer is the top", async () => {
    // LD SP,6000H / CALL 5010H, from 5000H.
    session.loadMachine(machine("trs80-model1"));
    session.loadProgram(new Uint8Array([0x31, 0x00, 0x60, 0xcd, 0x10, 0x50]), 0x5000);

    session.step();
    session.step();

    expect(registers()).toMatchObject({ pc: 0x5010, sp: 0x5ffe });
    expect(stack(2)).toEqual([{ address: 0x5ffe, value: 0x06 }, { address: 0x5fff, value: 0x50 }]);
    expect(await asked(0x5ffe)).toEqual(stack(2));
  });
});

describe("the C64's screen", () => {
  /** The frame the worker sends: what the screen is drawn from. */
  const frame = () => {
    session.send({ type: "refreshDebugInfo" });
    const { displayBuffer, cpuState } = useEmulatorStore.getState();
    return { screen: displayBuffer ?? new Uint8Array(0), border: cpuState.borderColor, background: cpuState.backgroundColor };
  };
  const poke = (address: number, ...data: number[]) => session.send({ type: "writeMemory", address, data });

  beforeEach(() => session.loadMachine(machine("c64")));

  it("is the thousand characters of screen memory, with the border and background the program set", () => {
    // No component of the C64 gave the worker a screen, so the frame was empty and the
    // page painted its default colours over nothing.
    poke(0x0400, 0x08, 0x05, 0x0c, 0x0c, 0x0f); // HELLO in screen codes
    poke(0x0400 + 999, 0x2a);
    poke(0xd020, 0x02);
    poke(0xd021, 0x00);

    const { screen, border, background } = frame();

    expect(screen).toHaveLength(1000);
    expect([...screen.subarray(0, 6)]).toEqual([0x08, 0x05, 0x0c, 0x0c, 0x0f, 0x00]);
    expect(screen[999]).toBe(0x2a);
    expect([border, background]).toEqual([2, 0]);
  });

  it("follows the screen to where $D018 puts it", () => {
    poke(0x0c00, 0x13);
    // Bits 4-7 are the screen's address in kilobytes: 3 is $0C00.
    poke(0xd018, 0x34);

    expect(frame().screen[0]).toBe(0x13);
  });

  it("starts in the colours a C64 starts in", () => {
    expect(frame()).toMatchObject({ border: 14, background: 6 });
  });
});
