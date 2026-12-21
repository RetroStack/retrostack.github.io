/**
 * A click changes the device's own state at once.
 *
 * A click's result went into the queue whole, state and outputs, and was
 * applied at the next loop. Until then the device still read as it was before
 * the click, so a second click on a paused circuit worked from the same old
 * state as the first: two switches of a DIP package clicked in a row left
 * only the second one on, and two clicks on one switch left it on.
 *
 * The state is the device's own business and is written when the click is
 * made. The outputs still go through the queue, since they reach other
 * devices, and a result due later keeps its state until it is due.
 */
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import type { DeviceId } from "@/tools/logic/lib/types";

function bench(type: string, config: Record<string, unknown> = {}) {
  const runtime = new LogicRuntime();
  const id = runtime.addDevice(type, config);
  const settle = () => {
    for (let i = 0; i < 4; i += 1) runtime.loop();
  };
  settle();
  const device = () => runtime.getDevice(id as DeviceId)!;
  return {
    runtime,
    id,
    settle,
    click: (target?: string) => runtime.triggerClick(id, target),
    state: (key: string) => device().context.state.get(key),
    out: (pin: string) => device().context.output.get(pin),
  };
}

describe("clicks on a paused circuit", () => {
  it("turns on two switches of a DIP package clicked one after the other", () => {
    const dip = bench("DIP_SWITCH", { switchCount: 4 });

    dip.click("sw0");
    dip.click("sw1");
    dip.settle();

    expect([dip.out("Q0"), dip.out("Q1"), dip.out("Q2"), dip.out("Q3")]).toEqual([true, true, false, false]);
  });

  it("turns a switch on and off again on two clicks", () => {
    const dip = bench("DIP_SWITCH", { switchCount: 4 });

    dip.click("sw0");
    dip.click("sw0");
    dip.settle();

    expect(dip.out("Q0")).toBe(false);
    expect(dip.state("sw0")).toBe(false);
  });

  it("presses and releases a push button on two clicks", () => {
    const button = bench("PUSH_BUTTON");

    button.click();
    button.click();
    button.settle();

    expect(button.state("pressed")).toBe(false);
  });

  it("brings a toggle back to where it was on two clicks", () => {
    const toggle = bench("VALUE_TOGGLE");
    const before = toggle.out("OUT");

    toggle.click();
    toggle.click();
    toggle.settle();

    expect(toggle.out("OUT")).toBe(before);
  });
});

describe("a click", () => {
  it("is in the device's state at once, and on its outputs once the circuit has moved", () => {
    const dip = bench("DIP_SWITCH", { switchCount: 4 });

    dip.click("sw2");

    expect(dip.state("sw2")).toBe(true);
    // The output reaches other devices, so it waits its turn in the queue.
    expect(dip.out("Q2")).toBe(false);
    dip.settle();
    expect(dip.out("Q2")).toBe(true);
  });

  it("does not hand the state to the queue a second time", () => {
    const dip = bench("DIP_SWITCH", { switchCount: 4 });

    dip.click("sw0");

    // What is queued is what still has to happen: the outputs.
    const queued = dip.runtime.getQueueDebugInfo().items.filter((item) => item.deviceId === dip.id);
    expect(queued.length).toBeGreaterThan(0);
    for (const item of queued) expect(item.state).toBeUndefined();
  });
});
