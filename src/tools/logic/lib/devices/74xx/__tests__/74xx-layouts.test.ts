/**
 * Pins every 74xx device's layout to a snapshot.
 *
 * The 74xx corpus is being moved onto the shared DipPackage/dipLayout helpers
 * one batch at a time. The migration must not move a single pin, so this
 * records each device's geometry as one compact line and compares it on
 * every run. The snapshot file is committed; never run `-u` during the
 * migration - an intentional layout change is its own commit with its own
 * snapshot update.
 *
 * Pins are sorted by name: the line records geometry, not declaration order.
 */
import { IC_74XX_DEVICES } from "@/tools/logic/lib/devices/74xx";
import type { DeviceDefinition } from "@/tools/logic/lib/devices/device-definition";

function describeLayout(definition: DeviceDefinition): string {
  const layout = definition.getLayout(new Map());
  const pins = Object.entries(layout.pins)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, pin]) => {
      const width = pin.width === undefined ? "" : `[${JSON.stringify(pin.width)}]`;
      const initiator = pin.direction === "output" && pin.initiator ? "!" : "";
      return `${name}@${pin.x},${pin.y}:${pin.direction}${initiator}${width}`;
    });
  return `${layout.width}x${layout.height} ${pins.join(" ")}`;
}

const devices = Object.entries(IC_74XX_DEVICES).sort(([a], [b]) => a.localeCompare(b));

describe("74xx layouts", () => {
  it("covers the whole 74xx corpus", () => {
    expect(devices).toHaveLength(192);
  });

  it.each(devices)("%s", (_type, definition) => {
    expect(describeLayout(definition)).toMatchSnapshot();
  });

  // The 74LS323 lists 22 signals. On a 20-pin body its CLK and Q4 hung below the box.
  it.each(devices)("%s holds every pin beside its body", (_type, definition) => {
    const layout = definition.getLayout(new Map());
    for (const pin of Object.values(layout.pins)) {
      expect(Math.abs(pin.y)).toBeLessThan(layout.height / 2);
    }
  });
});
