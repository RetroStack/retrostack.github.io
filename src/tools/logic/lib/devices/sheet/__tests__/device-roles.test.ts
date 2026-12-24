import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { DEVICE_INDEX } from "@/tools/logic/lib/devices/index";
import type { DeviceDefinition } from "@/tools/logic/lib/devices/device-definition";
import { REFERENCE_POINT_DEFINITION } from "@/tools/logic/lib/devices/passive/reference-point";
import { SHEET_INPUT_DEFINITION } from "@/tools/logic/lib/devices/sheet/sheet-input";
import { SHEET_OUTPUT_DEFINITION } from "@/tools/logic/lib/devices/sheet/sheet-output";

/**
 * The runtime must recognise net labels and sheet ports by the `role` on
 * their definition, never by the registry key. Each test registers a
 * definition under a name the runtime has never heard of and checks that
 * behaviour follows the role; the last one registers a role-less copy under
 * the familiar key and checks that the key alone buys nothing.
 */

function withRegistered<T>(entries: Record<string, DeviceDefinition | undefined>, run: () => T): T {
  const previous = new Map<string, DeviceDefinition | undefined>();
  for (const [type, definition] of Object.entries(entries)) {
    previous.set(type, DEVICE_INDEX[type]);
    if (definition) DEVICE_INDEX[type] = definition;
    else delete DEVICE_INDEX[type];
  }
  try {
    return run();
  } finally {
    for (const [type, definition] of previous) {
      if (definition) DEVICE_INDEX[type] = definition;
      else delete DEVICE_INDEX[type];
    }
  }
}

function settle(runtime: LogicRuntime, ticks = 10): void {
  for (let i = 0; i < ticks; i++) runtime.loop();
}

describe("device roles", () => {
  it("joins net labels into one net by role, whatever the registry key", () => {
    withRegistered({ TEST_NET_LABEL: REFERENCE_POINT_DEFINITION }, () => {
      const runtime = new LogicRuntime();
      const vcc = runtime.addDevice("VCC");
      const labelA = runtime.addDevice("TEST_NET_LABEL", { name: "X" });
      const labelB = runtime.addDevice("TEST_NET_LABEL", { name: "X" });
      const buffer = runtime.addDevice("BUFFER");
      runtime.addConnection({ deviceId: vcc, pinName: "OUT" }, { deviceId: labelA, pinName: "P" });
      runtime.addConnection({ deviceId: labelB, pinName: "P" }, { deviceId: buffer, pinName: "IN" });
      settle(runtime);

      expect(runtime.getDevice(buffer)!.context.input.get("IN")).toBe(true);
      expect(runtime.getDevice(buffer)!.context.output.get("OUT")).toBe(true);
      expect(runtime.validate().warnings.map((w) => w.code)).not.toContain("ORPHAN_REFERENCE_POINT");
    });
  });

  it("reports a lone label as an orphan on the pin named by its role", () => {
    withRegistered({ TEST_NET_LABEL: REFERENCE_POINT_DEFINITION }, () => {
      const runtime = new LogicRuntime();
      const label = runtime.addDevice("TEST_NET_LABEL", { name: "LONELY" });
      const orphan = runtime.validate().warnings.find((w) => w.code === "ORPHAN_REFERENCE_POINT");

      expect(orphan).toMatchObject({ deviceId: label, pinName: "P" });
    });
  });

  it("drives and lists sheet ports by role", () => {
    withRegistered(
      { TEST_SHEET_IN: SHEET_INPUT_DEFINITION, TEST_SHEET_OUT: SHEET_OUTPUT_DEFINITION },
      () => {
        const runtime = new LogicRuntime();
        const input = runtime.addDevice("TEST_SHEET_IN", { label: "A" });
        const output = runtime.addDevice("TEST_SHEET_OUT", { label: "Y" });
        const plain = runtime.addDevice("BUFFER");
        runtime.addConnection({ deviceId: input, pinName: "OUT" }, { deviceId: output, pinName: "IN" });

        expect(runtime.getSheetInputDevices()).toEqual([{ deviceId: input, label: "A" }]);
        expect(runtime.getSheetOutputDevices()).toEqual([{ deviceId: output, label: "Y" }]);

        runtime.setSheetInputValue(input, true);
        settle(runtime);
        expect(runtime.getSheetOutputValue(output)).toBe(true);

        // A device without the role is ignored by the sheet helpers.
        runtime.setSheetInputValue(plain, true);
        expect(runtime.getDevice(plain)!.context.state.get("value")).toBeUndefined();
        expect(runtime.getSheetOutputValue(plain)).toBeUndefined();
      }
    );
  });

  it("gives the familiar registry key no special meaning without the role", () => {
    const roleless: DeviceDefinition = { ...REFERENCE_POINT_DEFINITION, role: undefined };
    withRegistered({ REFERENCE_POINT: roleless }, () => {
      const runtime = new LogicRuntime();
      const vcc = runtime.addDevice("VCC");
      const labelA = runtime.addDevice("REFERENCE_POINT", { name: "X" });
      const labelB = runtime.addDevice("REFERENCE_POINT", { name: "X" });
      const buffer = runtime.addDevice("BUFFER");
      runtime.addConnection({ deviceId: vcc, pinName: "OUT" }, { deviceId: labelA, pinName: "P" });
      runtime.addConnection({ deviceId: labelB, pinName: "P" }, { deviceId: buffer, pinName: "IN" });
      settle(runtime);

      expect(runtime.getDevice(buffer)!.context.input.get("IN")).not.toBe(true);
      expect(runtime.validate().warnings.map((w) => w.code)).not.toContain("ORPHAN_REFERENCE_POINT");
    });
  });
});
