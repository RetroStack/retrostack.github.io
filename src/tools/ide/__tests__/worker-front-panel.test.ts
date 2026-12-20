/**
 * The Altair 8800's and the IMSAI 8080's front panels, through the real
 * worker in this thread.
 *
 * What the panel does is the machine's: EXAMINE puts the address on the
 * switches into the program counter and shows the byte there, DEPOSIT stores
 * the right-hand eight switches at it, the NEXT forms move on one first, and
 * a program reads the left-hand eight at port FF. A stopped 8080 sits in an
 * instruction fetch, so its lamps show the program counter, the byte there
 * and the fetch's status: MEMR, M1 and WO.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { connectInProcessEmulator, loadInProcessWorker } from "@/tools/ide/__tests__/helpers/in-process-emulator";
import { assemble } from "@/tools/ide/lib/assembler-service";
import { FRONT_PANEL_STATUS_LAMPS, type FrontPanelAction } from "@/tools/ide/lib/core/emulator/components/generic/front-panel";
import type { EmulatorSession } from "@/tools/ide/lib/emulator-session";
import { examplesFor } from "@/tools/ide/lib/examples";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";

const machine = (id: string) => readFileSync(path.join(process.cwd(), `src/tools/ide/lib/machines/${id}.json`), "utf8");

let session: EmulatorSession;
let disconnect: () => void;

beforeAll(loadInProcessWorker);

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(console, "error").mockImplementation(() => undefined);
  ({ session, disconnect } = connectInProcessEmulator());
});

afterEach(() => {
  session.send({ type: "pause" });
  disconnect();
  jest.restoreAllMocks();
  jest.useRealTimers();
});

const panel = (action: "switches" | FrontPanelAction, value?: number) => session.send({ type: "frontPanel", action, value });

/** The lamps as the last frame has them, the status lamps by the names on the panel. */
const lampsNow = () => {
  const state = useEmulatorStore.getState().cpuState as { pc: number; addressBus?: number; dataBus?: number; statusLeds?: number; panelSwitches?: number };
  return {
    address: state.addressBus,
    data: state.dataBus,
    status: FRONT_PANEL_STATUS_LAMPS.filter((_, bit) => (state.statusLeds ?? 0) & (1 << bit)),
    switches: state.panelSwitches,
    pc: state.pc,
  };
};
const lamps = () => {
  session.send({ type: "refreshDebugInfo" });
  return lampsNow();
};

const read = async (address: number, length = 1, space?: "io") => {
  const answer = await session.request({ type: "readMemory", address, length, space });
  return answer.type === "memoryData" ? [...new Uint8Array(answer.data)] : [];
};

/** Toggle bytes in from `address`, as it is done on the panel: EXAMINE, DEPOSIT, then DEPOSIT NEXT for each further byte. */
const toggleIn = (address: number, bytes: number[]) => {
  panel("switches", address);
  panel("examine");
  bytes.forEach((byte, index) => {
    panel("switches", byte);
    panel(index === 0 ? "deposit" : "depositNext");
  });
  // And back to where it starts, as one does before RUN.
  panel("switches", address);
  panel("examine");
};

/** RUN, and long enough for the machine to get somewhere. */
const run = () => {
  session.send({ type: "start" });
  // The page takes the registers and lamps from a frame five times a second while the machine runs.
  jest.advanceTimersByTime(300);
};

describe.each(["altair8800", "imsai8080"])("the front panel of the %s", (id) => {
  beforeEach(() => session.loadMachine(machine(id)));

  it("shows a stopped machine where it stands: the program counter, the byte there, and a fetch", () => {
    session.loadProgram(new Uint8Array([0x3e, 0x55]), 0x0000);

    expect(lamps()).toMatchObject({ address: 0x0000, data: 0x3e, status: ["MEMR", "M1", "WO"] });
  });

  it("examines the address on the switches, and the one after it", async () => {
    session.send({ type: "writeMemory", address: 0x0100, data: [0x12, 0x34] });

    panel("switches", 0x0100);
    panel("examine");
    expect(lamps()).toMatchObject({ address: 0x0100, data: 0x12, pc: 0x0100, switches: 0x0100 });

    panel("examineNext");
    expect(lamps()).toMatchObject({ address: 0x0101, data: 0x34, pc: 0x0101 });
  });

  it("deposits the right-hand eight switches where it stands, and with NEXT one further on", async () => {
    panel("switches", 0x0200);
    panel("examine");

    panel("switches", 0xab3e); // only the low eight are data
    panel("deposit");
    expect(lamps()).toMatchObject({ address: 0x0200, data: 0x3e });

    panel("switches", 0x0042);
    panel("depositNext");
    expect(lamps()).toMatchObject({ address: 0x0201, data: 0x42 });

    expect(await read(0x0200, 2)).toEqual([0x3e, 0x42]);
  });

  it("hands a program the left-hand eight switches at port FF", async () => {
    panel("switches", 0xa5c3);

    expect(await read(0xff, 1, "io")).toEqual([0xa5]);
  });

  it("runs what was toggled in, and holds on its lamps what the program last put out at port FF", () => {
    // MVI A,55H / OUT 0FFH / JMP 0002H
    toggleIn(0x0000, [0x3e, 0x55, 0xd3, 0xff, 0xc3, 0x02, 0x00]);

    run();

    // An output cycle: the port's number on both halves of the address bus, the byte on the data bus.
    expect(lampsNow()).toMatchObject({ address: 0xffff, data: 0x55, status: ["OUT"] });

    session.send({ type: "pause" });
    const stopped = lamps();
    expect(stopped.status).toEqual(["MEMR", "M1", "WO"]);
    expect(stopped.address).toBe(stopped.pc);
  });

  it("leaves a running machine alone on EXAMINE and DEPOSIT, as the board does, and still moves its switches", async () => {
    toggleIn(0x0000, [0xc3, 0x00, 0x00]); // JMP 0000H
    run();

    panel("switches", 0x12ff);
    panel("examine");
    panel("deposit");
    session.send({ type: "pause" });

    expect(lamps()).toMatchObject({ pc: 0x0000, switches: 0x12ff });
    expect(await read(0x0000, 3)).toEqual([0xc3, 0x00, 0x00]);
    expect(await read(0x12ff)).toEqual([0x00]);
  });

  it("shows a halt as one", () => {
    toggleIn(0x0000, [0x76]); // HLT

    session.step();

    expect(lamps().status).toEqual(["MEMR", "HLTA", "WO"]);
  });

  it("lights its lamps with the example the machine ships with", () => {
    const config = JSON.parse(machine(id)) as MachineConfig;
    const built = assemble(examplesFor(config, "assembly")[0]!.source, config.defaultSyntax);
    expect(built.errors).toEqual([]);
    session.loadSegments(built.segments);

    run();

    // One lamp lit, at the right-hand end of the row to begin with.
    expect(lampsNow()).toMatchObject({ data: 1, status: ["OUT"] });

    // And slowly enough to watch: a second later it is a few lamps along, not back where it began.
    jest.advanceTimersByTime(1000);
    expect([2, 4, 8, 16, 32, 64, 128]).toContain(lampsNow().data);
  });
});
