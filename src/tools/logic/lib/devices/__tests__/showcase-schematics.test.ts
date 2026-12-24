/**
 * Every showcase schematic must describe a circuit the simulator can build.
 *
 * 22 of the 246 devices in the catalogue rendered nothing but "Schematic Parse
 * Error". The cause in every case was demo data referring to a pin the device
 * does not have — `74ls06.tsx` wired `D0.OUT` where `D0` is an `SPST_SWITCH`
 * with pins `A` and `B`, and `D3.OUT` where `D3` is a `PULL_UP_RESISTOR` with
 * one pin called `IO`.
 *
 * Nothing type-checked those references. A showcase's `connections` are plain
 * strings, so a wrong pin name is indistinguishable from a right one until the
 * parser rejects the whole schematic at render time — on a page where each
 * device is only ever looked at one at a time, so a broken one is invisible
 * until someone picks it.
 *
 * Only one of the 22 (`74LS15`) was in `known-failing-devices.ts`, which tracks
 * a different failure mode: devices whose own declared *test cases* fail. This
 * is about schematics that cannot be built at all.
 */
import { DEVICE_INDEX } from "@/tools/logic/lib/devices/index";
import type { DeviceDefinition, ShowcaseSchematic } from "@/tools/logic/lib/devices/device-definition";

/** Every device that ships a showcase, as `[name, type, showcase, definition]`. */
const SHOWCASES: Array<[string, string, ShowcaseSchematic, DeviceDefinition]> = Object.entries(
  DEVICE_INDEX,
)
  .filter(([, definition]) => definition.showcaseSchematic !== undefined)
  .map(([type, definition]) => [
    `${definition.displayName} (${type})`,
    type,
    definition.showcaseSchematic!,
    definition,
  ]);

/**
 * The pins a device has, given the config the showcase gives it.
 *
 * Pin sets are config-dependent — an N-to-1 mux has a different pin list at
 * four inputs than at eight — so the layout has to be asked for with the same
 * config the demo uses, not with the defaults.
 */
function pinsOf(type: string, config: Record<string, unknown> | undefined): string[] | null {
  const definition = DEVICE_INDEX[type as keyof typeof DEVICE_INDEX] as DeviceDefinition | undefined;
  if (!definition) return null;
  const layout = definition.getLayout(new Map(Object.entries(config ?? {})));
  return Object.keys(layout.pins);
}

it("ships at least one showcase, so the sweep below is not vacuous", () => {
  expect(SHOWCASES.length).toBeGreaterThan(100);
});

describe.each(SHOWCASES)("%s showcase", (_name, _type, showcase) => {
  const { devices, connections } = showcase.schematic;
  const byId = new Map(devices.map((d) => [d.id, d]));

  it("names a device the registry ships, for every device it places", () => {
    for (const device of devices) {
      expect(DEVICE_INDEX).toHaveProperty(device.type);
    }
  });

  it("connects pins that exist on the devices it placed", () => {
    // The whole defect. A pin name that does not exist takes the entire
    // schematic down, so the reader sees a parse error instead of a circuit.
    const problems: string[] = [];

    for (const connection of connections) {
      for (const end of [connection.from, connection.to]) {
        const device = byId.get(end.deviceId);
        if (!device) {
          problems.push(`${end.deviceId}.${end.pinName}: no device '${end.deviceId}'`);
          continue;
        }
        const pins = pinsOf(device.type, device.config);
        if (pins === null) continue; // reported by the device-type case above
        if (!pins.includes(end.pinName)) {
          problems.push(
            `${end.deviceId}.${end.pinName}: ${device.type} has [${pins.join(", ")}]`,
          );
        }
      }
    }

    expect(problems).toEqual([]);
  });

  it("gives every device a distinct id", () => {
    expect(byId.size).toBe(devices.length);
  });
});
