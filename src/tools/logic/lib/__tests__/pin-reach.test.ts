/**
 * Every pin can be picked with the mouse.
 *
 * A click finds a pin by snapping the pointer to the 10 px grid and taking
 * the first pin of the first device within 8 px of that point. Devices sit on
 * the grid, so where a device's pins are in relation to each other decides it
 * for good: two pins on one point, or one within reach of every grid point
 * that reaches its neighbour and listed after it, and the second can never be
 * wired by hand. The BCD decoder's decimal point lay on its segment g, and two
 * of the RAM's data inputs lay two pixels from address inputs.
 *
 * The check is of the layouts alone: at the config a device is placed with,
 * at every value of each whole number its config can be set to (the counter's
 * carry output was within reach of a count output only at 6 and 7 bits, not
 * at either end of its range), and with all of them at one end together.
 */
import { DEVICE_INDEX } from "@/tools/logic/lib/devices/index";
import type { DeviceDefinition } from "@/tools/logic/lib/devices/device-definition";
import { getPinAbsolutePosition, PIN_HIT_RADIUS } from "@/tools/logic/lib/wire-utils";
import { getEffectiveTransform } from "@/tools/logic/lib/transform-utils";

const GRID = 10;

/** A range is gone through value by value up to this many values; a longer one at its two ends. */
const EVERY_VALUE_UP_TO = 64;

/** The configs to look at: as placed, each whole number through its range, and all of them at once at each end. */
function configs(definition: DeviceDefinition): Array<[string, Map<string, unknown>]> {
  const initial = Object.entries(definition.getInitialConfig?.() ?? {});
  const ranged = Object.entries(definition.getConfigMetadata?.() ?? {}).flatMap(([key, field]) =>
    field.type === "integer" && field.min !== undefined && field.max !== undefined ? [{ key, min: field.min, max: field.max }] : [],
  );
  const found: Array<[string, Map<string, unknown>]> = [["as placed", new Map(initial)]];
  for (const { key, min, max } of ranged) {
    const values = max - min < EVERY_VALUE_UP_TO ? Array.from({ length: max - min + 1 }, (_, i) => min + i) : [min, max];
    for (const value of values) found.push([`${key} = ${value}`, new Map([...initial, [key, value]])]);
  }
  if (ranged.length > 1) {
    for (const end of ["min", "max"] as const) found.push([`every number at its ${end}`, new Map([...initial, ...ranged.map((field): [string, unknown] => [field.key, field[end]])])]);
  }
  return found;
}

/** The pins of a layout that no grid point reaches before another pin. */
function outOfReach(definition: DeviceDefinition, config: Map<string, unknown>): string[] {
  const layout = definition.getLayout(config);
  const pins = Object.keys(layout.pins).map((name) => ({ name, at: getPinAbsolutePosition({ x: 0, y: 0 }, layout.pins, name, layout.width, layout.height, getEffectiveTransform(undefined))! }));
  const firstAt = (x: number, y: number) => pins.find((pin) => Math.hypot(pin.at.x - x, pin.at.y - y) <= PIN_HIT_RADIUS)?.name;
  return pins
    .filter((pin) => {
      for (let x = Math.floor(pin.at.x / GRID) * GRID - GRID; x <= pin.at.x + GRID; x += GRID) {
        for (let y = Math.floor(pin.at.y / GRID) * GRID - GRID; y <= pin.at.y + GRID; y += GRID) {
          if (firstAt(x, y) === pin.name) return false;
        }
      }
      return true;
    })
    .map((pin) => `${pin.name} at (${pin.at.x}, ${pin.at.y})`);
}

describe("every pin can be picked with the mouse", () => {
  it("looks at every device, and at more than its first config where there is a range", () => {
    const all = Object.values(DEVICE_INDEX);
    expect(all.length).toBeGreaterThan(250);
    expect(all.filter((definition) => configs(definition).length > 1).length).toBeGreaterThan(10);
  });

  it.each(Object.entries(DEVICE_INDEX))("%s", (_type, definition) => {
    const unreachable = configs(definition).flatMap(([label, config]) => outOfReach(definition, config).map((pin) => `${label}: ${pin}`));

    expect(unreachable).toEqual([]);
  });
});
