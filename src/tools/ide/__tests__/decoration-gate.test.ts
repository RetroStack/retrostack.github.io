/**
 * The editor rebuilds its decorations (breakpoint glyphs, PC line, inline register values)
 * from store subscriptions. The emulator store changes on every frame while running, and
 * none of those changes can alter what is drawn — the PC highlight only exists while
 * paused — so the gate must skip them and still catch every transition that matters.
 */
import { decorationsNeedUpdate } from "@/tools/ide/components/editor/decoration-gate";

const state = (runState: string, cpuState: object | null) => ({ runState, cpuState });

describe("decorationsNeedUpdate", () => {
  const a = { pc: 0x100 };
  const b = { pc: 0x101 };

  it("ignores frame updates while running", () => {
    expect(decorationsNeedUpdate(state("running", a), state("running", b))).toBe(false);
    expect(decorationsNeedUpdate(state("running", a), state("running", a))).toBe(false);
  });

  it("updates on every run-state transition", () => {
    expect(decorationsNeedUpdate(state("running", a), state("paused", a))).toBe(true);
    expect(decorationsNeedUpdate(state("paused", a), state("running", a))).toBe(true);
    expect(decorationsNeedUpdate(state("paused", a), state("stepping", a))).toBe(true);
  });

  it("updates on a CPU state change while paused or stopped, including register writes", () => {
    expect(decorationsNeedUpdate(state("paused", a), state("paused", b))).toBe(true);
    expect(decorationsNeedUpdate(state("paused", a), state("paused", { ...a }))).toBe(true);
    expect(decorationsNeedUpdate(state("stopped", null), state("stopped", a))).toBe(true);
  });

  it("stays quiet when nothing relevant changed", () => {
    expect(decorationsNeedUpdate(state("paused", a), state("paused", a))).toBe(false);
    expect(decorationsNeedUpdate(state("stopped", null), state("stopped", null))).toBe(false);
  });
});
