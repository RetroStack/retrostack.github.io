/**
 * How fast a throttled machine runs: at its clock, whatever the keyboard is
 * doing and whenever the timers fire.
 *
 * A key press runs the next frame at once, so that the machine sees the key
 * without waiting out the frame. The frame after it was then timed from that
 * early one: every key press bought a frame. A key held down repeats some
 * thirty times a second, and the machine ran half as fast again for as long
 * as it was held.
 *
 * Each frame was also timed from when the one before it began, not from
 * when it was due. A timer that fires late was never made up for, and one
 * whose delay is cut to whole milliseconds, as a timer's is, ran early every
 * time: sixteen milliseconds a frame where it is sixteen and two thirds.
 *
 * Measured here with the test's own clock: the cycles a machine runs in a
 * second of it.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { connectInProcessEmulator, loadInProcessWorker } from "@/tools/ide/__tests__/helpers/in-process-emulator";
import type { EmulatorSession } from "@/tools/ide/lib/emulator-session";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";

const json = (id: string) => readFileSync(path.join(process.cwd(), `src/tools/ide/lib/machines/${id}.json`), "utf8");

let session: EmulatorSession;
let disconnect: () => void;

beforeAll(loadInProcessWorker);

beforeEach(() => {
  jest.useFakeTimers();
  ({ session, disconnect } = connectInProcessEmulator());
});

afterEach(() => {
  session.send({ type: "pause" });
  disconnect();
  jest.useRealTimers();
});

/** The cycles the machine has run, as its last frame says. */
const cycles = () => useEmulatorStore.getState().totalCycles;

/**
 * A machine spinning in a loop of its own for `ms` of the clock, with a key
 * going down every `keyEvery` of them if that is given; how many cycles it
 * ran for each one its clock has in that time.
 */
function speed(id: string, loop: number[], at: number, ms: number, keyEvery?: number): number {
  const config = JSON.parse(json(id)) as MachineConfig;
  session.loadMachine(json(id));
  session.loadProgram(new Uint8Array(loop), at);
  session.send({ type: "start" });
  jest.advanceTimersByTime(100);
  const from = cycles();
  for (let elapsed = 0; elapsed < ms; ) {
    const step = Math.min(keyEvery ?? ms, ms - elapsed);
    jest.advanceTimersByTime(step);
    elapsed += step;
    // The same key again, as a keyboard's repeat sends it.
    if (keyEvery) session.send({ type: "keyDown", key: "a", code: 0x0101 });
  }
  return (cycles() - from) / (config.clockSpeedHz * (ms / 1000));
}

/** JR -2 on the Z80, and JMP to itself on the 6502. */
const MACHINES = [
  ["trs80-model1", [0x18, 0xfe], 0x4000],
  ["apple1", [0x4c, 0x00, 0x03], 0x0300],
] as const;

describe.each(MACHINES)("a throttled %s", (id, loop, at) => {
  it("runs at its clock over a second, to within a frame", () => {
    // Sixteen milliseconds a frame made 62.5 frames of a second's 60.
    expect(speed(id, [...loop], at, 1000)).toBeCloseTo(1, 1);
    expect(Math.abs(speed(id, [...loop], at, 3000) - 1)).toBeLessThan(0.01);
  });

  it("runs no faster with a key held down", () => {
    // A repeat every 33 ms: it ran close to half as fast again.
    expect(Math.abs(speed(id, [...loop], at, 3000, 33) - 1)).toBeLessThan(0.02);
  });

  it("runs no faster with keys coming as fast as they can be typed", () => {
    expect(Math.abs(speed(id, [...loop], at, 3000, 7) - 1)).toBeLessThan(0.02);
  });
});

describe("a key press", () => {
  it("still has a frame run at once, so the machine sees it without waiting one out", () => {
    session.loadMachine(json("trs80-model1"));
    session.loadProgram(new Uint8Array([0x18, 0xfe]), 0x4000);
    session.send({ type: "start" });
    jest.advanceTimersByTime(105);
    const before = cycles();

    session.send({ type: "keyDown", key: "a", code: 0x0101 });
    jest.advanceTimersByTime(1);

    expect(cycles()).toBeGreaterThan(before);
  });
});
