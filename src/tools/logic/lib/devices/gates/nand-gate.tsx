"use client";

/**
 * NAND Gate device definition
 * Output is false only if ALL inputs are true (inverted AND)
 * Supports variable input count (2-8 inputs)
 */

import type {
  DeviceContext,
  LogicValue,
  ComputeResults,
} from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps } from "@/tools/logic/lib/devices/device-definition";
import {
  generateInputPins,
  calculateGateHeight,
  VARIABLE_GATE_PIN_LENGTH,
} from "@/tools/logic/lib/devices/shared/variable-input-helpers";
import {
  VariableInputGateBase,
  VARIABLE_GATE_WIDTH,
  OUTPUT_BUBBLE_RADIUS,
} from "@/tools/logic/lib/devices/shared/VariableInputGateBase";

function NANDComponent({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <VariableInputGateBase
      x={x}
      y={y}
      mode={mode}
      context={context}
      bodyEndX={VARIABLE_GATE_WIDTH}
      outputBubbleRadius={OUTPUT_BUBBLE_RADIUS}
      renderBody={(fillColor, height) => (
        <path
          d={`M 0 ${-height / 2}
              L ${VARIABLE_GATE_WIDTH * 0.5} ${-height / 2}
              A ${height / 2} ${height / 2} 0 0 1 ${VARIABLE_GATE_WIDTH * 0.5} ${height / 2}
              L 0 ${height / 2}
              Z`}
          fill={fillColor}
          stroke="white"
          strokeWidth={2}
        />
      )}
    />
  );
}

export const NAND_DEFINITION: DeviceDefinition = {
  displayName: "NAND",
  description: "Inverted AND gate",
  isBasic: true,
  category: "gates",

  getLayout: (config) => {
    const inputCount = (config.get("inputCount") as number | undefined) ?? 2;
    const height = calculateGateHeight(inputCount);
    return {
      width: VARIABLE_GATE_WIDTH,
      height,
      pins: {
        ...generateInputPins(inputCount),
        Y: { x: VARIABLE_GATE_WIDTH + OUTPUT_BUBBLE_RADIUS * 2 + VARIABLE_GATE_PIN_LENGTH, y: 0, direction: "output", initiator: false },
      },
    };
  },

  getInitialConfig: () => ({ inputCount: 2 }),

  getConfigMetadata: () => ({
    inputCount: { type: "integer", min: 2, max: 8, label: "Inputs" },
  }),

  compute: (context: DeviceContext): ComputeResults => {
    const inputCount = (context.config.get("inputCount") as number | undefined) ?? 2;

    // Collect all input values (single-bit pins only)
    const inputs: LogicValue[] = [];
    for (let i = 0; i < inputCount; i++) {
      inputs.push(context.input.get(`IN${i}`) as LogicValue);
    }

    // NAND logic: inverted AND
    let result: LogicValue;
    if (inputs.some((v) => v === undefined)) {
      result = undefined;
    } else if (inputs.some((v) => v === false)) {
      result = true;
    } else if (inputs.every((v) => v === true)) {
      result = false;
    } else {
      result = null;
    }

    return [
      {
        ticks: 0,
        output: { Y: result },
      },
    ];
  },

  Component: NANDComponent,

  showcaseSchematic: {
    title: "NAND Gate Demo",
    description: "Output is LOW only when both inputs are HIGH (inverted AND). With both VCC inputs, the LED stays OFF.",
    width: 400,
    height: 250,
    schematic: {
      version: 1,
      nextDeviceId: 5,
      devices: [
        { id: "D0", type: "VCC", x: 100, y: 70 },
        { id: "D1", type: "VCC", x: 100, y: 150 },
        { id: "D2", type: "NAND", x: 200, y: 125 },
        { id: "D3", type: "LED", x: 310, y: 105 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "IN0" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "IN1" } },
        { from: { deviceId: "D2", pinName: "Y" }, to: { deviceId: "D3", pinName: "IN" } },
      ],
    },
  },

  testCases: {
    truthTable: [
      { description: "Both HIGH -> LOW", inputs: { IN0: true, IN1: true }, expectedOutputs: { Y: false } },
      { description: "First HIGH, second LOW -> HIGH", inputs: { IN0: true, IN1: false }, expectedOutputs: { Y: true } },
      { description: "First LOW, second HIGH -> HIGH", inputs: { IN0: false, IN1: true }, expectedOutputs: { Y: true } },
      { description: "Both LOW -> HIGH", inputs: { IN0: false, IN1: false }, expectedOutputs: { Y: true } },
    ],
  },
};
