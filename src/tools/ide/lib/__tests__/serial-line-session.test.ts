/**
 * The serial line as the page has it: the session, the stores its panels
 * read, and the real worker behind them.
 *
 * The printer is plugged in as the Peripherals menu plugs it in, and a key is
 * typed as the Terminal panel types it.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { connectInProcessEmulator, loadInProcessWorker } from "@/tools/ide/testing/in-process-emulator";
import type { EmulatorSession } from "@/tools/ide/lib/emulator-session";
import { addPeripheral } from "@/tools/ide/lib/peripherals";
import { usePrinterStore } from "@/tools/ide/store/printer-store";
import { useTerminalStore } from "@/tools/ide/store/terminal-store";

const machine = (id: string) => readFileSync(path.join(process.cwd(), `src/tools/ide/lib/machines/${id}.json`), "utf8");

let session: EmulatorSession;
let disconnect: () => void;

beforeAll(loadInProcessWorker);

beforeEach(() => {
  jest.spyOn(console, "error").mockImplementation(() => undefined);
  ({ session, disconnect } = connectInProcessEmulator());
  usePrinterStore.getState().clear();
  useTerminalStore.getState().resetTerminal();
});

afterEach(() => {
  disconnect();
  jest.restoreAllMocks();
});

const peekIo = async (port: number) => {
  const answer = await session.request({ type: "readMemory", address: port, length: 1, space: "io" });
  return answer.type === "memoryData" ? new Uint8Array(answer.data)[0]! : -1;
};

it("prints what the TRS-80 sends from its RS-232 on the Epson plugged into it, and shows it on the terminal", () => {
  session.send({ type: "loadMachine", configJson: machine("trs80-model1-ei") });
  expect(addPeripheral(session.send, "epson-mx80")).toBe(true);
  // LD A,'H' / OUT (0E8h),A / JR $
  session.send({ type: "writeMemory", address: 0x4000, data: [0x3e, 0x48, 0xd3, 0xe8, 0x18, 0xfe] });
  session.send({ type: "writeRegister", register: "pc", value: 0x4000 });

  session.send({ type: "start" });
  session.send({ type: "pause" });

  expect(usePrinterStore.getState().text).toBe("H");
  expect(useTerminalStore.getState().terminal.getScreen()[0]!.trimEnd()).toBe("H");
});

it("brings a key typed in the Terminal panel in at the RS-232 board", async () => {
  session.send({ type: "loadMachine", configJson: machine("trs80-model1-ei") });
  expect(await peekIo(0xe9) & 0x01).toBe(0);

  // The panel's own way out: the store's sendInput, which the session wires.
  useTerminalStore.getState().sendInput!(0x41);

  expect(await peekIo(0xe9) & 0x01).toBe(0x01);
  expect(await peekIo(0xe8)).toBe(0x41);
});

it("answers a program that asks the terminal what it is, back down the line it asked on", async () => {
  session.send({ type: "loadMachine", configJson: machine("trs80-model1-ei") });
  // LD A,1BH / OUT (0E8h),A / LD A,'Z' / OUT (0E8h),A / JR $: ESC Z, Identify, out of the RS-232.
  session.send({ type: "writeMemory", address: 0x4000, data: [0x3e, 0x1b, 0xd3, 0xe8, 0x3e, 0x5a, 0xd3, 0xe8, 0x18, 0xfe] });
  session.send({ type: "writeRegister", register: "pc", value: 0x4000 });

  session.send({ type: "start" });
  session.send({ type: "pause" });

  // ESC / K has come in at the board: the first byte of it waits at the data port.
  expect(await peekIo(0xe9) & 0x01).toBe(0x01);
  expect(await peekIo(0xe8)).toBe(0x1b);
});
