/** @jest-environment jsdom */
/**
 * Smoke-renders every 74xx device component.
 *
 * Each Component is rendered in run mode with an empty context, which is the
 * least a device can be handed: no inputs, no outputs, no state. It must not
 * throw, and it must draw its part number and a label for every pin in its
 * layout, so a migrated component that drops a pin is caught here.
 */
import { render } from "@testing-library/react";
import type { DeviceContext } from "@/tools/logic/lib/types";
import { IC_74XX_DEVICES } from "@/tools/logic/lib/devices/74xx";

/**
 * Pins a component is known not to draw today. Each entry is asserted to be
 * really missing, so the entry has to go when the device is fixed. Empty
 * since the DipPackage migration: every 74xx component draws its whole pin
 * table (74LS467/468 used to lose Y4/Y5, 74LS323 Q4/CLK).
 */
const KNOWN_UNRENDERED_PINS: Record<string, readonly string[]> = {};

function emptyContext(): DeviceContext {
  return {
    input: new Map(),
    output: new Map(),
    state: new Map(),
    config: new Map(),
    pinConfig: new Map(),
  };
}

const devices = Object.entries(IC_74XX_DEVICES).sort(([a], [b]) => a.localeCompare(b));

describe("74xx components", () => {
  it.each(devices)("%s renders its label and every pin in run mode", (type, definition) => {
    const Component = definition.Component;
    const { container } = render(
      <svg>
        <Component
          x={0}
          y={0}
          mode="run"
          deviceId="D0"
          context={emptyContext()}
          onConfigChange={() => {}}
        />
      </svg>,
    );

    const texts = Array.from(container.querySelectorAll("text")).map((node) =>
      (node.textContent ?? "").trim(),
    );
    expect(texts).toContain(definition.displayName);

    const unrendered = KNOWN_UNRENDERED_PINS[type] ?? [];
    for (const pin of Object.keys(definition.getLayout(new Map()).pins)) {
      if (unrendered.includes(pin)) {
        expect(texts).not.toContain(pin);
      } else {
        expect(texts).toContain(pin);
      }
    }
  });
});
