"use client";

/**
 * Value Toggle device definition
 * An initiator device that outputs configurable LogicValue values, cycling through them on click
 *
 * The values are set as letters, in the order a click goes through them:
 * H (HIGH), L (LOW), Z (High-Z) and X (Invalid), "HL" on a toggle placed
 * now. They were a list the panel showed and could not change, so every
 * toggle was HIGH and LOW; and a list cannot keep an Invalid in a file,
 * where its `undefined` becomes null, which is High-Z. A circuit saved with
 * a list goes by it for as long as its letters are not set.
 */

import type { DeviceContext, PinConfiguration, ParsedJSONDevice, ComputeResults, LogicValue } from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps, ConfigMetadata } from "@/tools/logic/lib/devices/device-definition";
import { OutputPinLine } from "@/tools/logic/lib/devices/shared/OutputPinLine";
import { getDisplayValueColor, readPinValue } from "@/tools/logic/lib/utils";

const WIDTH = 40;
const HEIGHT = 30;
const PIN_LENGTH = 15;

const PIN_CONFIG: PinConfiguration = {
  OUT: { x: WIDTH, y: HEIGHT / 2, direction: "output", initiator: true },
};

// Value labels for display
const VALUE_LABELS: Record<string, string> = {
  true: "H", // HIGH
  false: "L", // LOW
  null: "Z", // High-Z
  undefined: "X", // Invalid/Conflict
};

// Value colors for visual feedback
const VALUE_COLORS: Record<string, string> = {
  true: "#22c55e", // Green for HIGH
  false: "#374151", // Dark gray for LOW
  null: "#6b7280", // Gray for High-Z
  undefined: "#ef4444", // Red for Invalid
};

/** What each letter of `values` stands for. */
const VALUE_OF_LETTER: Record<string, LogicValue> = { H: true, L: false, Z: null, X: undefined };

/** The letters of a toggle placed now: HIGH, then LOW. */
const DEFAULT_VALUES = "HL";

/** The most values a click goes through. */
const MAX_VALUES = 8;

/** As much of a text as is read for letters. It may come from a file, of any length. */
const MAX_TEXT = 64;

/** A text as the letters the device keeps: H, L, Z and X in upper case, eight at most, and HL where none is left. */
function lettersOf(text: unknown): string {
  if (typeof text !== "string") return DEFAULT_VALUES;
  const letters = [...text.slice(0, MAX_TEXT).toUpperCase()].filter((letter) => Object.hasOwn(VALUE_OF_LETTER, letter));
  return letters.slice(0, MAX_VALUES).join("") || DEFAULT_VALUES;
}

/**
 * The values a click goes through. A circuit saved before the toggle had
 * letters has a list (`enabledValues`), and goes by it until its letters
 * are set, which empties the list.
 */
function valuesOf(config: ReadonlyMap<string, unknown>): LogicValue[] {
  const list = config.get("enabledValues");
  if (Array.isArray(list) && list.length > 0) return list as LogicValue[];
  return [...lettersOf(config.get("values"))].map((letter) => VALUE_OF_LETTER[letter]);
}

/**
 * The toggle's place in its values. A place past the end goes round, and
 * anything that is no place is the first: the body and the output read it
 * here, where the body went round and the output did not.
 */
function placeIn(values: readonly LogicValue[], state: ReadonlyMap<string, unknown>): number {
  const index = state.get("currentIndex");
  return typeof index === "number" && Number.isInteger(index) && index >= 0 ? index % values.length : 0;
}

function getValueKey(value: LogicValue): string {
  if (value === true) return "true";
  if (value === false) return "false";
  if (value === null) return "null";
  return "undefined";
}

function ValueToggleComponent({ x, y, mode, context, onClick }: DeviceComponentProps) {
  const values = valuesOf(context.config);
  const currentValue = values[placeIn(values, context.state)];

  const outputOpts = context.pinConfig.get("OUT") ?? {};

  // The stub and its dot are the wire's side of the bubble: what the pin drives. The face shows the value chosen.
  const drivenValue = readPinValue(context, "output", "OUT");
  const outputColor = getDisplayValueColor(drivenValue, mode);
  const valueKey = getValueKey(currentValue);
  const valueLabel = VALUE_LABELS[valueKey];
  const valueColor = VALUE_COLORS[valueKey];

  const handleClick = () => {
    if (mode === "run") {
      onClick?.();
    }
  };

  const centerX = (WIDTH - PIN_LENGTH) / 2;
  const centerY = HEIGHT / 2;

  return (
    <g transform={`translate(${x}, ${y})`} style={{ cursor: mode === "run" ? "pointer" : "default" }} onClick={handleClick}>
      {/* Output wire (to right) */}
      <OutputPinLine
        bodyX={WIDTH - PIN_LENGTH}
        bodyY={centerY}
        orientation="right"
        length={PIN_LENGTH}
        inverted={outputOpts.inverted ?? false}
        openCollector={outputOpts.openCollector ?? false}
        terminated={outputOpts.terminated ?? false}
        value={drivenValue}
        mode={mode}
      />

      {/* Rectangle body */}
      <rect
        x={0}
        y={0}
        width={WIDTH - PIN_LENGTH}
        height={HEIGHT}
        fill={valueColor}
        stroke="white"
        strokeWidth={2}
        rx={4}
        ry={4}
      />

      {/* Value label */}
      <text
        x={centerX}
        y={centerY + 5}
        fill="white"
        fontSize={16}
        fontWeight="bold"
        textAnchor="middle"
        style={{ userSelect: "none" }}
      >
        {valueLabel}
      </text>

      {/* Connection dot at output */}
      <circle cx={WIDTH} cy={centerY} r={3} fill={outputColor} />
    </g>
  );
}

export const VALUE_TOGGLE_DEFINITION: DeviceDefinition = {
  displayName: "Value Toggle",
  description: "Click to cycle through values",
  isBasic: true,
  category: "sources",
  clickable: true,

  getLayout: () => ({
    width: WIDTH,
    height: HEIGHT,
    pins: PIN_CONFIG,
  }),

  getInitialConfig: () => ({ values: DEFAULT_VALUES }),

  getConfigMetadata: (): ConfigMetadata => ({
    values: { type: "string", label: "Values", description: "What a click goes through, in order: H (HIGH), L (LOW), Z (High-Z), X (Invalid). Up to eight." },
    // Only on a toggle from a circuit saved with a list.
    enabledValues: { type: "readonly", label: "Enabled Values" },
  }),

  // The letters are kept as letters, and take over from a saved list.
  onConfigChange: (key, value) => (key === "values" ? { values: lettersOf(value), enabledValues: [] } : undefined),

  getInitialState: () => ({ currentIndex: 0 }),

  verifyJSONConfig: (_version: number, _device: ParsedJSONDevice) => ({ success: true }),

  compute: (context: DeviceContext): ComputeResults => {
    const values = valuesOf(context.config);
    let currentIndex = placeIn(values, context.state);

    // Handle virtual click input - cycle to next value
    const clicked = context.input.get("<CLICK>");
    if (clicked) {
      currentIndex = (currentIndex + 1) % values.length;
    }

    const currentValue = values[currentIndex];

    return [
      {
        ticks: 0,
        output: { OUT: currentValue },
        state: clicked ? { currentIndex } : undefined,
      },
    ];
  },

  Component: ValueToggleComponent,

  testCases: {
    sequences: [
      {
        description: "Values HLZ: a third click reaches High-Z, a fourth is HIGH again",
        config: { values: "HLZ" },
        steps: [
          { tick: 0, inputs: {}, expectedOutputs: { OUT: true } },
          { tick: 1, inputs: { "<CLICK>": true }, expectedOutputs: { OUT: false } },
          { tick: 2, inputs: { "<CLICK>": true }, expectedOutputs: { OUT: null } },
          { tick: 3, inputs: { "<CLICK>": true }, expectedOutputs: { OUT: true } },
        ],
      },
      {
        // The body showed LOW for this, and the output was Invalid.
        description: "A place past the end goes round: 5 of two values is the second",
        initialState: { currentIndex: 5 },
        steps: [
          { tick: 0, inputs: {}, expectedOutputs: { OUT: false } },
        ],
      },
      {
        description: "Initial state outputs first enabled value (HIGH)",
        steps: [
          { tick: 0, inputs: {}, expectedOutputs: { OUT: true } },
        ],
      },
      {
        description: "Click cycles to next value (LOW)",
        steps: [
          { tick: 0, inputs: {}, expectedOutputs: { OUT: true } },
          { tick: 1, inputs: { "<CLICK>": true } },
          { tick: 2, inputs: {}, expectedOutputs: { OUT: false } },
        ],
      },
      {
        description: "Click again cycles back to HIGH",
        steps: [
          { tick: 0, inputs: { "<CLICK>": true } },
          { tick: 1, inputs: {}, expectedOutputs: { OUT: false } },
          { tick: 2, inputs: { "<CLICK>": true } },
          { tick: 3, inputs: {}, expectedOutputs: { OUT: true } },
        ],
      },
    ],
  },
};
