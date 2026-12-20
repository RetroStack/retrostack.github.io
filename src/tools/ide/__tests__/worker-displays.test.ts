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
