/**
 * The trainers' seven-segment displays, driven the way each machine's own
 * monitor drives them, and by the example each machine ships with.
 *
 * The wiring asserted here is each board's, as MAME's drivers and layouts
 * model it (kim1, mpf1, et3400, sdk85). None of it comes from the code under
 * test. A digit in the frame is its segments, a in bit 0 to g in bit 6, and
 * the leftmost digit is first.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { connectInProcessEmulator, loadInProcessWorker } from "@/tools/ide/__tests__/helpers/in-process-emulator";
import { assemble } from "@/tools/ide/lib/assembler-service";
import type { EmulatorSession } from "@/tools/ide/lib/emulator-session";
import { examplesFor } from "@/tools/ide/lib/examples";
import { keypadCode } from "@/tools/ide/lib/keypads";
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

const write = (address: number, value: number, space?: "io") => session.send({ type: "writeMemory", address, data: [value], space });

/** The digits in the frame the worker sends: what the display is drawn from. */
const digits = () => {
  session.send({ type: "refreshDebugInfo" });
  return useEmulatorStore.getState().cpuState.displayDigits as number[] | undefined;
};

/** Segments a-g of a hex digit, a in bit 0. */
const SEG = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f, 0x77, 0x7c, 0x39, 0x5e, 0x79, 0x71];

/** The machine's first example, built and loaded as Build does, then stepped. */
const runExample = (id: string, steps: number) => {
  const config = JSON.parse(machine(id)) as MachineConfig;
  const example = examplesFor(config, "assembly")[0]!;
  const built = assemble(example.source, config.defaultSyntax);
  expect(built.errors).toEqual([]);
  session.loadMachine(machine(id));
  session.loadSegments(built.segments);
  for (let i = 0; i < steps; i++) session.step();
};

describe("the KIM-1's display", () => {
  // The 6530-002 at $1740: port A's PA0-PA6 are segments a-g of whichever
  // digit the 74145 on PB1-PB4 selects: its outputs 4 to 9, left to right.
  const SAD = 0x1740;
  const PADD = 0x1741;
  const SBD = 0x1742;
  const PBDD = 0x1743;

  /** The monitor's SCANDS: one digit lit at a time, each for a moment. */
  const scan = (shown: number[]) => {
    write(PADD, 0x7f);
    write(PBDD, 0x1e);
    shown.forEach((segments, digit) => {
      write(SAD, 0x00);
      write(SBD, (4 + digit) << 1);
      write(SAD, segments);
    });
  };

  beforeEach(() => session.loadMachine(machine("kim1")));

  it("shows what the monitor scans onto it, every digit though only one is lit at a time", () => {
    // 0200 A9, as the monitor shows an address and its byte.
    const shown = [SEG[0]!, SEG[2]!, SEG[0]!, SEG[0]!, SEG[0xa]!, SEG[9]!];

    scan(shown);

    expect(digits()).toEqual(shown);
  });

  it("is dark before anything is written to it", () => {
    expect(digits()).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it("lights nothing through a port that is still an input", () => {
    // Port A's lines are inputs until the program says otherwise.
    write(PBDD, 0x1e);
    write(SBD, 4 << 1);
    write(SAD, 0x7f);

    expect(digits()).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it("lights nothing with a keypad row selected", () => {
    // Decoder outputs 0 to 3 are the keypad's rows and the TTY switch.
    write(PBDD, 0x1e);
    write(SBD, 2 << 1);
    write(PADD, 0x7f);
    write(SAD, 0x7f);

    expect(digits()).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it("lights up with the example the machine ships with", () => {
    runExample("kim1", 12);

    // The count starts at 0, on the rightmost digit.
    expect(digits()).toEqual([0, 0, 0, 0, 0, SEG[0]]);
  });
});

describe("the MPF-1's display", () => {
  // The 8255 at I/O ports 00-03: port B drives the segments and port C's low
  // six lines select the digits, high to light one, PC5 the leftmost. The
  // segments are not in order on port B: a is PB3, b PB4, c PB5, d PB7,
  // e PB0, f PB2, g PB1, and the point PB6.
  const SEG7 = 0x01;
  const DIGIT = 0x02;
  const P8255 = 0x03;

  /** Segments a-g as the frame has them → the byte the monitor's table holds for port B. */
  const onPortB = (segments: number) =>
    [3, 4, 5, 7, 0, 2, 1, 6].reduce((byte, portBit, segment) => (segments & (1 << segment) ? byte | (1 << portBit) : byte), 0);

  /** The monitor's SCAN1: from the rightmost digit to the leftmost, one lit at a time. */
  const scan = (shown: number[]) => {
    write(P8255, 0x90, "io"); // port A in, B and C out
    for (let line = 0; line < 6; line++) {
      write(DIGIT, 0x00, "io");
      write(SEG7, onPortB(shown[5 - line]!), "io");
      write(DIGIT, 1 << line, "io");
    }
  };

  beforeEach(() => session.loadMachine(machine("mpf1")));

  it("knows the monitor's own table: BDH on port B is a 0", () => {
    // The first entry of the monitor's segment table.
    expect(onPortB(SEG[0]!)).toBe(0xbd);
  });

  it("shows what the monitor scans onto it, the leftmost digit on PC5", () => {
    // 1800 3E, as the monitor shows an address and its byte.
    const shown = [SEG[1]!, SEG[8]!, SEG[0]!, SEG[0]!, SEG[3]!, SEG[0xe]!];

    scan(shown);

    expect(digits()).toEqual(shown);
  });

  it("is dark before anything is written to it, and while port B is still an input", () => {
    expect(digits()).toEqual([0, 0, 0, 0, 0, 0]);

    // After a reset every port of an 8255 is an input.
    write(SEG7, 0xff, "io");
    write(DIGIT, 0x3f, "io");
    expect(digits()).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it("lights up with the example the machine ships with", () => {
    runExample("mpf1", 12);

    // The count starts at 0, on the rightmost digit.
    expect(digits()).toEqual([0, 0, 0, 0, 0, SEG[0]]);
  });
});

describe("the MPF-1's memory", () => {
  // As the board has it, and as MAME's mpf1 driver maps it: the monitor's 4K
  // of ROM from 0000H and 2K of RAM at 1800H, where programs are keyed in and
  // the monitor keeps its stack. The map here was the MPF-1 Plus's, with ROM
  // all the way to 1FFFH: a program loaded at 1800H ran from a patch on that
  // ROM, and nothing it stored there, a variable or a return address, was kept.
  beforeEach(() => session.loadMachine(machine("mpf1")));

  const run = (program: number[], steps: number) => {
    session.loadProgram(new Uint8Array(program), 0x1800);
    for (let i = 0; i < steps; i++) session.step();
  };
  const pc = () => (useEmulatorStore.getState().cpuState as { pc: number }).pc;
  const read = async (address: number) => {
    const answer = await session.request({ type: "readMemory", address, length: 1 });
    return answer.type === "memoryData" ? new Uint8Array(answer.data)[0]! : -1;
  };

  it("keeps what a program stores where programs are loaded, to the top of the RAM", async () => {
    // LD A,5AH / LD (1900H),A / LD (1FFFH),A
    run([0x3e, 0x5a, 0x32, 0x00, 0x19, 0x32, 0xff, 0x1f], 3);

    expect([await read(0x1900), await read(0x1fff)]).toEqual([0x5a, 0x5a]);
  });

  it("comes back from a subroutine with the stack where the monitor puts it", () => {
    // LD SP,1F9FH / CALL 1808H / NOP / NOP / RET. The return address went into ROM, and RET went to 0000H.
    run([0x31, 0x9f, 0x1f, 0xcd, 0x08, 0x18, 0x00, 0x00, 0xc9], 3);

    expect(pc()).toBe(0x1806);
  });

  it("still has the monitor's ROM below it, which a program cannot write", async () => {
    const before = await read(0x0800);

    // LD A,5AH / LD (0800H),A
    run([0x3e, 0x5a, 0x32, 0x00, 0x08], 2);

    expect(await read(0x0800)).toBe(before);
  });

  it("has nothing between the ROM and the RAM", async () => {
    // LD A,5AH / LD (1000H),A / LD (17FFH),A
    run([0x3e, 0x5a, 0x32, 0x00, 0x10, 0x32, 0xff, 0x17], 3);

    expect([await read(0x1000), await read(0x17ff)]).toEqual([0xff, 0xff]);
  });
});

describe("the ET-3400's display", () => {
  // No port chip here either: every segment of every digit is a latch with an
  // address of its own, at $C1ds. d is the digit, 6 for the leftmost down to
  // 1; s is the segment: 6 is a, 5 b, 4 c, 3 d, 2 e, 1 f, 0 g and 7 the
  // point. Bit 0 of the byte written lights it.
  const latch = (digit: number, segment: number) => 0xc100 | (digit << 4) | [6, 5, 4, 3, 2, 1, 0, 7][segment]!;

  /** The monitor's OUTCH, more or less: every segment of a digit written in turn. */
  const show = (digit: number, segments: number) => {
    for (let segment = 0; segment < 8; segment++) write(latch(digit, segment), (segments >> segment) & 1);
  };

  beforeEach(() => session.loadMachine(machine("et3400")));

  it("shows what is written to its latches, digit 6 on the left", () => {
    // ACCA 3F., as the monitor shows a register.
    const shown = [SEG[0xa]!, SEG[0xc]!, SEG[0xc]!, SEG[0xa]!, SEG[3]!, SEG[0xf]! | 0x80];

    shown.forEach((segments, index) => show(6 - index, segments));

    expect(digits()).toEqual(shown);
  });

  it("is dark before anything is written to it", () => {
    expect(digits()).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it("takes bit 0 of what is written and nothing else of it", () => {
    write(latch(1, 0), 0xfe);
    expect(digits()).toEqual([0, 0, 0, 0, 0, 0]);

    write(latch(1, 0), 0x01);
    expect(digits()).toEqual([0, 0, 0, 0, 0, 0x01]);

    write(latch(1, 0), 0x00);
    expect(digits()).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it("decodes three address lines for the segment and three for the digit", () => {
    // A3 is not decoded: $C11E is $C116, segment a of digit 1.
    write(0xc11e, 1);
    expect(digits()).toEqual([0, 0, 0, 0, 0, 0x01]);

    // Digits 0 and 7 are outputs of the decoder with nothing on them.
    write(0xc106, 1);
    write(0xc176, 1);
    expect(digits()).toEqual([0, 0, 0, 0, 0, 0x01]);
  });

  it("lights up with the example the machine ships with", () => {
    runExample("et3400", 60);

    // The count starts at 0, on the rightmost digit.
    expect(digits()).toEqual([0, 0, 0, 0, 0, SEG[0]]);
  });
});

describe("the SDK-85", () => {
  // The 8279 is in memory: data at 1800H, commands and status at 1900H. Its
  // display RAM holds the six digits, the leftmost first, a segment lit by a
  // 0: a is bit 4, b 5, c 6, d 7, e 0, f 1, g 2 and the point 3.
  const DATA = 0x1800;
  const CONTROL = 0x1900;

  const read = async (address: number, space?: "io") => {
    const answer = await session.request({ type: "readMemory", address, length: 1, space });
    return answer.type === "memoryData" ? new Uint8Array(answer.data)[0]! : -1;
  };

  /** Segments a-g as the frame has them → the byte the monitor writes, which is its table's entry complemented. */
  const inDisplayRam = (segments: number) =>
    ~[4, 5, 6, 7, 0, 1, 2, 3].reduce((byte, ramBit, segment) => (segments & (1 << segment) ? byte | (1 << ramBit) : byte), 0) & 0xff;

  beforeEach(() => session.loadMachine(machine("sdk85")));

  describe("display", () => {
    it("knows the monitor's own table: F3H, complemented, is a 0", () => {
      expect(inDisplayRam(SEG[0]!)).toBe(~0xf3 & 0xff);
    });

    it("shows what the monitor writes into the 8279, the first digit on the left", () => {
      // 2000 3E, as the monitor shows an address and its byte.
      const shown = [SEG[2]!, SEG[0]!, SEG[0]!, SEG[0]!, SEG[3]!, SEG[0xe]!];

      write(CONTROL, 0x90); // write display RAM from address 0, moving on after each byte
      for (const segments of shown) write(DATA, inDisplayRam(segments));

      expect(digits()).toEqual(shown);
    });

    it("is dark before anything is written to it, and after a clear to ones", () => {
      expect(digits()).toEqual([0, 0, 0, 0, 0, 0]);

      write(CONTROL, 0x90);
      write(DATA, inDisplayRam(SEG[8]!));
      write(CONTROL, 0xdc); // clear the display to all ones: nothing lit, on this board
      expect(digits()).toEqual([0, 0, 0, 0, 0, 0]);
    });

    it("writes one digit by its address without moving the others", () => {
      write(CONTROL, 0x90);
      for (let i = 0; i < 6; i++) write(DATA, inDisplayRam(SEG[1]!));

      write(CONTROL, 0x84); // write display RAM at address 4, staying there
      write(DATA, inDisplayRam(SEG[7]!));
      write(DATA, inDisplayRam(SEG[9]!));

      expect(digits()).toEqual([SEG[1], SEG[1], SEG[1], SEG[1], SEG[9], SEG[1]]);
    });

    it("lights up with the example the machine ships with", () => {
      runExample("sdk85", 40);

      // H E L L O, and the last digit dark.
      expect(digits()).toEqual([0x76, 0x79, 0x38, 0x38, 0x3f, 0x00]);
    });
  });

  describe("memory and ports", () => {
    it("keeps a program where programs are loaded: the 8155's RAM is all of 2000H to 20FFH", async () => {
      // The 8155's six registers sat at 2000H-2005H, on top of the first bytes of every program.
      // The first byte is even, as MVI A is: the registers gave an odd one's successor back and looked like RAM.
      const program = Array.from({ length: 256 }, (_, i) => (i * 7 + 2) & 0xff);
      session.loadProgram(new Uint8Array(program), 0x2000);

      for (const offset of [0, 1, 5, 6, 255]) expect([offset, await read(0x2000 + offset)]).toEqual([offset, program[offset]]);
    });

    it("has the 8155's ports where the board has them, at I/O ports 20H to 25H", async () => {
      write(0x20, 0x01, "io"); // command: port A is an output
      write(0x21, 0x5a, "io");

      expect(await read(0x21, "io")).toBe(0x5a);
      // And they are not in memory.
      expect(await read(0x2001)).toBe(0x00);
    });

    it("leaves the I/O ports the 8279 never had alone", async () => {
      write(CONTROL, 0x90);
      write(0x00, inDisplayRam(SEG[8]!), "io");

      expect(digits()).toEqual([0, 0, 0, 0, 0, 0]);
    });
  });

  describe("keypad", () => {
    const press = (label: string) => session.send({ type: "keyDown", key: label, code: keypadCode("sdk85", label)! });

    // Label on the key → what the 8279 hands the monitor: the scan line times eight plus the return line.
    it.each([
      ["0", 0x00], ["7", 0x07], ["8", 0x08], ["F", 0x0f],
      ["EXEC", 0x10], ["NEXT", 0x11], ["GO", 0x12], ["SUBST", 0x13], ["EXAM", 0x14], ["SINGLE", 0x15],
    ])("hands the monitor %s as the key it is", async (label, code) => {
      // The monitor's read of the key, kept where the test can see it: LDA 1800H, STA 2080H.
      session.loadProgram(new Uint8Array([0x3a, 0x00, 0x18, 0x32, 0x80, 0x20]), 0x2000);
      press(label);

      // One key waiting, and it is this one. Looking at it in the memory view leaves it waiting.
      expect((await read(CONTROL)) & 0x07).toBe(1);
      expect(await read(DATA)).toBe(code);
      expect((await read(CONTROL)) & 0x07).toBe(1);

      session.step();
      session.step();

      // The program has it, and the queue is empty.
      expect(await read(0x2080)).toBe(code);
      expect((await read(CONTROL)) & 0x07).toBe(0);
    });

    it("resets the CPU on RESET, which is not a key of the 8279's", async () => {
      session.loadProgram(new Uint8Array([0x00, 0x00]), 0x2000);
      session.send({ type: "refreshDebugInfo" });
      expect((useEmulatorStore.getState().cpuState as { pc: number }).pc).toBe(0x2000);

      press("RESET");

      session.send({ type: "refreshDebugInfo" });
      expect((useEmulatorStore.getState().cpuState as { pc: number }).pc).toBe(0x0000);
      expect((await read(CONTROL)) & 0x07).toBe(0);
    });
  });
});
