"use client";

/**
 * AOI (AND-OR-Invert) Gate device definition
 * Output is inverted OR of multiple AND terms
 * Y = NOT((IN0 AND IN1) OR (IN2 AND IN3) OR ...)
 */

import type {
  DeviceContext,
  LogicValue,
  ComputeResults,
} from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps, DeviceLayout } from "@/tools/logic/lib/devices/device-definition";
import { InputPinLine } from "@/tools/logic/lib/devices/shared/InputPinLine";
import { OutputPinLine } from "@/tools/logic/lib/devices/shared/OutputPinLine";
import { getRawInput } from "@/tools/logic/lib/utils";

const PIN_SPACING = 16;
const PIN_LENGTH = 20;
const BODY_WIDTH = 60;
const MIN_HEIGHT = 48;
const OUTPUT_BUBBLE_RADIUS = 5;

function calculateHeight(totalInputs: number): number {
  const needed = (totalInputs - 1) * PIN_SPACING + PIN_SPACING;
  return Math.max(MIN_HEIGHT, needed);
}

function AOIComponent({ x, y, mode, context }: DeviceComponentProps) {
  const groupSize = (context.config.get("groupSize") ?? 2) as number;
  const numGroups = (context.config.get("numGroups") ?? 2) as number;
  const totalInputs = groupSize * numGroups;
  const height = calculateHeight(totalInputs);
  const startY = -((totalInputs - 1) * PIN_SPACING) / 2;

  const outputValue = context.output.get("Y");
  const isActive = mode === "run" && outputValue === true;
  const fillColor = isActive ? "rgba(34, 197, 94, 0.1)" : "transparent";

  // Generate input pins data with group visual separation
  const inputs = [];
  for (let i = 0; i < totalInputs; i++) {
    const pinName = `IN${i}`;
    const pinY = startY + i * PIN_SPACING;
    const pinOpts = context.pinConfig.get(pinName) ?? {};
    const value = getRawInput(context.input, context.pinConfig, pinName);
    const groupIndex = Math.floor(i / groupSize);
    inputs.push({ pinName, pinY, pinOpts, value, groupIndex });
  }

  const outputOpts = context.pinConfig.get("Y") ?? {};
  const bodyEndX = BODY_WIDTH;
  const outputPinX = BODY_WIDTH + PIN_LENGTH;

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Input pins */}
      {inputs.map(({ pinName, pinY, pinOpts, value }) => (
        <InputPinLine
          key={pinName}
          wireX={-PIN_LENGTH}
          wireY={pinY}
          orientation="left"
          length={PIN_LENGTH}
          inverted={pinOpts.inverted ?? false}
          terminated={pinOpts.terminated ?? false}
          value={value}
          mode={mode}
        />
      ))}

      {/* Output pin with inversion bubble */}
      <OutputPinLine
        bodyX={bodyEndX + OUTPUT_BUBBLE_RADIUS * 2}
        bodyY={0}
        orientation="right"
        length={outputPinX - bodyEndX - OUTPUT_BUBBLE_RADIUS * 2}
        inverted={outputOpts.inverted ?? false}
        openCollector={outputOpts.openCollector ?? false}
        terminated={outputOpts.terminated ?? false}
        value={outputValue}
        mode={mode}
      />

      {/* Gate body - compound shape showing AND-OR structure */}
      <rect
        x={0}
        y={-height / 2}
        width={BODY_WIDTH}
        height={height}
        fill={fillColor}
        stroke="white"
        strokeWidth={2}
        rx={4}
        ry={4}
      />

      {/* Group separators (visual cue for AND groupings) */}
      {Array.from({ length: numGroups - 1 }).map((_, i) => {
        const separatorY = startY + (i + 1) * groupSize * PIN_SPACING - PIN_SPACING / 2;
        return (
          <line
            key={i}
            x1={4}
            y1={separatorY}
            x2={BODY_WIDTH - 4}
            y2={separatorY}
            stroke="white"
            strokeWidth={1}
            strokeDasharray="2,2"
            opacity={0.5}
          />
        );
      })}

      {/* Output inversion bubble */}
      <circle
        cx={bodyEndX + OUTPUT_BUBBLE_RADIUS}
        cy={0}
        r={OUTPUT_BUBBLE_RADIUS}
        fill="transparent"
        stroke="white"
        strokeWidth={2}
      />

      {/* Label */}
      <text
        x={BODY_WIDTH / 2}
        y={4}
        fill="white"
        fontSize={11}
        fontFamily="monospace"
        textAnchor="middle"
        dominantBaseline="middle"
      >
        AOI
      </text>
    </g>
  );
}

export const AOI_DEFINITION: DeviceDefinition = {
  displayName: "AOI",
  description: "AND-OR-Invert: Y = NOT((A AND B) OR (C AND D) ...)",
  isBasic: false,
  category: "gates",

  getLayout: (config) => {
    const groupSize = (config.get("groupSize") as number | undefined) ?? 2;
    const numGroups = (config.get("numGroups") as number | undefined) ?? 2;
    const totalInputs = groupSize * numGroups;
    const height = calculateHeight(totalInputs);

    const pins: DeviceLayout["pins"] = {};
    const startY = -((totalInputs - 1) * PIN_SPACING) / 2;

    for (let i = 0; i < totalInputs; i++) {
      pins[`IN${i}`] = {
        x: -PIN_LENGTH,
        y: startY + i * PIN_SPACING,
        direction: "input",
      };
    }

    pins.Y = {
      x: BODY_WIDTH + PIN_LENGTH,
      y: 0,
      direction: "output",
      initiator: false,
    };

    return {
      width: BODY_WIDTH,
      height,
      pins,
    };
  },

  getInitialConfig: () => ({
    groupSize: 2, // Inputs per AND group
    numGroups: 2, // Number of AND groups (OR'd together)
  }),

  getConfigMetadata: () => ({
    groupSize: { type: "integer", min: 2, max: 4, label: "Inputs per AND" },
    numGroups: { type: "integer", min: 2, max: 4, label: "AND Groups" },
  }),

  compute: (context: DeviceContext): ComputeResults => {
    const groupSize = (context.config.get("groupSize") ?? 2) as number;
    const numGroups = (context.config.get("numGroups") ?? 2) as number;

    // Compute each AND group
    const andResults: LogicValue[] = [];

    for (let g = 0; g < numGroups; g++) {
      const groupInputs: LogicValue[] = [];
      for (let i = 0; i < groupSize; i++) {
        const pinIndex = g * groupSize + i;
        groupInputs.push(context.input.get(`IN${pinIndex}`) as LogicValue);
      }

      // AND logic for this group
      let andResult: LogicValue;
      if (groupInputs.some((v) => v === undefined)) {
        andResult = undefined;
      } else if (groupInputs.some((v) => v === false)) {
        andResult = false;
      } else if (groupInputs.every((v) => v === true)) {
        andResult = true;
      } else {
        andResult = null;
      }

      andResults.push(andResult);
    }

    // OR the AND results together
    let orResult: LogicValue;
    if (andResults.some((v) => v === undefined)) {
      orResult = undefined;
    } else if (andResults.some((v) => v === true)) {
      orResult = true;
    } else if (andResults.every((v) => v === false)) {
      orResult = false;
    } else {
      orResult = null;
    }

    // Invert the OR result
    let result: LogicValue;
    if (orResult === undefined) {
      result = undefined;
    } else if (orResult === null) {
      result = null;
    } else {
      result = !orResult;
    }

    return [
      {
        ticks: 0,
        output: { Y: result },
      },
    ];
  },

  Component: AOIComponent,

  showcaseSchematic: {
    title: "AOI Gate Demo",
    description: "AND-OR-Invert gate. Each pair is ANDed, results are ORed, then inverted.",
    width: 450,
    height: 300,
    schematic: {
      version: 1,
      nextDeviceId: 7,
      devices: [
        { id: "D0", type: "VCC", x: 80, y: 70 },
        { id: "D1", type: "VCC", x: 80, y: 120 },
        { id: "D2", type: "GND", x: 80, y: 170 },
        { id: "D3", type: "GND", x: 80, y: 220 },
        { id: "D4", type: "AOI", x: 200, y: 145 },
        { id: "D5", type: "LED", x: 330, y: 125 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D4", pinName: "IN0" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D4", pinName: "IN1" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D4", pinName: "IN2" } },
        { from: { deviceId: "D3", pinName: "OUT" }, to: { deviceId: "D4", pinName: "IN3" } },
        { from: { deviceId: "D4", pinName: "Y" }, to: { deviceId: "D5", pinName: "IN" } },
      ],
    },
  },

  testCases: {
    truthTable: [
      // AOI22: Y = NOT((IN0 AND IN1) OR (IN2 AND IN3))
      { description: "All HIGH -> LOW (both ANDs true, OR true, inverted)", inputs: { IN0: true, IN1: true, IN2: true, IN3: true }, expectedOutputs: { Y: false } },
      { description: "First AND true only -> LOW", inputs: { IN0: true, IN1: true, IN2: false, IN3: false }, expectedOutputs: { Y: false } },
      { description: "Second AND true only -> LOW", inputs: { IN0: false, IN1: false, IN2: true, IN3: true }, expectedOutputs: { Y: false } },
      { description: "Neither AND true -> HIGH", inputs: { IN0: true, IN1: false, IN2: false, IN3: true }, expectedOutputs: { Y: true } },
      { description: "All LOW -> HIGH", inputs: { IN0: false, IN1: false, IN2: false, IN3: false }, expectedOutputs: { Y: true } },
    ],
  },
};
