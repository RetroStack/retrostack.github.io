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
  SignalValue,
} from "@/tools/logic/lib/types";
import type {
  DeviceDefinition,
  DeviceComponentProps,
  ConfigMetadata,
  DeviceLayout,
} from "@/tools/logic/lib/devices/device-definition";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { SHEET_STATE_KEY, parseSchematicConfig, sheetStateOf, withSheetState, problemLine, sheetProblem } from "@/tools/logic/lib/sub-sheet";
import { getDisplayValueColor, getWireValue } from "@/tools/logic/lib/utils";
import { InputPinLine } from "@/tools/logic/lib/devices/shared/InputPinLine";
import { OutputPinLine } from "@/tools/logic/lib/devices/shared/OutputPinLine";
import { TICK_DRIVEN_METADATA } from "@/tools/logic/lib/devices/shared/tick-driven";
import { errorMessage } from "@/core/lib/errors";

const MIN_WIDTH = 60;
const MIN_HEIGHT = 40;
const PIN_LENGTH = 15;
const PIN_SPACING = 20;
const PADDING = 10;

/** The live sub-runtime, keyed on the JSON it was built from. Runtime-only state. */
interface InternalRuntime {
  json: string;
  runtime: LogicRuntime;
}

/** How many of a sub-sheet's problems its device lists on the parent before it counts the rest. */
const MAX_REPORTED_PROBLEMS = 5;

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

  // A pin is where its dot is drawn, at the end of its stub: a stub's length
  // out from the body. They were on the body's edges, so a wire ended inside
  // the stub and the place to hover for a pin was off its dot.
  // Generate input pins from SHEET_INPUT devices (left side)
  sheetInputs.forEach((input, i) => {
    pins[input.label] = {
      x: -PIN_LENGTH,
      y: calculatePinY(i, sheetInputs.length, height),
      direction: "input",
    };
  });

  // Generate output pins from SHEET_OUTPUT devices (right side)
  sheetOutputs.forEach((output, i) => {
    pins[output.label] = {
      x: MIN_WIDTH + PIN_LENGTH,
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

  // Why there is no circuit to run: the text could not be read, the circuit in
  // it cannot be built, or this device's own build failed on the state a
  // snapshot kept for it. Only the first was drawn; the others looked healthy.
  const ownBuild = context.state.get("parseError");
  const problem = sheetProblem(schematicJson) ?? (typeof ownBuild === "string" && ownBuild !== "" ? ownBuild : null);
  const hasError = problem !== null;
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
        // The stub and its dot are the wire's side of the bubble.
        const inputValue = getWireValue(context.input, context.pinConfig, input.label);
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
          {parseError ? "Parse Error" : "Build Error"}
        </text>
      )}
      {/* The reason, for whoever points at the device */}
      {problem && <title>{problem}</title>}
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
    schematicJson: { type: "schematic-file", label: "Sub-Sheet", description: "A saved sheet. Its Sheet Inputs and Outputs become this device's pins." },
    name: { type: "string", label: "Name" },
    // Read from the definition alone: shown, and not a switch that does nothing.
    ...TICK_DRIVEN_METADATA,
  }),

  getInitialState: () => ({
    // "$" marks runtime-only state: never serialised, never restored
    $internalRuntime: null,
    parseError: null,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    const schematicJson = context.config.get("schematicJson") as string | undefined;
    const { sheetInputs, sheetOutputs, serializedRuntime } = parseSchematicConfig(schematicJson);

    // A text that cannot be read, a circuit that cannot be built, or no sheet:
    // the outputs are Invalid. The build was tried here, again on every tick,
    // and is asked for once now.
    const problem = sheetProblem(schematicJson);
    if (problem || !serializedRuntime) {
      const outputs: Record<string, SignalValue> = {};
      for (const output of sheetOutputs) {
        outputs[output.label] = undefined;
      }
      return [{ ticks: 0, output: outputs, state: { parseError: problem } }];
    }

    // Get or (re)create the internal runtime; a changed schematicJson rebuilds it
    let internal = context.state.get("$internalRuntime") as InternalRuntime | null;

    if (!internal || internal.json !== schematicJson) {
      try {
        // A snapshot kept the state of the circuit in here. It is taken once,
        // and by the sheet it was taken from; the circuit was built at
        // power-on, beside outputs on the parent that were where they had been.
        const kept = context.state.get(SHEET_STATE_KEY);
        context.state.delete(SHEET_STATE_KEY);
        internal = { json: schematicJson!, runtime: LogicRuntime.fromSerialized(withSheetState(schematicJson!, serializedRuntime, kept)) };
        context.state.set("$internalRuntime", internal);
      } catch (e) {
        const outputs: Record<string, SignalValue> = {};
        for (const output of sheetOutputs) {
          outputs[output.label] = undefined;
        }
        return [{
          ticks: 0,
          output: outputs,
          state: { parseError: problemLine(errorMessage(e, "Runtime creation failed")) },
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

    // A reason from before the sheet was put right is not kept: it stayed in
    // the state, and so in every snapshot, of a device that runs.
    const stale = context.state.get("parseError") != null;
    return [{ ticks: 0, output: outputs, ...(stale && { state: { parseError: null } }) }];
  },

  // For a snapshot: the state of the circuit in here, which is live and so
  // reaches no file by itself. A sheet inside this one adds its own in the
  // same way, so a snapshot keeps every depth.
  getSnapshotState: (context: DeviceContext): Record<string, unknown> => {
    const internal = context.state.get("$internalRuntime") as InternalRuntime | null | undefined;
    return internal ? { [SHEET_STATE_KEY]: sheetStateOf(internal.json, internal.runtime.serialize({ includeState: true })) } : {};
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
