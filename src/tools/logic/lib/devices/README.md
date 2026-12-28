# Device Development Guide

This guide explains how to create new devices for the Logic Schematic simulator.

## Device Definition Structure

Each device is defined in its own `.tsx` file and exports a `DeviceDefinition` object. Here's the basic structure:

```typescript
import type { DeviceContext, PinConfiguration, ComputeResults } from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps, ConfigMetadata } from "@/tools/logic/lib/devices/device-definition";

const WIDTH = 50;
const HEIGHT = 40;

const PIN_CONFIG: PinConfiguration = {
  IN: { x: -20, y: 0, direction: "input" },
  OUT: { x: WIDTH + 20, y: 0, direction: "output" },
};

export const MY_DEVICE_DEFINITION: DeviceDefinition = {
  // Required
  displayName: "My Device",
  category: "gates",
  getLayout: (config) => ({
    width: WIDTH,
    height: HEIGHT,
    pins: PIN_CONFIG,
  }),
  compute: (context) => { /* compute logic */ },
  Component: MyDeviceComponent,

  // Optional
  description: "Short description for the catalog",
  isBasic: true,  // Show in simple mode (false or omitted = advanced only)
  getInitialConfig: () => ({ /* config values */ }),
  getConfigMetadata: () => ({ /* config field metadata */ }),
  getInitialState: () => ({ /* internal state */ }),
  verifyJSONConfig: (version, device) => ({ success: true }),
  showcaseSchematic: { /* optional demo schematic */ },
  role: { kind: "net-label", pin: "P" },  // runtime role, see "Device Roles"
};
```

### Simplified Device Definitions

Many devices don't need config, state, or validation. For stateless devices, you only need the required fields:

```typescript
export const BUFFER_DEFINITION: DeviceDefinition = {
  displayName: "Buffer",
  description: "Passes input signal unchanged",
  isBasic: true,
  category: "buffers",

  getLayout: () => ({
    width: WIDTH,
    height: HEIGHT,
    pins: PIN_CONFIG,
  }),

  compute: (context) => {
    const input = context.input.get("IN");
    return [{ ticks: 0, output: { OUT: input } }];
  },

  Component: BufferComponent,
};
```

The following have sensible defaults if omitted:
- `getInitialConfig()` - defaults to `{}`
- `getInitialState()` - defaults to `{}`
- `verifyJSONConfig()` - defaults to `{ success: true }`
- `getDiagnostics(context)` - for a device that holds a circuit of its own
  (the `SCHEMATIC` device): one line for each thing wrong in there. The runtime
  reads it after each of the device's computes and shows the lines as
  `SUB_SCHEMATIC_FAULT` warnings on the device, so a fault inside a sub-sheet
  is not reported to nobody.

## Layout System

The `getLayout(config)` function returns device dimensions and pin configuration. It receives the device's config as a `ReadonlyMap<string, any>` (the device's live config Map - read values with `config.get("key")`), enabling dynamic layouts based on configuration.

The runtime computes a registered device's layout once and caches it until the device's config changes; read it through `LogicRuntime.getDeviceLayout(deviceId)` rather than calling `getLayout` yourself. For a device that is not registered, `devices/index.ts` exports `getInitialLayout(definition)` (the layout for `getInitialConfig()`, used by catalog and placement previews) and `getLayoutForConfigRecord(definition, record)` (a config in its JSON shape, used when parsing saved files).

### Basic Layout (Fixed Size)

For devices with fixed dimensions:

```typescript
getLayout: () => ({
  width: 50,
  height: 40,
  pins: {
    IN: { x: -20, y: 0, direction: "input" },
    OUT: { x: 70, y: 0, direction: "output" },
  },
}),
```

### Dynamic Layout (Config-Dependent)

For devices whose size or pins depend on configuration:

```typescript
getLayout: (config) => {
  const inputCount = config.get("inputCount") ?? 2;
  const height = calculateHeight(inputCount);
  return {
    width: 50,
    height,
    pins: {
      ...generateInputPins(inputCount),
      Y: { x: 70, y: 0, direction: "output" },
    },
  };
},
```

## Variable-Input Devices

For devices like N-input gates, use the helpers from `shared/variable-input-helpers.ts`:

```typescript
import {
  generateInputPins,
  calculateGateHeight,
  VARIABLE_GATE_PIN_LENGTH,
} from "@/tools/logic/lib/devices/shared/variable-input-helpers";

export const AND_DEFINITION: DeviceDefinition = {
  displayName: "AND",
  description: "HIGH when all inputs are HIGH",
  isBasic: true,
  category: "gates",

  getLayout: (config) => {
    const inputCount = config.get("inputCount") ?? 2;
    const height = calculateGateHeight(inputCount);
    return {
      width: GATE_WIDTH,
      height,
      pins: {
        ...generateInputPins(inputCount),
        Y: { x: GATE_WIDTH + VARIABLE_GATE_PIN_LENGTH, y: 0, direction: "output" },
      },
    };
  },

  getInitialConfig: () => ({ inputCount: 2 }),

  getConfigMetadata: () => ({
    inputCount: { type: "integer", min: 2, max: 8, label: "Inputs" },
  }),

  compute: (context) => {
    const inputCount = context.config.get("inputCount") ?? 2;
    const inputs = [];
    for (let i = 0; i < inputCount; i++) {
      inputs.push(context.input.get(`IN${i}`));
    }
    // AND logic...
    return [{ ticks: 0, output: { Y: result } }];
  },

  Component: ANDComponent,
};
```

### Variable-Input Helpers

```typescript
// Generate N input pins named IN0, IN1, IN2, etc.
generateInputPins(inputCount: number): PinConfiguration

// Calculate appropriate height for N inputs
calculateGateHeight(inputCount: number): number

// Constants for consistent spacing
VARIABLE_GATE_PIN_SPACING = 16;
VARIABLE_GATE_PIN_LENGTH = 20;
VARIABLE_GATE_MIN_HEIGHT = 40;
```

### Variable-Input Gate Base Component

Use `VariableInputGateBase` for rendering N-input gates:

```typescript
import {
  VariableInputGateBase,
  VARIABLE_GATE_WIDTH,
} from "@/tools/logic/lib/devices/shared/VariableInputGateBase";

function ANDComponent({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <VariableInputGateBase
      x={x}
      y={y}
      mode={mode}
      context={context}
      bodyEndX={VARIABLE_GATE_WIDTH}
      renderBody={(fillColor, height) => (
        <path
          d={`M 0 ${-height / 2} ... Z`}
          fill={fillColor}
          stroke="white"
          strokeWidth={2}
        />
      )}
    />
  );
}
```

## DIP Packages (74xx series)

Devices that are real DIP ICs - the whole `74xx/` tree - never spell out a
coordinate. They declare one pin table and hand it to two helpers:

- `dipLayout(table)` (`devices/shared/dip-package.ts`) builds the
  `DeviceLayout`: left pins at x = -20, right pins at x = bodyWidth + 20,
  y = slot x 16, height = pinCount / 2 x 16.
- `DipPackage` (`devices/shared/DipPackage.tsx`) draws the body, the notch,
  the part label, an optional sublabel and every pin line from the same
  table, reading `pinConfig` for inversion, open-collector and termination
  exactly as the PinLine components require.

```typescript
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";

const PIN_TABLE: DipPinTable = {
  pinCount: 14,
  left: [
    { name: "1A", slot: -3 },
    { name: "1B", slot: -2 },
    { name: "1Y", slot: -1, kind: "output" },
    // ...
  ],
  right: [
    { name: "4B", slot: -3 },
    // ...
  ],
};

export const IC_74LS00_DEFINITION = defineDipDevice({
  displayName: "74LS00",
  description: "Quad 2-Input NAND (14-pin DIP)",
  category: "74xx-gates",
  table: PIN_TABLE,
  sublabel: "Quad NAND",
  compute: (context) => { /* ... */ },
  testCases: { /* ... */ },
  showcaseSchematic: { /* ... */ },
});
```

`defineDipDevice` (`devices/shared/define-dip-device.tsx`) builds the rest:
`getLayout` is `dipLayout(table)`, `Component` draws `DipPackage` with the
part number and sublabel, and `isBasic: false`, `ttl: true` and a fanout of
10 are filled in (`fanout` can be overridden). `getInitialState` passes
through when given; the rare per-device fields (`getInitialConfig`,
`getConfigMetadata`, `role`) go in `extra`. A device that needs something the
factory cannot express writes its definition by hand with the two helpers
directly.

**Invalid inputs.** A compute written for levels reads an Invalid input with
`=== true` and takes it for LOW. A part that keeps no state passes Invalid on
by naming its controls:

```typescript
passInvalidOn: { except: ["G1", "G2A", "G2B"] },
```

The factory then computes the part for each level its Invalid inputs could
have, and an output that comes out differently is Invalid
(`devices/shared/invalid-inputs.ts`). The inputs in `except` are the enables,
strobes and blanking inputs: those keep the rule that anything but the
asserting level is "not asserted". `74xx-invalid-inputs.test.ts` holds every
part in `arithmetic/`, `buffers/`, `encoders/`, `gates/` and `mux/` to it.

Two families take a table from `devices/shared/` instead of keeping one each,
because the copies had come apart:

- A decade counter loads whatever is on its data inputs, the values past 9
  as well, and counts on from there by its sheet's state diagram
  (`decade-states.ts`, one table per diagram, with the sheet it is from).
- A BCD-to-seven-segment decoder lights the segments of
  `seven-segment-glyphs.ts`: one list without tails on the 6 and the 9 (the
  46 to 49) and one with them (the 246 to 249), turned into the part's own
  output levels by `segmentLevels`. On the five that have BI/RBO (46, 47, 48,
  247, 248) the pin goes both ways: read as the blanking input, and pulled
  LOW by `withRippleBlankingOutput` (`ripple-blanking.ts`) while the part
  blanks a zero, so that a row of digits wired BI to RBI drops its leading
  zeros.

**Table fields:**
- `pinCount` - 14, 16, 20 or 24; sets the body height (one slot per pin per side).
- `left` / `right` - pins top to bottom. VCC and GND are not simulated, so their slots stay empty.
- `slot` - vertical position in units of 16 px from the body centre, negative upwards; integer or half-integer (14-pin: -3 to 3; 16-pin: -3.5 to 3.5; 20-pin: -4.5 to 4.5; 24-pin: -5.5 to 5.5).
- `kind` - `"input"` (default), `"output"` or `"bidirectional"`.
- `initiator` - outputs only, see "Pin Options".
- `openCollector` - outputs and bidirectional pins that are open-collector by construction: the marker is always drawn, whatever the user's `pinConfig` says. Visual only; the compute function models the behaviour.
- `bodyWidth` - defaults to 60.

Run-mode extras (a counter value, register contents) come from `renderBody`,
which receives the component's props and returns the package's children.
They are drawn inside the translated group, whose origin is the body's left
edge at its vertical centre:

```typescript
renderBody: ({ mode, context }) => {
  const count = (context.state.get("count") as number) ?? 0;
  return (
    mode === "run" && (
      <text x={30} y={8} fill="#22c55e" fontSize={10} fontFamily="monospace" textAnchor="middle">
        {count.toString(16)}
      </text>
    )
  );
},
```

`DipPackage` puts the part label at y = 0 when it is alone, at y = -4 above
a sublabel (y = 8), and at y = -8 above children.

## Pin Configuration

### Pin Directions
- `"input"` - Receives signals from other devices
- `"output"` - Sends signals to other devices
- `"bidirectional"` - Can both receive and send (e.g., switches)

### Pin Options
```typescript
const PIN_CONFIG: PinConfiguration = {
  IN: {
    x: -20,
    y: 0,
    direction: "input"
  },
  OUT: {
    x: 70,
    y: 0,
    direction: "output",
    initiator: true  // This pin can start signal propagation
  },
};
```

### User-Configurable Pin Options

Users can configure pins through the property panel. Each pin has configurable options stored as `PinConfigOptions`:

```typescript
type PinConfigOptions = {
  inverted?: boolean;      // Invert the signal (shows bubble)
  openCollector?: boolean; // Open-collector mode (shows diamond)
  terminated?: boolean;    // Mark as intentionally unconnected (shows X, suppresses warning)
};
```

**Available options by pin direction:**

| Direction      | inverted | openCollector | terminated |
|----------------|----------|---------------|------------|
| input          | YES      | -             | YES        |
| output         | YES      | YES           | YES        |
| bidirectional  | YES      | YES           | YES        |

**Visual indicators:**
- **Inverted**: Shows a bubble (circle) on the pin
- **Open-Collector**: Shows a diamond symbol near the wire endpoint
- **Terminated**: Shows an X marker at the wire endpoint

Access pin configuration in compute:
```typescript
const pinOpts = context.pinConfig.get("IN") ?? {};
const isInverted = pinOpts.inverted ?? false;
const isTerminated = pinOpts.terminated ?? false;
```

## Configuration System

### Implicit Properties
Every device automatically has a `ref` (reference designator) property that users can set (e.g., "U1", "IC2").

### Device-Specific Config
Define config in `getInitialConfig()` and metadata in `getConfigMetadata()`:

```typescript
getInitialConfig: () => ({
  period: 2,
  dutyCycle: 0.5,
  isTickDriven: true,
}),

getConfigMetadata: (): ConfigMetadata => ({
  period: { type: "integer", min: 2, label: "Period (ticks)" },
  dutyCycle: { type: "percentage", label: "Duty Cycle" },
  isTickDriven: { type: "readonly", label: "Tick Driven" },
}),
```

### Config Field Types
| Type | Description | UI Control |
|------|-------------|------------|
| `"string"` | Text value | Text input |
| `"number"` | Decimal number | Number input |
| `"integer"` | Whole number | Number input (step=1) |
| `"boolean"` | True/false | Toggle switch |
| `"percentage"` | 0-1 stored, 0-100% displayed | Slider |
| `"string-array"` | Array of distinct names (e.g., pin names) | List of text inputs |
| `"select"` | One of the field's `options` | Dropdown list |
| `"schematic-file"` | A saved sheet's text (a sub-circuit) | Load Sheet and Download Sheet, with the sheet's ports counted |
| `"readonly"` | Display only | Static text |

### Config Field Options
```typescript
{
  type: "integer",
  min: 1,           // Minimum value
  max: 100,         // Maximum value
  step: 5,          // Step increment
  label: "Count",   // Display label
  description: "Number of items"  // Tooltip
}
```

A `"string-array"` holds names that key pins or bus lines, so the panel and the
agent's tools refuse an entry that is not spelled as a name or that another
entry has already. `reserved: ["BUS"]` names the device's pins that the list
does not hold, which no entry may take either.

A setting that takes one of a few values is a `"select"` and names them in
`options` (`{ type: "select", options: ["rising", "falling", "both"] }`): the
panel shows a list of them, and the agent's tools take one in any capitals and
refuse anything else. A saved file is not refused for an older value; the
device reads it as it always did, and the list shows none chosen.

A `"schematic-file"` holds a whole saved sheet as text, as the Schematic
device's `schematicJson` does. The panel loads it from a file, refusing one
that carries no circuit, and downloads it again; an agent's
`logic_configure_device` gives the text itself.

A field's `description` is shown under its row in the panel and as the row's
tooltip, so write it for the person setting the field: what the setting does,
in a line.

### Dependent Config Updates (onConfigChange)
When one config field depends on another (e.g., pin names depending on pin count), use `onConfigChange`:

```typescript
onConfigChange: (key, value, currentConfig) => {
  // When busWidth changes, resize the signalNames array
  if (key === "busWidth") {
    const newWidth = value as number;
    const currentNames = (currentConfig.get("signalNames") as string[]) ?? [];

    if (newWidth > currentNames.length) {
      // Expanding: add new default names
      const newNames = [...currentNames];
      for (let i = currentNames.length; i < newWidth; i++) {
        newNames.push(`D${i}`);
      }
      return { signalNames: newNames };
    } else if (newWidth < currentNames.length) {
      // Shrinking: truncate the array
      return { signalNames: currentNames.slice(0, newWidth) };
    }
  }
  return undefined;  // No changes needed
},
```

The callback:
- Is called after each config change made through the property panels
- Receives the changed key, new value, and the device's config as a `ReadonlyMap<string, any>` (already including the change)
- Returns an object with additional config updates, or `undefined` if no updates needed
- Updates are applied by the editor's `applyDeviceConfigChange` helper (`lib/apply-device-config-change.ts`). `LogicRuntime.setConfig` itself only writes the one key, so duplicating a device copies its config verbatim without re-running the cascade

### A Config Key Added Later (getSavedConfigDefaults)
A saved circuit writes every config key a device has. A key given to a device
afterwards is missing from the circuits saved before, and a missing key reads
as its initial value, which is the value for a device placed now. Where a
circuit from before has to go on being what it was, say what the key reads as
in a file that lacks it:

```typescript
getInitialConfig: () => ({ pinout: "datasheet" }),        // a device placed now
getSavedConfigDefaults: () => ({ pinout: "simplified" }), // a file that has no pinout
```

The file readers and `LogicRuntime.fromSerialized` lay these under a saved
device's config (`savedConfig` in `index.ts`). The 74LS630 and 74LS636 use it:
both were stand-ins with pins the parts do not have, and a sheet saved with
one opens as the stand-in it was wired to. A showcase that uses such a device
names the key in the device's `config`, since a showcase is read as a file is.

## Special Behaviors

### Tick-Driven Devices
For devices that need to run every simulation tick (clocks, random generators):

```typescript
getInitialConfig: () => ({
  isTickDriven: true,  // Special flag - runtime calls compute() every tick
}),
```

The per-tick compute runs after the tick's propagation has drained, and its
results are applied on the next tick. During that compute the virtual input
`<TICK>` is present (`context.input.has("<TICK>")`), so a device that is also
computed when its inputs change can tell the two apart — the `SCHEMATIC` device
advances its sub-runtime only on the tick pass. A per-tick result that would
change no output and no state is dropped, so a circuit containing an idle
tick-driven device still reads as settled. Nested sheets settle at any depth;
each level of nesting adds one tick of latency.

A device that times something — a monostable's pulse, an oscillator's period,
an edge detector's one-tick pulse — is tick-driven too, and
`shared/tick-driven.ts` has the pieces (`TICK_INPUT`, `TICK_DRIVEN_CONFIG`,
`TICK_DRIVEN_METADATA`) and the two rules it must keep:

- **Count on the tick pass only.** A count taken on every compute moves with
  each input change and stands still while the inputs are held.
- **Return a count, and an output that follows it, only from the compute that
  changed it.** A result is applied a level after it was computed, so an input
  change can be computed from a count the tick pass has already moved on;
  handing that count back would undo the tick.

### Interactive Devices (Click Handling)

A device whose compute reads a click sets `clickable: true` in its definition.
That is what the agent's catalogue (`logic_list_devices`) says can be clicked;
`clickable.test.ts` clicks every device and fails for one that reacts without
the flag, or has the flag and does not react.

#### Basic Click
For devices with a single clickable action:

```typescript
// In Component:
const handleClick = () => {
  if (mode === "run") {
    onClick?.();  // Triggers <CLICK> virtual input
  }
};

// In compute:
const clicked = context.input.get("<CLICK>");
if (clicked) {
  // Handle the click
}
```

#### Multiple Click Targets
For devices with multiple clickable areas (e.g., DIP switches):

```typescript
// In Component:
const handleSwitch1Click = () => {
  if (mode === "run") {
    onClick?.("switch1");  // Triggers <CLICK:switch1>
  }
};

const handleSwitch2Click = () => {
  if (mode === "run") {
    onClick?.("switch2");  // Triggers <CLICK:switch2>
  }
};

// In compute:
const switch1Clicked = context.input.get("<CLICK:switch1>");
const switch2Clicked = context.input.get("<CLICK:switch2>");
```

### Device Roles

A handful of devices mean something to the runtime itself: net labels join
every label with the same name into one net, sheet ports are the boundary of
a sub-schematic, pull resistors are weak drivers, and a breakpoint stops a
run in Debug mode. The runtime recognises
them by the optional `role` on the definition — never by the registry key —
so renaming a device or adding a second device with the same role needs no
runtime change.

```typescript
role: { kind: "net-label", pin: "P" }   // REFERENCE_POINT
role: { kind: "sheet-input" }            // SHEET_INPUT
role: { kind: "sheet-output" }           // SHEET_OUTPUT
role: { kind: "weak-driver" }            // PULL_UP_RESISTOR, PULL_DOWN_RESISTOR
role: { kind: "breakpoint" }             // BREAKPOINT
```

Each role fixes a small contract the device must honour:

| Role | Contract |
|------|----------|
| `net-label` | Config key `name` names the net; `pin` is the (bidirectional) pin through which the label joins it. Config `busWidth` is compared across the net by validation. |
| `sheet-input` | Config key `label` names the port; the runtime drives it by writing state key `value`, which `compute` echoes to its output. |
| `sheet-output` | Config key `label` names the port; `compute` captures its input into state key `capturedValue`, which the runtime reads. |
| `weak-driver` | Its output only wins on a net when no strong driver is driving (see "Multiple Drivers" under TTL Device Features). |
| `breakpoint` | State key `triggered` is true while its condition holds. A free run in Debug mode stops, and goes back to stepping, when it becomes true (`LogicRuntime.getTriggeredBreakpoints`); Run mode runs through it. |

Ordinary devices omit `role`.

## Device State

Internal state persists across compute cycles. Keys starting with `$` are
runtime-only: they are never written to a file, never restored from one, and
never shown in the compute log — use them for live objects such as a sub-sheet's
runtime (`$internalRuntime`). `reset()` clears them like any other state.

```typescript
getInitialState: () => ({
  counter: 0,
  lastValue: false,
}),

compute: (context) => {
  let counter = context.state.get("counter") ?? 0;
  counter++;

  return [{
    ticks: 0,
    output: { OUT: counter > 5 },
    state: { counter },  // Updated state
  }];
},
```

## Compute Function

The `compute` function receives a `DeviceContext` and returns `ComputeResults`:

```typescript
compute: (context: DeviceContext): ComputeResults => {
  // Read inputs (already inverted if pin is configured as inverted)
  const inputA = context.input.get("A");

  // Read config
  const threshold = context.config.get("threshold") ?? 0.5;

  // Read state
  const prevValue = context.state.get("prevValue") ?? false;

  // Compute output
  const output = inputA === true;

  // Return results (can schedule multiple outputs at different times)
  return [
    {
      ticks: 0,           // Next level (0 or 1), or the n-th tick from now (2 and up)
      output: { OUT: output },
      state: { prevValue: output },  // Optional state update
    },
  ];
},
```

### Propagation and `ticks`

One call to `loop()` is one tick. A tick drains propagation to quiescence:
every pending update is processed level by level — an update produced while a
level runs joins the next level of the same tick — until nothing is left, so a
combinational path settles in one tick however many gates deep it is. Clocks
(tick-driven devices) compute after the drain and their results are processed
next tick, which keeps every clock edge one tick apart.

The `ticks` field on a result is a delay:

- `ticks: 0` or `1` — apply on the next level (the common case; use `0`).
- `ticks: n` with `n >= 2` — apply on the n-th tick from now.

A circuit with no stable state (a ring oscillator, a gate feeding itself) would
drain forever; after 1000 levels the tick ends with work left over and the
runtime reports a `QUEUE_OVERFLOW` warning through `getRuntimeDiagnostics()`
until the circuit settles again. Stepping in the UI runs one level at a time
and completes the tick only when the level drains the queue.

The queue holds 10,000 items. An update that arrives when it is full is
dropped and counted, and the count is an `UPDATES_DROPPED` warning that stays
until the simulation is reset: the queue draining does not bring a dropped
update back.

### Logic Values
- `true` - HIGH signal
- `false` - LOW signal
- `null` - High-Z (floating/disconnected)
- `undefined` - Invalid / Conflict

The last two are not interchangeable. `null` means "nobody is driving this wire": a disabled tri-state output, the receiving side of a transceiver, an open-collector output in its released (high) state. Devices with such outputs must emit `null` there, never `undefined`. The runtime relies on it twice: on a `ttl: true` part a `null` input rests HIGH, the way a floating TTL input does, and when several drivers share a bus the `null` ones drop out of the resolution so the remaining driver wins. `undefined` is reserved for a fault the device cannot resolve - an `undefined` input it has to pass on, or a contradictory control combination the datasheet calls indeterminate - and it propagates downstream as Invalid. A released output reported as `undefined` makes a healthy bus look shorted.

## Component Implementation

```typescript
function MyDeviceComponent({ x, y, mode, context, onClick }: DeviceComponentProps) {
  const inputValue = context.input.get("IN");
  const outputValue = context.output.get("OUT");
  const myConfig = context.config.get("myConfig") ?? defaultValue;

  const handleClick = () => {
    if (mode === "run") {
      onClick?.();
    }
  };

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Device graphics */}
    </g>
  );
}
```

### Display Modes
- `"edit"` - Design mode, no simulation running
- `"run"` - Simulation running, signals visible
- `"debug"` - Simulation with debug features enabled

## PinLine Components

Use the specialized PinLine components for rendering pin connections. These components handle signal coloring and support user-configurable pin options (inversion bubbles, open-collector diamonds).

### InputPinLine

For input pins. Supports optional inversion bubble and termination marker.

```typescript
import { InputPinLine } from "@/tools/logic/lib/devices/shared/InputPinLine";

const inputOpts = context.pinConfig.get("IN") ?? {};

<InputPinLine
  wireX={0}                              // X coordinate of wire endpoint
  wireY={centerY}                        // Y coordinate of wire endpoint
  orientation="left"                     // "left" | "right" | "up" | "down"
  length={PIN_LENGTH}                    // Length of the pin line
  inverted={inputOpts.inverted ?? false} // Read from pinConfig!
  terminated={inputOpts.terminated ?? false}
  value={inputValue}                     // Signal value for coloring
  mode={mode}                            // Display mode
/>
```

### OutputPinLine

For output pins. Supports optional inversion bubble, open-collector diamond, and termination marker.

```typescript
import { OutputPinLine } from "@/tools/logic/lib/devices/shared/OutputPinLine";

const outputOpts = context.pinConfig.get("OUT") ?? {};

<OutputPinLine
  bodyX={WIDTH}                                // X coordinate at device body
  bodyY={centerY}                              // Y coordinate at device body
  orientation="right"                          // "left" | "right" | "up" | "down"
  length={PIN_LENGTH}                          // Length of the pin line
  inverted={outputOpts.inverted ?? false}      // Shows bubble near body
  openCollector={outputOpts.openCollector ?? false}  // Shows diamond near wire
  terminated={outputOpts.terminated ?? false}  // Shows X at wire endpoint
  value={outputValue}                          // Signal value for coloring
  mode={mode}                                  // Display mode
/>
```

### BidirectionalPinLine

For bidirectional pins (switches, transmission gates). Supports all pin options.

```typescript
import { BidirectionalPinLine } from "@/tools/logic/lib/devices/shared/BidirectionalPinLine";

const pinOpts = context.pinConfig.get("P") ?? {};

<BidirectionalPinLine
  x1={0}                                 // Start X (body side)
  y1={centerY}                           // Start Y (body side)
  x2={15}                                // End X (wire side)
  y2={centerY}                           // End Y (wire side)
  value={value}                          // Signal value for coloring
  mode={mode}                            // Display mode
  inverted={pinOpts.inverted ?? false}   // Shows bubble near body
  openCollector={pinOpts.openCollector ?? false}  // Shows diamond near wire
  terminated={pinOpts.terminated ?? false}  // Shows X at wire endpoint
  orientation="right"                    // Optional, auto-detected if omitted
/>
```

### Orientation Values

- `"left"` - Wire extends to the left of the body (typical for inputs)
- `"right"` - Wire extends to the right of the body (typical for outputs)
- `"up"` - Wire extends upward (e.g., GND pin)
- `"down"` - Wire extends downward (e.g., VCC pin)

### Important: Always Use pinConfig

**CRITICAL**: Always read pin options from `context.pinConfig`, never hardcode `false`:

```typescript
// CORRECT - reads user configuration
const inputOpts = context.pinConfig.get("IN") ?? {};
const outputOpts = context.pinConfig.get("OUT") ?? {};

<InputPinLine
  inverted={inputOpts.inverted ?? false}
  terminated={inputOpts.terminated ?? false}
  // ...
/>

<OutputPinLine
  inverted={outputOpts.inverted ?? false}
  openCollector={outputOpts.openCollector ?? false}
  terminated={outputOpts.terminated ?? false}
  // ...
/>

// WRONG - ignores user configuration
inverted={false}
openCollector={false}
terminated={false}
```

This ensures users can configure pin options through the property panel for any device.

## Showcase Schematics

Optional demo circuit shown in the device catalog:

```typescript
showcaseSchematic: {
  title: "My Device Demo",
  description: "Demonstrates how this device works",
  width: 300,
  height: 200,
  schematic: {
    version: 1,
    nextDeviceId: 3,
    devices: [
      { id: "D0", type: "VCC", x: 50, y: 80 },
      { id: "D1", type: "MY_DEVICE", x: 120, y: 80 },
      { id: "D2", type: "LED", x: 200, y: 80 },
    ],
    connections: [
      { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName: "IN" } },
      { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "IN" } },
    ],
  },
},
```

## Device Test Cases

Devices can include automated test cases to verify their behavior. These tests are run by the DeviceTestRunner and can validate both combinational (truth table) and sequential (sequence) logic.

### Adding Test Cases

Add a `testCases` property to your device definition:

```typescript
export const MY_DEVICE_DEFINITION: DeviceDefinition = {
  displayName: "My Device",
  // ... other properties ...

  testCases: {
    truthTable: [...],  // For combinational logic
    sequences: [...],   // For sequential logic
  },
};
```

### Truth Table Tests

For combinational logic devices (gates, buffers, etc.), define input/output expectations:

```typescript
testCases: {
  truthTable: [
    {
      description: "Both HIGH -> HIGH",
      inputs: { IN0: true, IN1: true },
      expectedOutputs: { Y: true },
      ticksToSettle: 10,  // Optional, default 10
    },
    {
      description: "First HIGH, second LOW -> LOW",
      inputs: { IN0: true, IN1: false },
      expectedOutputs: { Y: false },
    },
    // ... more test cases
  ],
},
```

**Truth Table Fields:**
- `description` (optional) - What this test validates
- `inputs` - Pin name -> value mapping for inputs
- `expectedOutputs` - Pin name -> expected value mapping
- `ticksToSettle` (optional) - Ticks to wait before checking outputs (default: 10)

### Sequence Tests

For sequential logic devices (flip-flops, counters, etc.), define step-by-step behavior:

```typescript
testCases: {
  sequences: [
    {
      description: "Rising edge captures D",
      config: { asyncClearPreset: true },  // Optional config overrides
      steps: [
        { tick: 0, inputs: { D: true, CLK: false, CLR: false, PRE: false } },
        { tick: 1, inputs: { CLK: true }, expectedOutputs: { Q: true, QB: false } },
        { tick: 2, inputs: { D: false, CLK: false } },
        { tick: 3, inputs: { CLK: true }, expectedOutputs: { Q: false, QB: true } },
      ],
    },
    // ... more sequences
  ],
},
```

**Sequence Fields:**
- `description` - What this sequence tests
- `config` (optional) - Device config overrides for this sequence
- `steps` - Array of test steps

**Step Fields:**
- `tick` - Tick number when this step executes
- `inputs` (optional) - Inputs to apply at this tick
- `expectedOutputs` (optional) - Outputs to verify at this tick
- `expectedState` (optional) - Internal state to verify

### Running Device Tests

From the command line:

```bash
# Run all device tests
npm run test:devices

# Run tests in watch mode
npm run test:watch

# Run with coverage
npm run test:coverage
```

Programmatically:

```typescript
import { runDeviceTests, runAllDeviceTests } from "@/tools/logic/lib/testing/DeviceTestRunner";

// Test a specific device
const result = runDeviceTests("AND");
console.log(result.passed);  // true/false

// Test all devices with test cases
const allResults = runAllDeviceTests();
```

### Example: Buffer Test Cases

```typescript
testCases: {
  truthTable: [
    { description: "HIGH in, HIGH out", inputs: { IN: true }, expectedOutputs: { OUT: true } },
    { description: "LOW in, LOW out", inputs: { IN: false }, expectedOutputs: { OUT: false } },
    { description: "NULL in, NULL out", inputs: { IN: null }, expectedOutputs: { OUT: null } },
  ],
},
```

### Example: D Flip-Flop Test Cases

```typescript
testCases: {
  sequences: [
    {
      description: "Rising edge captures D=HIGH",
      steps: [
        { tick: 0, inputs: { D: true, CLK: false, CLR: false, PRE: false } },
        { tick: 1, inputs: { CLK: true }, expectedOutputs: { Q: true, QB: false } },
      ],
    },
    {
      description: "Async clear resets Q",
      steps: [
        { tick: 0, inputs: { D: true, CLK: false, CLR: false, PRE: false } },
        { tick: 1, inputs: { CLK: true }, expectedOutputs: { Q: true } },
        { tick: 2, inputs: { CLK: false } },
        { tick: 3, inputs: { CLR: true }, expectedOutputs: { Q: false, QB: true } },
      ],
    },
  ],
},
```

## Registering a Device

After creating your device file, register it in `index.ts`:

```typescript
// Add import
import { MY_DEVICE_DEFINITION } from "@/tools/logic/lib/devices/my-device";

// Add to DEVICE_INDEX
export const DEVICE_INDEX: Record<string, DeviceDefinition> = {
  // ... existing devices
  MY_DEVICE: MY_DEVICE_DEFINITION,
};
```

### Registering 74xx Series Devices

74xx series devices are organized in subfolders under `74xx/`. To add a new 74xx device:

1. Create the device file in the appropriate subfolder (e.g., `74xx/gates/74ls999.tsx`)
2. Describe its pins once as a `DipPinTable`, render through `DipPackage` and return `dipLayout(table)` from `getLayout` (see "DIP Packages (74xx series)")
3. Set the category to the appropriate 74xx subcategory (e.g., `"74xx-gates"`)
4. Add the definition to the subfolder's registry object (`74xx/gates/index.ts`)
5. Make sure the subfolder's registry is aggregated by the 74xx registry (`74xx/index.ts`), which `DEVICE_INDEX` includes

**Folder structure:**
```
devices/
  74xx/
    gates/           # Logic gates (NAND, NOR, AND, OR, XOR, NOT, etc.)
      74ls00.tsx
      index.ts       # Registry object for gates
    buffers/         # Buffers, line drivers, transceivers
    flip-flops/      # Edge-triggered flip-flops
    latches/         # Level-sensitive latches
    counters/        # Counter ICs
    registers/       # Shift registers, storage registers
    mux/             # Multiplexers, demultiplexers, data selectors
    encoders/        # Encoders, decoders, BCD-to-7seg
    arithmetic/      # ALUs, adders, comparators, parity generators
    memory/          # Register files, small RAMs
    special/         # Monostables, VCOs, error detection/correction
    index.ts         # Registry aggregating all subcategories
```

## Basic vs Advanced Devices

The `isBasic` property controls whether a device appears in "Simple" or "Advanced" mode in the device catalog:

```typescript
export const MY_DEVICE_DEFINITION: DeviceDefinition = {
  displayName: "My Device",
  isBasic: true,  // Appears in Simple mode
  // ...
};
```

- `isBasic: true` - Device is shown in both Simple and Advanced modes
- `isBasic: false` or omitted - Device is only shown in Advanced mode

### Basic Devices (isBasic: true)

These are fundamental devices for basic logic design:
- **Buffers**: Buffer, Inverter
- **Gates**: AND, OR, NAND, NOR, XOR, XNOR (all support 2-8 inputs)
- **Sources**: VCC, GND, Value Toggle
- **Indicators**: LED
- **Switches**: Push Button, SPST Switch
- **Flip-Flops**: D Flip-Flop
- **Passive**: Reference Point

### Advanced Devices

Everything else: tri-state buffers, multiplexers, clocks, random generators, transmission gates, etc.

## Categories

Available device categories:

### Basic Categories
- `"buffers"` - Buffers, inverters, tri-state, bus drivers
- `"gates"` - Logic gates (AND, OR, XOR, NAND, NOR, XNOR, AOI, OAI)
- `"flip-flops"` - Latches and flip-flops (RS, D, JK, T, gated latches)
- `"sources"` - Power sources (VCC, GND)
- `"generators"` - Clocks, random generators, test inputs
- `"indicators"` - LEDs, lamps, value displays
- `"mux"` - Multiplexers and demultiplexers (2-to-1, N-to-1, 1-to-N)
- `"switches"` - Buttons, toggles (push button, SPST, SPDT)
- `"passive"` - Resistors, diodes, reference points
- `"sheet"` - Sheet I/O devices for sub-schematics
- `"bus"` - Bus maker/splitter devices for multi-signal connections
- `"counters"` - Binary counters, up/down counters
- `"registers"` - Shift registers (SISO, SIPO, PISO, universal)
- `"arithmetic"` - Adders, comparators (half adder, full adder, magnitude comparator)
- `"encoders"` - Encoders and decoders (priority encoder, BCD-to-7seg, N-to-M decoder)
- `"memory"` - RAM, ROM, FIFO, Stack
- `"timing"` - Edge detectors, timing utilities
- `"displays"` - 7-segment displays
- `"inputs"` - DIP switches, input arrays
- `"debug"` - Debug utilities (constant source, breakpoint)

### 74xx Series Categories
The 74xx series devices are organized into specific subcategories:
- `"74xx"` - Legacy/fallback category for uncategorized 74xx devices
- `"74xx-gates"` - Logic gates (00, 02, 04, 08, 10, 14, 20, 27, 30, 32, 86, etc.)
- `"74xx-buffers"` - Buffer ICs and transceivers (125, 126, 240-245, 365-368, 465-468, 533, 534, 541)
- `"74xx-flip-flops"` - Flip-flop ICs (71-78, 107, 109, 112-114)
- `"74xx-latches"` - Latch ICs (75, 77, 100, 116, 175, 279, 373-379)
- `"74xx-counters"` - Counter ICs (90, 92, 93, 160-163, 168, 169, 176, 177, 190-197, 390, 393, 490)
- `"74xx-registers"` - Register ICs (91, 95-97, 164-166, 173, 174, 178, 179, 194-199, 259, 273, 295, 299, 322, 323, 376, 399, 595)
- `"74xx-mux"` - Multiplexer ICs (150-158, 251, 253, 257, 258, 298, 352, 353)
- `"74xx-encoders"` - Encoder/decoder ICs (42-49, 137-139, 145, 147, 148, 154, 247, 248)
- `"74xx-arithmetic"` - Arithmetic ICs (82, 83, 85, 180-183, 261, 274, 280, 283-285, 381, 382, 682-689)
- `"74xx-memory"` - Memory ICs (170, 189, 219, 289, 670, 871, 873)
- `"74xx-special"` - Special function ICs (monostables, VCOs, error detection: 121-124, 167, 221, 630, 636)

## TTL Device Features

The device system supports TTL-specific behavior for realistic simulation of 74xx series devices.

### TTL Floating Inputs

Set `ttl: true` on the device definition to enable TTL floating input behavior. When enabled, all unconnected (null) input pins will read as HIGH, simulating the behavior of real TTL circuits where floating inputs rise to approximately 1.4V (interpreted as logic HIGH).

```typescript
export const MY_74XX_DEVICE: DeviceDefinition = {
  displayName: "74LS00",
  category: "74xx-gates",
  ttl: true,  // Floating inputs default to HIGH
  // ...
};
```

### Output Fanout Limits

Set `fanout: N` on the device definition to specify the maximum number of inputs an output can drive. When any output pin exceeds this limit, a validation warning appears in the issues panel.

```typescript
export const MY_74XX_DEVICE: DeviceDefinition = {
  displayName: "74LS00",
  category: "74xx-gates",
  fanout: 10,  // Standard TTL fanout limit
  // ...
};
```

**Common fanout values:**
- `fanout: 10` - Standard TTL / LS TTL
- `fanout: 20` - HC/HCT series (CMOS compatible)
- `fanout: 0` or omit - Unlimited (default)

### Multiple Drivers

A pin may be driven by several outputs — a tri-state bus, open-collector
outputs wired together, a pull-up behind an open-collector driver. The runtime
combines the drivers each time one of them changes:

- High-Z (`null`) drivers take no part. With no driver the pin rests (HIGH on a
  TTL input, High-Z otherwise).
- Drivers that agree give their value; two drivers that disagree, or any
  Invalid driver, make the pin Invalid (`undefined`).
- A `weak-driver` (pull-up, pull-down) is consulted only when no ordinary
  driver is driving, so it never fights an open-collector output.
- Bus pins resolve signal by signal.

`validate()` reports `MULTIPLE_DRIVERS` as a warning when two or more
push-pull outputs share a pin; open-collector outputs wired together are the
wired-AND idiom and are not reported. Devices that can release a pin must emit
`null` for High-Z, not `undefined` — see "Logic Values".

### 74xx Series Defaults

All 74xx series devices in this codebase have:
- `ttl: true` - Floating inputs default to HIGH
- `fanout: 10` - Standard TTL fanout limit
- One `DipPinTable` as the single source of pin positions: `getLayout: () => dipLayout(PIN_TABLE)` and a component that renders `DipPackage` (see "DIP Packages (74xx series)")

## Bus Pins and Multi-Signal Connections

Pins can carry multiple signals (a "bus") instead of a single bit. Bus pins are defined by adding a `width` property to the pin definition.

### Pin Width Types

```typescript
export type PinWidth = number | string[];
```

- `undefined` - Single-bit (scalar) signal (default)
- `number` - Creates indexed signals (0 to width-1), e.g., width=4 → signals "0", "1", "2", "3"
- `string[]` - Creates named signals, e.g., ["D0", "D1", "D2", "D3"]

### Defining Bus Pins

```typescript
const PIN_CONFIG: PinConfiguration = {
  // Single-bit input (no width property)
  IN: { x: -20, y: 0, direction: "input" },

  // 4-bit bus output with named signals
  BUS: {
    x: 70,
    y: 0,
    direction: "output",
    initiator: false,
    width: ["D0", "D1", "D2", "D3"],  // Named signals
  },

  // 8-bit indexed bus input
  DATA: {
    x: -20,
    y: 20,
    direction: "input",
    width: 8,  // Creates signals "0" through "7"
  },
};
```

A bus carries its lines by name. Two bus pins of different widths cannot be
wired together (`BUS_WIDTH_MISMATCH`, an error). Two of one width that name
the same lines are matched by name, in any order. Two that do not are
matched by position, the first line to the first, and `validate()` warns
with `BUS_SIGNAL_MISMATCH`. A device's compute always sees a bus input in
its own pin's line names.

### Bus Value Types

```typescript
// Single-bit value
export type LogicValue = boolean | null | undefined;

// Bus value - record of named signals
export type BusValue = Record<string, LogicValue>;

// Unified signal value (single-bit or bus)
export type SignalValue = LogicValue | BusValue;
```

### Working with Bus Values in Compute

```typescript
import { isBusValue, SINGLE_BIT_KEY } from "@/tools/logic/lib/types";
import { getSingleInput, getBusInput } from "@/tools/logic/lib/utils";

compute: (context: DeviceContext): ComputeResults => {
  // Reading a bus input
  const busInput = context.input.get("BUS");
  if (isBusValue(busInput)) {
    const d0 = busInput["D0"];  // Get individual signal
    const d1 = busInput["D1"];
  }

  // Using helper to get single-bit (throws if bus)
  const singleValue = getSingleInput(context.input, "IN");

  // Creating bus output
  const busOutput: BusValue = {
    D0: true,
    D1: false,
    D2: null,
    D3: true,
  };

  return [{
    ticks: 0,
    output: { BUS: busOutput },
  }];
},
```

### Bus Devices

Two built-in devices for working with buses:

**Bus Maker (`BUS_MAKER`)**
- Combines multiple single-bit inputs into a bus output
- Configurable bus width (2-16 signals)
- Each input pin corresponds to one signal in the output bus

**Bus Splitter (`BUS_SPLITTER`)**
- Splits a bus input into multiple single-bit outputs
- Configurable bus width (2-16 signals)
- Each output pin corresponds to one signal from the input bus

### Bus Wire Visualization

- Bus wires are rendered 4px thick (vs 2px for single-bit)
- Diagonal slash marks (//) appear along bus wires
- Bus width is shown as a label [4] near the wire
- Wire color reflects signal states:
  - Green: All signals HIGH
  - Gray: All signals LOW
  - Purple: Mixed signals (some HIGH, some LOW)
  - Yellow: Any invalid signal
  - Blue: All High-Z

### Bus Width Validation

Connections between pins with different bus widths are rejected. The runtime validates:
- Source and target pins must have matching widths
- Single-bit pins can only connect to other single-bit pins
- 4-bit bus pins can only connect to other 4-bit bus pins

## Utility Functions

Import from `@/tools/logic/lib/utils`:

```typescript
import {
  getDisplayColor,    // Get wire color based on signal value and mode
  getRawInput,        // Get input value before inversion
  isRisingEdge,       // Detect LOW→HIGH transition
  isFallingEdge,      // Detect HIGH→LOW transition

  // Bus utilities
  getSingleInput,     // Get single-bit input (throws if bus)
  getBusInput,        // Get bus input (wraps single-bit if needed)
  mergeBusValues,     // Merge multiple bus values
  formatBusValue,     // Format bus value for display (hex/binary)
  getSignalValueColor, // Get color for SignalValue (single or bus)
} from "@/tools/logic/lib/utils";
```

## Sheet I/O Devices

Sheet devices enable creating sub-schematics that can be embedded as reusable components.

### Sheet Input (`SHEET_INPUT`)

External input interface for sub-schematics. The device's value can be set externally by:
- A parent `SCHEMATIC` device
- The Sheet Test panel

```typescript
// Sheet Input state structure
{
  value: boolean  // Set externally, drives the OUT pin
}
```

The `OUT` pin has `initiator: true`, meaning it drives signals when the value changes.

### Sheet Output (`SHEET_OUTPUT`)

External output interface for sub-schematics. Captures the input signal to state:

```typescript
// Sheet Output state structure
{
  capturedValue: LogicValue  // Read by parent after tick
}
```

### Schematic Device (`SCHEMATIC`)

A black-box device that embeds another schematic as a sub-circuit.

**Configuration:**
- `schematicJson` - JSON string of the embedded schematic
- `name` - Display name for the device (default: "SUB")

**Dynamic Pins:**
Pins are automatically generated from SHEET_INPUT and SHEET_OUTPUT devices in the embedded schematic:
- SHEET_INPUT devices create input pins on the left
- SHEET_OUTPUT devices create output pins on the right
- Pin names match the sheet device labels

**Example usage:**

1. Create a schematic with SHEET_INPUT and SHEET_OUTPUT devices
2. Copy the schematic JSON
3. Add a SCHEMATIC device and paste the JSON into `schematicJson` config
4. The device will show pins matching the sheet labels

**Compute Logic:**
1. Input values are pushed to corresponding SHEET_INPUT devices
2. One tick of the internal runtime is executed
3. Output values are read from SHEET_OUTPUT devices

**Error Handling:**
If the JSON is invalid or cannot be parsed, the device shows an error state and all outputs return `undefined`.

### Sheet Test Panel

The Sheet Test panel (bottom panel tab) allows testing sheet I/O devices:

1. **Test Script Table** - Define input sequences at specific ticks
2. **Output Log** - Track output changes with timestamps
3. **Controls** - Run, step, reset, and clear test scripts

The panel appears automatically when SHEET_INPUT devices are present in the schematic.

### LogicRuntime Sheet Helpers

The LogicRuntime provides helper methods for sheet devices:

```typescript
// Set value on a SHEET_INPUT device
runtime.setSheetInputValue(deviceId: DeviceId, value: LogicValue): void

// Get captured value from a SHEET_OUTPUT device
runtime.getSheetOutputValue(deviceId: DeviceId): LogicValue

// Get all SHEET_INPUT devices with labels
runtime.getSheetInputDevices(): Array<{ deviceId: DeviceId; label: string }>

// Get all SHEET_OUTPUT devices with labels
runtime.getSheetOutputDevices(): Array<{ deviceId: DeviceId; label: string }>
```

## Reference Points

Reference points are named virtual connection points that allow multiple devices to share the same electrical signal without physical wires. All reference points with the same name act as if connected by an invisible wire.

### Use Cases

- **Power distribution**: Create VCC/GND rails without wire clutter
- **Clock signal distribution**: Distribute a clock signal to multiple components
- **Reset lines**: Connect reset signals across the schematic
- **Any signal that needs to go to multiple places**

### Configuration

| Property | Type | Description |
|----------|------|-------------|
| `name` | string | Reference point identifier. All points with the same name are connected. |
| `busWidth` | integer (1-16) | Number of signals. 1 = single-bit, >1 = bus. |
| `signalNames` | string[] | Names of signals in the bus (only used when busWidth > 1). |

### How It Works

1. Create two or more reference points with the same `name`
2. Connect a signal source (e.g., VCC) to one reference point
3. Connect signal consumers (e.g., LEDs) to the other reference points
4. The signal propagates through the virtual connection

```
   VCC ──o REF "CLK" o         o REF "CLK" o── LED1

                               o REF "CLK" o── LED2
```

### Bus Support

Reference points support bus signals for multi-bit connections:

1. Set `busWidth` to the number of signals (e.g., 4 for a 4-bit bus)
2. Configure `signalNames` if you want custom names (defaults to D0, D1, D2, ...)
3. All reference points with the same name must have matching bus widths

### Validation

The runtime validates reference points:
- **Warning**: "Orphan reference point" - A reference point with no matching pair
- **Error**: "Reference point width mismatch" - Reference points with the same name have different bus widths

### Example: Power Distribution

```typescript
// VCC rail without wires
{ id: "D0", type: "REFERENCE_POINT", x: 50, y: 50, config: { name: "VCC", busWidth: 1 } },
{ id: "D1", type: "VCC", x: 10, y: 50 },
// ... elsewhere in the schematic
{ id: "D5", type: "REFERENCE_POINT", x: 200, y: 150, config: { name: "VCC", busWidth: 1 } },
{ id: "D6", type: "LED", x: 240, y: 150 },
// Connection: D1 -> D0, D5 -> D6
// The LED lights up even though there's no direct wire from VCC
```

## Example: Complete Device

See existing devices for complete examples:
- Simple: `buffer.tsx`, `inverter.tsx`
- Variable-input: `and-gate.tsx`, `or-gate.tsx`
- With config: `gated-clock.tsx`, `free-random.tsx`
- Interactive: `push-button.tsx`, `value-toggle.tsx`, `dip-switch.tsx`
- Flip-flops: `d-flip-flop.tsx`, `jk-flip-flop.tsx`, `t-flip-flop.tsx`
- Sheet I/O: `sheet-input.tsx`, `sheet-output.tsx`, `schematic-device.tsx`
- Reference points: `reference-point.tsx`
- Counters: `counter.tsx`
- Registers: `shift-register.tsx`
- Arithmetic: `half-adder.tsx`, `full-adder.tsx`, `comparator.tsx`
- Encoders/Decoders: `decoder.tsx`, `priority-encoder.tsx`, `bcd-to-7seg.tsx`
- Memory: `ram.tsx`, `rom.tsx`, `fifo.tsx`, `stack.tsx`
- Timing: `edge-detector.tsx`
- Displays: `seven-segment-display.tsx`
- 74xx Gates: `74xx/gates/74ls00.tsx`, `74xx/gates/74ls04.tsx`, `74xx/gates/74ls86.tsx`
- 74xx Flip-Flops: `74xx/flip-flops/74ls74.tsx`, `74xx/flip-flops/74ls76.tsx`
- 74xx Counters: `74xx/counters/74ls163.tsx`, `74xx/counters/74ls193.tsx`
- 74xx Encoders: `74xx/encoders/74ls138.tsx`, `74xx/encoders/74ls47.tsx`
- 74xx Registers: `74xx/registers/74ls164.tsx`, `74xx/registers/74ls595.tsx`
