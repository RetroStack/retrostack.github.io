/**
 * What a bus pin reads when nothing drives it, and what a splitter hands on.
 *
 * A bus pin with nothing on it is a bus of High-Z lines: that is what a new
 * device and a reset circuit hold. A bus pin that lost its last wire held a
 * bare High-Z instead, one value where there had been one a line, so the
 * same pin read differently after a wire was taken away than after a reset.
 *
 * And a splitter gave each output `line ?? null`, which turns an Invalid
 * line (two drivers that disagree, somewhere up the bus) into High-Z: the
 * conflict stopped at the splitter and everything after it saw a floating
 * line.
 */
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import type { DeviceId } from "@/tools/logic/lib/types";

function settle(runtime: LogicRuntime): void {
  for (let i = 0; i < 6; i += 1) runtime.loop();
}

/** A two-line maker into a two-line splitter. */
function makerToSplitter() {
  const runtime = new LogicRuntime();
  const maker = runtime.addDevice("BUS_MAKER", { busWidth: 2, signalNames: ["D0", "D1"] });
  const splitter = runtime.addDevice("BUS_SPLITTER", { busWidth: 2, signalNames: ["D0", "D1"] });
  const wire = [{ deviceId: maker, pinName: "BUS" }, { deviceId: splitter, pinName: "BUS" }] as const;
  runtime.addConnection(wire[0], wire[1]);
  settle(runtime);
  const input = (id: DeviceId, pin: string) => runtime.getDevice(id)!.context.input.get(pin);
  const output = (id: DeviceId, pin: string) => runtime.getDevice(id)!.context.output.get(pin);
  return { runtime, maker, splitter, wire, input, output };
}

describe("a bus pin with nothing driving it", () => {
  const RESTING = { D0: null, D1: null };

  it("is a bus of High-Z lines on a new device", () => {
    const runtime = new LogicRuntime();
    const splitter = runtime.addDevice("BUS_SPLITTER", { busWidth: 2, signalNames: ["D0", "D1"] });

    expect(runtime.getDevice(splitter)!.context.input.get("BUS")).toEqual(RESTING);
  });

  it("is the same once its last wire is taken away", () => {
    const { runtime, maker, splitter, wire, input } = makerToSplitter();
    runtime.triggerInput(maker, "D0", true);
    settle(runtime);
    expect(input(splitter, "BUS")).toEqual({ D0: true, D1: null });

    runtime.removeConnection(wire[0], wire[1]);
    settle(runtime);

    // It was a bare null: one value where there had been one a line.
    expect(input(splitter, "BUS")).toEqual(RESTING);
  });

  it("is the same once the device that drove it is deleted", () => {
    const { runtime, maker, splitter, input } = makerToSplitter();
    runtime.triggerInput(maker, "D1", true);
    settle(runtime);

    runtime.removeDevice(maker);
    settle(runtime);

    expect(input(splitter, "BUS")).toEqual(RESTING);
  });

  it("is what a reset leaves, so the two agree", () => {
    const { runtime, splitter, wire, input } = makerToSplitter();
    runtime.removeConnection(wire[0], wire[1]);
    settle(runtime);
    const afterRemoval = input(splitter, "BUS");

    runtime.reset();
    settle(runtime);

    expect(input(splitter, "BUS")).toEqual(afterRemoval);
  });
});

describe("an Invalid line on a bus", () => {
  it("comes out of a splitter as Invalid, not as a floating line", () => {
    const { runtime, maker, splitter, output } = makerToSplitter();
    runtime.triggerInput(maker, "D0", true);
    runtime.triggerInput(maker, "D1", true);
    settle(runtime);
    expect([output(splitter, "D0"), output(splitter, "D1")]).toEqual([true, true]);

    runtime.triggerInput(maker, "D0", undefined);
    settle(runtime);

    expect(output(maker, "BUS")).toEqual({ D0: undefined, D1: true });
    expect("D0" in (output(maker, "BUS") as object)).toBe(true);
    expect(output(splitter, "D0")).toBeUndefined();
    expect(output(splitter, "D1")).toBe(true);
  });

  it("is still High-Z for a line the bus does not carry", () => {
    const runtime = new LogicRuntime();
    const maker = runtime.addDevice("BUS_MAKER", { busWidth: 2, signalNames: ["D0", "D1"] });
    // The splitter asks for a line the maker's bus has no name for.
    const splitter = runtime.addDevice("BUS_SPLITTER", { busWidth: 2, signalNames: ["D0", "X9"] });
    runtime.addConnection({ deviceId: maker, pinName: "BUS" }, { deviceId: splitter, pinName: "BUS" });
    runtime.triggerInput(maker, "D0", true);
    settle(runtime);

    expect(runtime.getDevice(splitter)!.context.output.get("D0")).toBe(true);
    expect(runtime.getDevice(splitter)!.context.output.get("X9")).toBeNull();
  });
});
