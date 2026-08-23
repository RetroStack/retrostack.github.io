import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import type { PinConfigOptions } from "@/tools/logic/lib/types";

/**
 * A file written by a newer build may carry config keys, pin options and
 * pins this build does not declare. Opening and saving it here must not
 * strip them — otherwise the user's rollback path permanently destroys the
 * newer fields.
 */
describe("unknown config survives a round trip", () => {
  const futurePinOptions = { inverted: true, futureOpt: true } as PinConfigOptions;

  it("keeps config keys and pin options this build does not declare", () => {
    const runtime = new LogicRuntime();
    const and = runtime.addDevice(
      "AND",
      { inputCount: 2, futureKey: "x" },
      { IN0: futurePinOptions, GHOST: { inverted: true } }
    );

    const saved = runtime.serialize().devices.find((d) => d.id === and)!;
    expect(saved.config).toMatchObject({ inputCount: 2, futureKey: "x" });
    expect(saved.pinConfig.IN0).toEqual(futurePinOptions);
    expect(saved.pinConfig.GHOST).toEqual({ inverted: true });
  });

  it("round-trips unchanged through serialize and loadSerialized", () => {
    const runtime = new LogicRuntime();
    runtime.addDevice("AND", { inputCount: 2, futureKey: "x" }, { IN0: futurePinOptions, GHOST: true });
    const first = runtime.serialize();

    const reloaded = new LogicRuntime();
    reloaded.loadSerialized(first);
    const second = reloaded.serialize();

    expect(second).toEqual(first);
    expect(second.devices[0].pinConfig.GHOST).toEqual({ inverted: true });
  });

  it("still seeds every declared pin from the layout", () => {
    const runtime = new LogicRuntime();
    const and = runtime.addDevice("AND", { futureKey: "x" }, { GHOST: { inverted: true } });
    const device = runtime.getDevice(and)!;

    expect(device.context.input.has("IN0")).toBe(true);
    expect(device.context.input.has("GHOST")).toBe(false);
    expect(device.context.pinConfig.get("GHOST")).toEqual({ inverted: true });
  });
});
