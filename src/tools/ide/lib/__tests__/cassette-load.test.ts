/**
 * Loading a tape into a machine's deck, through the real worker in this
 * thread: which reader a file is given to.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { connectInProcessEmulator, loadInProcessWorker } from "@/tools/ide/testing/in-process-emulator";
import type { EmulatorSession } from "@/tools/ide/lib/emulator-session";
import { useCassetteStore } from "@/tools/ide/store/cassette-store";
import { useDiskStore } from "@/tools/ide/store/disk-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import { useTerminalStore } from "@/tools/ide/store/terminal-store";
import { useToastStore } from "@/tools/ide/store/toast-store";

const trs80 = readFileSync(path.join(process.cwd(), "src/tools/ide/lib/machines/trs80-model1.json"), "utf8");

/** A Level II tape as a .cas file: 255 zero bytes, the sync byte, then a SYSTEM header and some data. */
const SYSTEM_TAPE = new Uint8Array([...new Array<number>(255).fill(0x00), 0xa5, 0x55, 0x54, 0x45, 0x53, 0x54, 0x20, 0x20, 0x3c, 0x02, 0x00, 0x70, 0xc9, 0x00, 0x39]);

let session: EmulatorSession;
let disconnect: () => void;

beforeAll(loadInProcessWorker);

beforeEach(() => {
  jest.spyOn(console, "error").mockImplementation(() => undefined);
  useToastStore.setState({ toasts: [] });
  ({ session, disconnect } = connectInProcessEmulator());
  session.loadMachine(trs80);
});

afterEach(() => {
  disconnect();
  jest.restoreAllMocks();
});

const errors = () => useToastStore.getState().toasts.filter((toast) => toast.type === "error").map((toast) => toast.message);
/** Put a tape in the machine's deck with nobody waiting on the answer: what the machine then says goes to the page at large. */
const load = (tape: Uint8Array, filename: string) => session.send({ type: "cassetteLoad", data: tape.slice().buffer, filename });

describe("a tape loaded into the TRS-80's deck", () => {
  it("is read as a TRS-80 tape when it is a TRS-80 .cas file, whatever else uses that extension", () => {
    // Atari and MSX tapes are .cas files too, and both say what they are in
    // their first bytes. A file that says nothing is the machine's own.
    load(SYSTEM_TAPE, "recording.cas");
    session.step();

    expect(errors()).toEqual([]);
    expect(useCassetteStore.getState()).toMatchObject({ mode: "playing" });
    expect(useCassetteStore.getState().length).toBeGreaterThan(0);
  });

  it("is still read by its own reader when its first bytes say what it is", () => {
    // An Atari tape opens with a FUJI chunk; this one holds nothing else, and its reader says so.
    const fuji = new Uint8Array([0x46, 0x55, 0x4a, 0x49, 0x00, 0x00, 0x00, 0x00]);

    load(fuji, "tape.cas");

    expect(errors()).toEqual([expect.stringContaining("CAS (Atari 8-bit / FUJI)")]);
  });
});

describe("switching to another machine", () => {
  const kim1 = readFileSync(path.join(process.cwd(), "src/tools/ide/lib/machines/kim1.json"), "utf8");
  const trs80Ei = readFileSync(path.join(process.cwd(), "src/tools/ide/lib/machines/trs80-model1-ei.json"), "utf8");

  it("tells the page whether the machine has a cassette interface and floppy drives", () => {
    // The Model I loaded before each test.
    expect(useEmulatorStore.getState()).toMatchObject({ hasCassette: true, hasDisk: false });

    session.loadMachine(trs80Ei);
    expect(useEmulatorStore.getState()).toMatchObject({ hasCassette: true, hasDisk: true });

    session.loadMachine(kim1);
    expect(useEmulatorStore.getState()).toMatchObject({ hasCassette: false, hasDisk: false });
  });

  it("leaves no tape in the deck, no disk in a drive and nothing on the terminal from the one before", () => {
    // The panels are fed by the machine, and a machine without a deck or a
    // drive feeds them nothing: after TRS-80 to KIM-1 the deck still said
    // Playing, with the old tape's name, and the drives stayed loaded with
    // Eject enabled.
    load(SYSTEM_TAPE, "recording.cas");
    session.step();
    useCassetteStore.getState().setFileName("recording.cas");
    useDiskStore.getState().setDrives([{ drive: 1, track: 17, loaded: true, active: false }]);
    useDiskStore.getState().setFileName(1, "dos.dsk");
    useTerminalStore.getState().appendOutput([0x48, 0x49]);
    expect(useCassetteStore.getState()).toMatchObject({ mode: "playing", fileName: "recording.cas" });
    expect(useTerminalStore.getState().cursorX).toBe(2);

    session.loadMachine(kim1);

    expect(useCassetteStore.getState()).toMatchObject({ mode: "idle", position: 0, length: 0, fileName: null, recordedData: null });
    expect(useDiskStore.getState().drives).toEqual([0, 1, 2, 3].map((drive) => ({ drive, track: 0, loaded: false, active: false, fileName: null })));
    expect(useTerminalStore.getState()).toMatchObject({ cursorX: 0, cursorY: 0 });
  });
});
