"use client";

/**
 * NOR Gate device definition
 * Output is true only if ALL inputs are false (inverted OR)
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

function NORComponent({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <VariableInputGateBase
      x={x}
      y={y}
      mode={mode}
      context={context}
      bodyEndX={VARIABLE_GATE_WIDTH * 0.6}
      outputBubbleRadius={OUTPUT_BUBBLE_RADIUS}
      renderBody={(fillColor, height) => (
        <path
          d={`M 0 ${-height / 2}
              Q ${VARIABLE_GATE_WIDTH * 0.3} ${-height / 2} ${VARIABLE_GATE_WIDTH * 0.6} 0
              Q ${VARIABLE_GATE_WIDTH * 0.3} ${height / 2} 0 ${height / 2}
              Q ${VARIABLE_GATE_WIDTH * 0.2} 0 0 ${-height / 2}
              Z`}
          fill={fillColor}
          stroke="white"
          strokeWidth={2}
        />
      )}
    />
  );
}

export const NOR_DEFINITION: DeviceDefinition = {
  displayName: "NOR",
  description: "Inverted OR gate",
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

    // NOR logic: inverted OR
    let result: LogicValue;
    if (inputs.some((v) => v === undefined)) {
      result = undefined;
    } else if (inputs.some((v) => v === true)) {
      result = false;
    } else if (inputs.every((v) => v === false)) {
      result = true;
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

  Component: NORComponent,

  showcaseSchematic: {
    title: "NOR Gate Demo",
    description: "Output is HIGH only when both inputs are LOW (inverted OR). With one VCC input, the LED stays OFF.",
    width: 400,
    height: 250,
    schematic: {
      version: 1,
      nextDeviceId: 5,
      devices: [
        { id: "D0", type: "VCC", x: 100, y: 70 },
        { id: "D1", type: "GND", x: 100, y: 150 },
        { id: "D2", type: "NOR", x: 200, y: 125 },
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
      { description: "First HIGH, second LOW -> LOW", inputs: { IN0: true, IN1: false }, expectedOutputs: { Y: false } },
      { description: "First LOW, second HIGH -> LOW", inputs: { IN0: false, IN1: true }, expectedOutputs: { Y: false } },
      { description: "Both LOW -> HIGH", inputs: { IN0: false, IN1: false }, expectedOutputs: { Y: true } },
    ],
  },
};
