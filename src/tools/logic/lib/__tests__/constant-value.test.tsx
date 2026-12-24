/**
 * A CONSTANT's value and its width.
 *
 * The pins drive the low bits of the value: as many as the device has. The
 * value could be set to anything up to 255 whatever the width, and the body
 * showed all of it: at 4 bits a value of 200 read 0xC8 over pins driving 8.
 * And narrowing the device clamped the value where the pins had masked it,
 * so 16 at 5 bits became 15 at 4, and four pins went from 0000 to 1111.
 */
import { render } from "@testing-library/react";
import { applyDeviceConfigChange, type ConfigWriter } from "@/tools/logic/lib/apply-device-config-change";
import { DEVICE_INDEX } from "@/tools/logic/lib/devices/index";
import type { DeviceComponentProps } from "@/tools/logic/lib/devices/device-definition";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import type { DeviceId } from "@/tools/logic/lib/types";

function constant(config: Record<string, unknown>) {
  const runtime = new LogicRuntime();
  const id = runtime.addDevice("CONSTANT", config);
  runtime.loop();
  const writer: ConfigWriter = { runtime, setConfig: (deviceId, key, value) => runtime.setConfig(deviceId, key, value) };
  const set = (key: string, value: unknown) => {
    applyDeviceConfigChange(writer, id, key, value);
    runtime.loop();
  };
  /** The pins, most significant first, as a string of 1 and 0. */
  const pins = () => {
    const device = runtime.getDevice(id)!;
    return Object.keys(runtime.getDeviceLayout(id)!.pins).reverse().map((name) => (device.context.output.get(name) === true ? "1" : "0")).join("");
  };
  return { runtime, id, set, pins, value: () => runtime.getConfig(id, "value") };
}

/** What the body reads: the green figure under CONST. */
function shown(runtime: LogicRuntime, id: DeviceId) {
  const Component = DEVICE_INDEX.CONSTANT.Component as React.ComponentType<DeviceComponentProps>;
  const { container } = render(
    <svg>
      <Component x={0} y={0} mode="edit" deviceId={id} context={runtime.getDevice(id)!.context} onConfigChange={() => {}} onClick={() => {}} />
    </svg>,
  );
  return [...container.querySelectorAll("text")].map((text) => text.textContent ?? "").find((text) => text.startsWith("0x"));
}

describe("a CONSTANT's value", () => {
  it("is kept to the bits the device has when it is set past them", () => {
    const { set, pins, value } = constant({ bits: 4, value: 0 });

    set("value", 200);

    expect(pins()).toBe("1000");
    expect(value()).toBe(8);
  });

  it("keeps its low bits when the device is narrowed, as the pins do", () => {
    const { set, pins, value } = constant({ bits: 5, value: 16 });
    expect(pins()).toBe("10000");

    set("bits", 4);

    // The four pins that are left drove 0000, and still do.
    expect(pins()).toBe("0000");
    expect(value()).toBe(0);
  });

  it("is left alone where it fits", () => {
    const { set, pins, value } = constant({ bits: 4, value: 5 });

    set("bits", 8);
    expect(value()).toBe(5);
    set("value", 200);
    expect(value()).toBe(200);
    expect(pins()).toBe("11001000");
  });
});

describe("what a CONSTANT's body reads", () => {
  it("is what its pins drive, for a value a file set past its width", () => {
    const { runtime, id, pins } = constant({ bits: 4, value: 200 });

    expect(pins()).toBe("1000");
    expect(shown(runtime, id)).toBe("0x8");
  });

  it("is the value, in as many hex digits as the width takes", () => {
    const { runtime, id } = constant({ bits: 8, value: 10 });

    expect(shown(runtime, id)).toBe("0x0A");
  });
});
