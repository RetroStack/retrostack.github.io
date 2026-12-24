/**
 * Smoke-renders every device component that is not a 74xx part.
 *
 * `74xx-render.test.tsx` does this for the 74xx family; the generic devices —
 * the gates, counters, memories, generators, displays and everything else in
 * the catalogue — had no equivalent, and their components are the largest
 * untested surface in the tool. A device component draws its own symbol, its
 * pins, its labels and, for many of them, a live readout of what is on those
 * pins, so it branches on values, on modes and on its own configuration.
 *
 * Each device is rendered four times: with nothing on its pins, with values
 * on them in run mode, in edit mode where signals are drawn grey, and in
 * debug mode. Nothing may throw, and the symbol has to draw something.
 */
import { render } from "@testing-library/react";
import { DEVICE_INDEX } from "@/tools/logic/lib/devices/index";
import type { DeviceDefinition } from "@/tools/logic/lib/devices/device-definition";
import { IC_74XX_DEVICES } from "@/tools/logic/lib/devices/74xx";
import type {
  ComponentMode,
  DeviceContext,
  LogicValue,
  PinConfigOptions,
} from "@/tools/logic/lib/types";

beforeAll(() => {
  Object.defineProperty(SVGElement.prototype, "getBBox", {
    configurable: true,
    value: () => ({ x: 0, y: 0, width: 40, height: 12 }),
  });
});

/** The devices this file is responsible for: everything outside the 74xx set. */
const devices = Object.entries(DEVICE_INDEX)
  .filter(([type]) => !(type in IC_74XX_DEVICES))
  .sort(([a], [b]) => a.localeCompare(b));

function emptyContext(definition: DeviceDefinition): DeviceContext {
  return {
    input: new Map(),
    output: new Map(),
    state: new Map(Object.entries(definition.getInitialState?.() ?? {})),
    config: new Map(Object.entries(definition.getInitialConfig?.() ?? {})),
    pinConfig: new Map(),
  };
}

/**
 * A context with something on every pin.
 *
 * The four states are dealt round the pins rather than set uniformly, so a
 * component that draws HIGH, LOW, floating and invalid differently exercises
 * all four in one render.
 */
function liveContext(definition: DeviceDefinition): DeviceContext {
  const context = emptyContext(definition);
  const states: LogicValue[] = [true, false, null, undefined];
  const layout = definition.getLayout(context.config);

  Object.keys(layout.pins).forEach((name, index) => {
    const pin = layout.pins[name];
    const value = states[index % states.length];
    if (pin.direction === "input" || pin.direction === "bidirectional") {
      context.input.set(name, value);
    }
    if (pin.direction === "output" || pin.direction === "bidirectional") {
      context.output.set(name, value);
    }
    // Every pin option on, so the bubbles, terminators and open-collector
    // marks all draw.
    const options: PinConfigOptions = { inverted: index % 2 === 0, terminated: true, openCollector: true };
    context.pinConfig.set(name, options);
  });

  return context;
}

function renderDevice(definition: DeviceDefinition, context: DeviceContext, mode: ComponentMode) {
  const Component = definition.Component;
  return render(
    <svg>
      <Component
        x={0}
        y={0}
        mode={mode}
        deviceId="D0"
        context={context}
        onConfigChange={() => {}}
        onClick={() => {}}
      />
    </svg>,
  );
}

describe("every non-74xx device component", () => {
  it("is a set worth sweeping", () => {
    // A guard on the filter itself: if the index or the 74xx set moved, an
    // empty sweep would pass silently.
    expect(devices.length).toBeGreaterThan(50);
  });

  it.each(devices)("%s draws with nothing on its pins", (_type, definition) => {
    const { container } = renderDevice(definition, emptyContext(definition), "run");

    expect(container.querySelector("svg")!.children.length).toBeGreaterThan(0);
  });

  it.each(devices)("%s draws with values on its pins", (_type, definition) => {
    const { container } = renderDevice(definition, liveContext(definition), "run");

    expect(container.querySelector("svg")!.children.length).toBeGreaterThan(0);
  });

  it.each(devices)("%s draws in edit mode", (_type, definition) => {
    const { container } = renderDevice(definition, liveContext(definition), "edit");

    expect(container.querySelector("svg")!.children.length).toBeGreaterThan(0);
  });

  it.each(devices)("%s draws in debug mode", (_type, definition) => {
    const { container } = renderDevice(definition, liveContext(definition), "debug");

    expect(container.querySelector("svg")!.children.length).toBeGreaterThan(0);
  });

  it.each(devices)("%s draws at each end of its configurable range", (_type, definition) => {
    // A device whose package depends on its configuration draws a different
    // symbol at each end of that range — a different pin count, a different
    // body height — and only the default was ever rendered.
    const metadata = definition.getConfigMetadata?.() ?? {};
    const numeric = Object.entries(metadata).filter(
      ([, option]) => option.type === "integer" || option.type === "number",
    );
    if (numeric.length === 0) {
      expect(numeric).toHaveLength(0);
      return;
    }

    for (const bound of ["min", "max"] as const) {
      const context = emptyContext(definition);
      for (const [key, option] of numeric) {
        const value = (option as { min?: number; max?: number })[bound];
        if (value !== undefined) context.config.set(key, value);
      }
      const { container } = renderDevice(definition, context, "run");
      expect(container.querySelector("svg")!.children.length).toBeGreaterThan(0);
    }
  });

  it.each(devices)("%s draws every boolean option both ways", (_type, definition) => {
    const metadata = definition.getConfigMetadata?.() ?? {};
    const flags = Object.entries(metadata).filter(([, option]) => option.type === "boolean");
    if (flags.length === 0) {
      expect(flags).toHaveLength(0);
      return;
    }

    for (const value of [true, false]) {
      const context = emptyContext(definition);
      for (const [key] of flags) context.config.set(key, value);
      const { container } = renderDevice(definition, context, "run");
      expect(container.querySelector("svg")!.children.length).toBeGreaterThan(0);
    }
  });
});
