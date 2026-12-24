"use client";

/**
 * Schematic Device definition
 * A black-box device that embeds another schematic as a sub-circuit.
 * Pins are dynamically generated from SHEET_INPUT and SHEET_OUTPUT devices.
 */

import type {
  DeviceContext,
  PinConfiguration,
  ComputeResults,
  DeviceId,
  SignalValue,
  SerializedRuntime,
} from "@/tools/logic/lib/types";
import type {
  DeviceDefinition,
  DeviceComponentProps,
  ConfigMetadata,
  DeviceLayout,
} from "@/tools/logic/lib/devices/device-definition";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { NOT_A_SCHEMATIC_MESSAGE, unwrapRuntime } from "@/tools/logic/lib/saved-schematic";
import { getDeviceDefinition, oversizedConfig } from "@/tools/logic/lib/devices/index";
import { getDisplayValueColor } from "@/tools/logic/lib/utils";
import { InputPinLine } from "@/tools/logic/lib/devices/shared/InputPinLine";
import { OutputPinLine } from "@/tools/logic/lib/devices/shared/OutputPinLine";
import { errorMessage } from "@/core/lib/errors";

const MIN_WIDTH = 60;
const MIN_HEIGHT = 40;
const PIN_LENGTH = 15;
const PIN_SPACING = 20;
const PADDING = 10;

/**
 * Parsed sheet device info
 */
interface SheetDeviceInfo {
  deviceId: DeviceId;
  label: string;
}

/**
 * Result of parsing schematic config
 */
/** The live sub-runtime, keyed on the JSON it was built from. Runtime-only state. */
interface InternalRuntime {
  json: string;
  runtime: LogicRuntime;
}

interface ParsedSchematicConfig {
  sheetInputs: SheetDeviceInfo[];
  sheetOutputs: SheetDeviceInfo[];
  parseError: string | null;
  serializedRuntime: SerializedRuntime | null;
}

const EMPTY_SCHEMATIC: ParsedSchematicConfig = {
  sheetInputs: [],
  sheetOutputs: [],
  parseError: null,
  serializedRuntime: null,
};

/** How many of a sub-sheet's problems its device lists on the parent before it counts the rest. */
const MAX_REPORTED_PROBLEMS = 5;

/** Parse results keyed on the JSON text; bounded, oldest entry evicted first. */
const PARSE_CACHE_LIMIT = 64;
const parseCache = new Map<string, ParsedSchematicConfig>();

/**
 * Parse the schematicJson config to extract sheet I/O devices.
 *
 * Memoised on the JSON string: this is reached from getLayout, the
 * component and compute, i.e. several times per rendered frame per sheet
 * device, and the text only changes when the user edits the config.
 */
export function parseSchematicConfig(schematicJson: string | undefined): ParsedSchematicConfig {
  if (!schematicJson || schematicJson.trim() === "") {
    return EMPTY_SCHEMATIC;
  }
  const cached = parseCache.get(schematicJson);
  if (cached) return cached;
  const parsed = parseSchematicText(schematicJson);
  if (parseCache.size >= PARSE_CACHE_LIMIT) {
    const oldest = parseCache.keys().next().value;
    if (oldest !== undefined) parseCache.delete(oldest);
  }
  parseCache.set(schematicJson, parsed);
  return parsed;
}

function parseSchematicText(schematicJson: string): ParsedSchematicConfig {
  try {
    // A saved document (pasted from a file), a bare runtime or a showcase
    // schematic all carry a circuit; anything else does not.
    const serializedRuntime = unwrapRuntime(JSON.parse(schematicJson));
    if (!serializedRuntime) {
      return {
        sheetInputs: [],
        sheetOutputs: [],
        parseError: NOT_A_SCHEMATIC_MESSAGE,
        serializedRuntime: null,
      };
    }

    // Scan the serialized devices directly rather than constructing a runtime.
    // This function is reached from getLayout, which the engine calls for every
    // device on every validation pass and every render, so building a whole
    // sub-runtime here meant a nested schematic rebuilt itself many times a
    // second. The layout only needs the sheet pins' labels.
    const sheetInputs: Array<{ deviceId: DeviceId; label: string }> = [];
    const sheetOutputs: Array<{ deviceId: DeviceId; label: string }> = [];

    for (const device of serializedRuntime.devices) {
      // Still validate the type, so a schematic naming a device this build does
      // not have reports a parse error rather than silently losing pins.
      const definition = getDeviceDefinition(device.type);
      if (!definition) {
        return {
          sheetInputs: [],
          sheetOutputs: [],
          parseError: `Unknown device type: ${device.type}`,
          serializedRuntime: null,
        };
      }
      // The circuit in here did not come through the file reader, so its
      // sizes are looked at here, before a runtime is built from it.
      const oversized = oversizedConfig(definition, device.config ?? {});
      if (oversized) {
        return {
          sheetInputs: [],
          sheetOutputs: [],
          parseError: `Device '${device.id}': ${oversized}`,
          serializedRuntime: null,
        };
      }
      if (definition.role?.kind === "sheet-input") {
        sheetInputs.push({ deviceId: device.id, label: (device.config?.label as string) ?? "IN" });
      } else if (definition.role?.kind === "sheet-output") {
        sheetOutputs.push({ deviceId: device.id, label: (device.config?.label as string) ?? "OUT" });
      }
    }

    sheetInputs.sort((a, b) => a.label.localeCompare(b.label));
    sheetOutputs.sort((a, b) => a.label.localeCompare(b.label));

    // A port is a pin of this device, and its pins are keyed by label: two
    // ports with one label, on one side or across the two, were one pin, the
    // second in place of the first without a word.
    const labels = [...sheetInputs, ...sheetOutputs].map((port) => port.label);
    const shared = labels.find((label, i) => labels.indexOf(label) !== i);
    if (shared !== undefined) {
      return {
        sheetInputs: [],
        sheetOutputs: [],
        parseError: `Two sheet ports are labelled ${JSON.stringify(shared)}; each needs a label of its own.`,
        serializedRuntime: null,
      };
    }

    return {
      sheetInputs,
      sheetOutputs,
      parseError: null,
      serializedRuntime,
    };
  } catch (e) {
    return {
      sheetInputs: [],
      sheetOutputs: [],
      parseError: errorMessage(e, "Unknown parse error"),
      serializedRuntime: null,
    };
  }
}

/**
 * Calculate pin Y position based on index and total count
 */
function calculatePinY(index: number, total: number, height: number): number {
  if (total === 1) {
    return height / 2;
  }
  const spacing = (height - PADDING * 2) / (total - 1);
  return PADDING + index * spacing;
}

/**
 * Calculate device height based on pin count
 */
function calculateHeight(inputCount: number, outputCount: number): number {
  const maxPins = Math.max(inputCount, outputCount);
  if (maxPins <= 1) {
    return MIN_HEIGHT;
  }
  return Math.max(MIN_HEIGHT, PADDING * 2 + (maxPins - 1) * PIN_SPACING);
}

/**
 * Get layout for the schematic device
 */
function getSchematicLayout(config: ReadonlyMap<string, unknown>): DeviceLayout {
  const schematicJson = config.get("schematicJson") as string | undefined;
  const { sheetInputs, sheetOutputs, parseError } = parseSchematicConfig(schematicJson);

  if (parseError || (sheetInputs.length === 0 && sheetOutputs.length === 0)) {
    // Return minimal layout with no pins on error or empty
    return {
      width: MIN_WIDTH,
      height: MIN_HEIGHT,
      pins: {},
    };
  }

  const height = calculateHeight(sheetInputs.length, sheetOutputs.length);
  const pins: PinConfiguration = {};

  // Generate input pins from SHEET_INPUT devices (left side)
  sheetInputs.forEach((input, i) => {
    pins[input.label] = {
      x: 0,
      y: calculatePinY(i, sheetInputs.length, height),
      direction: "input",
    };
  });

  // Generate output pins from SHEET_OUTPUT devices (right side)
  sheetOutputs.forEach((output, i) => {
    pins[output.label] = {
      x: MIN_WIDTH,
      y: calculatePinY(i, sheetOutputs.length, height),
      direction: "output",
      initiator: false,
    };
  });

  return {
    width: MIN_WIDTH,
    height,
    pins,
  };
}

/**
 * Schematic device visual component
 */
function SchematicComponent({
  x,
  y,
  mode,
  context,
}: DeviceComponentProps) {
  const schematicJson = context.config.get("schematicJson") as string | undefined;
  const name = (context.config.get("name") as string) || "SUB";
  const { sheetInputs, sheetOutputs, parseError } = parseSchematicConfig(schematicJson);

  const layout = getSchematicLayout(context.config);
  const { width, height } = layout;

  const hasError = !!parseError;
  const isEmpty = !schematicJson || schematicJson.trim() === "";

  // Background color based on state
  const bgColor = hasError ? "#7f1d1d" : "#1e3a5f";
  const borderColor = hasError ? "#ef4444" : "white";

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Device body */}
      <rect
        x={0}
        y={0}
        width={width}
        height={height}
        fill={bgColor}
        stroke={borderColor}
        strokeWidth={2}
        rx={4}
        ry={4}
      />

      {/* Device name */}
      <text
        x={width / 2}
        y={height / 2 + 4}
        fill="white"
        fontSize={10}
        fontWeight="bold"
        textAnchor="middle"
        style={{ userSelect: "none" }}
      >
        {hasError ? "ERR" : isEmpty ? "EMPTY" : name}
      </text>

      {/* Input pins with labels */}
      {sheetInputs.map((input, i) => {
        const pinY = calculatePinY(i, sheetInputs.length, height);
        const inputValue = context.input.get(input.label);
        const pinColor = getDisplayValueColor(inputValue, mode);
        const inputOpts = context.pinConfig.get(input.label) ?? {};
        return (
          <g key={`in-${input.label}`}>
            <InputPinLine
              wireX={-PIN_LENGTH}
              wireY={pinY}
              orientation="left"
              length={PIN_LENGTH}
              inverted={inputOpts.inverted ?? false}
              terminated={inputOpts.terminated ?? false}
              value={inputValue}
              mode={mode}
            />
            <circle cx={-PIN_LENGTH} cy={pinY} r={3} fill={pinColor} />
            <text
              x={4}
              y={pinY + 3}
              fill="#94a3b8"
              fontSize={8}
              style={{ userSelect: "none" }}
            >
              {input.label}
            </text>
          </g>
        );
      })}

      {/* Output pins with labels */}
      {sheetOutputs.map((output, i) => {
        const pinY = calculatePinY(i, sheetOutputs.length, height);
        const outputValue = context.output.get(output.label);
        const pinColor = getDisplayValueColor(outputValue, mode);
        const outputOpts = context.pinConfig.get(output.label) ?? {};
        return (
          <g key={`out-${output.label}`}>
            <OutputPinLine
              bodyX={width}
              bodyY={pinY}
              orientation="right"
              length={PIN_LENGTH}
              inverted={outputOpts.inverted ?? false}
              openCollector={outputOpts.openCollector ?? false}
              terminated={outputOpts.terminated ?? false}
              value={outputValue}
              mode={mode}
            />
            <circle cx={width + PIN_LENGTH} cy={pinY} r={3} fill={pinColor} />
            <text
              x={width - 4}
              y={pinY + 3}
              fill="#94a3b8"
              fontSize={8}
              textAnchor="end"
              style={{ userSelect: "none" }}
            >
              {output.label}
            </text>
          </g>
        );
      })}

      {/* Error indicator */}
      {hasError && (
        <text
          x={width / 2}
          y={height / 2 + 14}
          fill="#fca5a5"
          fontSize={7}
          textAnchor="middle"
          style={{ userSelect: "none" }}
        >
          Parse Error
        </text>
      )}
    </g>
  );
}

export const SCHEMATIC_DEFINITION: DeviceDefinition = {
  displayName: "Schematic",
  description: "Embeds another schematic as a sub-circuit",
  category: "sheet",
  isBasic: false, // Advanced device

  getLayout: getSchematicLayout,

  getInitialConfig: () => ({
    schematicJson: "",
    name: "SUB",
    // Computed every tick so the sub-runtime advances - and clocks inside the
    // sheet run - whether or not the sheet's inputs changed.
    isTickDriven: true,
  }),

  getConfigMetadata: (): ConfigMetadata => ({
    schematicJson: { type: "string", label: "Schematic JSON" },
    name: { type: "string", label: "Name" },
  }),

  getInitialState: () => ({
    // "$" marks runtime-only state: never serialised, never restored
    $internalRuntime: null,
    parseError: null,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    const schematicJson = context.config.get("schematicJson") as string | undefined;
    const { sheetInputs, sheetOutputs, parseError, serializedRuntime } = parseSchematicConfig(schematicJson);

    // If there's a parse error or no schematic, return undefined outputs
    if (parseError || !serializedRuntime) {
      const outputs: Record<string, SignalValue> = {};
      for (const output of sheetOutputs) {
        outputs[output.label] = undefined;
      }
      return [{ ticks: 0, output: outputs, state: { parseError } }];
    }

    // Get or (re)create the internal runtime; a changed schematicJson rebuilds it
    let internal = context.state.get("$internalRuntime") as InternalRuntime | null;

    if (!internal || internal.json !== schematicJson) {
      try {
        internal = { json: schematicJson!, runtime: LogicRuntime.fromSerialized(serializedRuntime) };
        context.state.set("$internalRuntime", internal);
      } catch (e) {
        const outputs: Record<string, SignalValue> = {};
        for (const output of sheetOutputs) {
          outputs[output.label] = undefined;
        }
        return [{
          ticks: 0,
          output: outputs,
          state: { parseError: errorMessage(e, "Runtime creation failed") },
        }];
      }
    }

    // 1. Push input values to SHEET_INPUT devices (a no-op when unchanged).
    // A pin nothing is wired to, and one left floating, read LOW; a value the
    // parent could not decide goes in as Invalid, not as a clean LOW.
    for (const { deviceId, label } of sheetInputs) {
      const inputValue = context.input.has(label) ? context.input.get(label) : false;
      internal.runtime.setSheetInputValue(deviceId, inputValue === null ? false : inputValue);
    }

    // 2. Advance the sub-runtime once per parent tick - only on the
    // tick-driven pass, so an input change arriving by propagation does not
    // advance the sheet's clocks a second time within the same tick. The
    // sub-runtime drains to quiescence, so any nesting depth settles; each
    // level of nesting costs one parent tick.
    if (context.input.has("<TICK>")) {
      internal.runtime.loop();
    }

    // 3. Read outputs from SHEET_OUTPUT devices
    const outputs: Record<string, SignalValue> = {};
    for (const { deviceId, label } of sheetOutputs) {
      outputs[label] = internal.runtime.getSheetOutputValue(deviceId);
    }

    return [{ ticks: 0, output: outputs }];
  },

  // What went wrong in the circuit this device stands for: its devices that
  // faulted and its ticks that did not settle, which the parent's warnings
  // would otherwise never show, since they look at the parent's own devices.
  // A sheet inside this one reports the same way, so trouble comes up from
  // any depth.
  getDiagnostics: (context: DeviceContext): string[] => {
    const internal = context.state.get("$internalRuntime") as InternalRuntime | null | undefined;
    if (!internal) return [];
    const name = (context.config.get("name") as string) || "SUB";
    const inside = internal.runtime.getRuntimeDiagnostics();
    const lines = [...inside.errors, ...inside.warnings].map(
      (problem) => `Sheet ${name}: ${problem.deviceId ? `${problem.deviceId}: ` : ""}${problem.message}`,
    );
    if (lines.length <= MAX_REPORTED_PROBLEMS) return lines;
    return [...lines.slice(0, MAX_REPORTED_PROBLEMS), `Sheet ${name}: and ${lines.length - MAX_REPORTED_PROBLEMS} more`];
  },

  Component: SchematicComponent,

  testCases: {
    truthTable: [
      { description: "Empty schematic returns no outputs", inputs: {}, expectedOutputs: {} },
    ],
    sequences: [
      {
        description: "Empty schematic config produces no outputs",
        config: { schematicJson: "", name: "TEST" },
        steps: [
          { tick: 0, inputs: {}, expectedOutputs: {} },
        ],
      },
      {
        description: "Invalid JSON produces no outputs",
        config: { schematicJson: "not valid json", name: "TEST" },
        steps: [
          { tick: 0, inputs: {}, expectedOutputs: {} },
        ],
      },
    ],
  },
};
