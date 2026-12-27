/**
 * A breakpoint that logs instead of stopping, through the real worker in this
 * thread: what its message says of the expression it was given.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { connectInProcessEmulator, loadInProcessWorker } from "@/tools/ide/testing/in-process-emulator";
import type { EmulatorSession } from "@/tools/ide/lib/emulator-session";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";

const apple1 = readFileSync(path.join(process.cwd(), "src/tools/ide/lib/machines/apple1.json"), "utf8");

let session: EmulatorSession;
let disconnect: () => void;

beforeAll(loadInProcessWorker);

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(console, "error").mockImplementation(() => undefined);
  useDebuggerStore.setState({ executionLog: [] });
  ({ session, disconnect } = connectInProcessEmulator());
});

afterEach(() => {
  session.send({ type: "pause" });
  disconnect();
  jest.restoreAllMocks();
  jest.useRealTimers();
});

it("prints a 6502's stack pointer as the byte it is, and what it points at in the stack page", () => {
  // The log's expression was evaluated without being told which processor it
  // was for, so SP came out as a word, 00FD, where the Watch panel shows FD.
  session.loadMachine(apple1);
  // LDX #$FD / TXS / LDA #$5A / STA $01FD / NOP / JMP to the NOP
  session.loadSegments([{ address: 0x0300, bytes: Uint8Array.of(0xa2, 0xfd, 0x9a, 0xa9, 0x5a, 0x8d, 0xfd, 0x01, 0xea, 0x4c, 0x08, 0x03) }]);
  session.send({ type: "writeRegister", register: "pc", value: 0x0300 });
  session.send({
    type: "setBreakpoints",
    breakpoints: [
      { address: 0x0308, action: "log", logExpression: "SP" },
      { address: 0x0309, action: "log", logExpression: "(SP)" },
    ],
  });

  session.send({ type: "start" });
  jest.advanceTimersByTime(300);
  session.send({ type: "pause" });

  const logged = new Set(useDebuggerStore.getState().executionLog.filter((entry) => entry.mnemonic === "LOG").map((entry) => entry.operands));
  expect([...logged].sort()).toEqual(["BP@0308: SP=FD", "BP@0309: (SP)=5A"]);
});

/*
 * A breakpoint's condition was evaluated without the processor's type, so a
 * name that is one processor's only, the 6502's S, was unknown there, and the
 * breakpoint went by without a word.
 */
describe("a breakpoint whose condition names the 6502's S", () => {
  /** LDX #$80 / TXS / NOP / JMP to itself, at $0300: S is $80 from the NOP on. */
  const PROGRAM = [0xa2, 0x80, 0x9a, 0xea, 0x4c, 0x04, 0x03];
  const NOP = 0x0303;

  function run(condition: string) {
    session.send({ type: "loadMachine", configJson: apple1 });
    session.send({ type: "writeMemory", address: 0x0300, data: PROGRAM });
    session.send({ type: "writeRegister", register: "pc", value: 0x0300 });
    session.send({ type: "setBreakpoints", breakpoints: [{ address: NOP, condition }] });
    session.send({ type: "start" });
    return useEmulatorStore.getState();
  }

  it("stops where the condition holds", () => {
    const state = run("S == $80");

    expect(state.runState).toBe("paused");
    expect((state.cpuState as { pc: number }).pc).toBe(NOP);
  });

  it("runs on where it does not", () => {
    expect(run("S < $80").runState).toBe("running");
  });
});
