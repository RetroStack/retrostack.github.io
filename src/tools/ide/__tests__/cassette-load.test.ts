/**
 * Loading a tape into a machine's deck, through the real worker in this
 * thread: which reader a file is given to.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { connectInProcessEmulator, loadInProcessWorker } from "@/tools/ide/__tests__/helpers/in-process-emulator";
import type { EmulatorSession } from "@/tools/ide/lib/emulator-session";
import { useCassetteStore } from "@/tools/ide/store/cassette-store";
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

describe("a tape loaded into the TRS-80's deck", () => {
  it("is read as a TRS-80 tape when it is a TRS-80 .cas file, whatever else uses that extension", () => {
    // Atari and MSX tapes are .cas files too, and both say what they are in
    // their first bytes. A file that says nothing is the machine's own.
    session.loadCassette(SYSTEM_TAPE, "recording.cas");
    session.step();

    expect(errors()).toEqual([]);
    expect(useCassetteStore.getState()).toMatchObject({ mode: "playing" });
    expect(useCassetteStore.getState().length).toBeGreaterThan(0);
  });

  it("is still read by its own reader when its first bytes say what it is", () => {
    // An Atari tape opens with a FUJI chunk; this one holds nothing else, and its reader says so.
    const fuji = new Uint8Array([0x46, 0x55, 0x4a, 0x49, 0x00, 0x00, 0x00, 0x00]);

    session.loadCassette(fuji, "tape.cas");

    expect(errors()).toEqual([expect.stringContaining("CAS (Atari 8-bit / FUJI)")]);
  });
});
