"use client";

/**
 * OR Gate device definition
 * Output is true if ANY input is true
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
} from "@/tools/logic/lib/devices/shared/VariableInputGateBase";

function ORComponent({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <VariableInputGateBase
      x={x}
      y={y}
      mode={mode}
      context={context}
      bodyEndX={VARIABLE_GATE_WIDTH * 0.6}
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

export const OR_DEFINITION: DeviceDefinition = {
  displayName: "OR",
  description: "HIGH when any input is HIGH",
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
        Y: { x: VARIABLE_GATE_WIDTH + VARIABLE_GATE_PIN_LENGTH, y: 0, direction: "output", initiator: false },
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

    // OR logic: any true makes output true
    let result: LogicValue;
    if (inputs.some((v) => v === undefined)) {
      result = undefined;
    } else if (inputs.some((v) => v === true)) {
      result = true;
    } else if (inputs.every((v) => v === false)) {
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

  Component: ORComponent,

  showcaseSchematic: {
    title: "OR Gate Demo",
    description: "Output is HIGH when at least one input is HIGH. One VCC input is enough to light the LED.",
    width: 400,
    height: 250,
    schematic: {
      version: 1,
      nextDeviceId: 5,
      devices: [
        { id: "D0", type: "VCC", x: 100, y: 70 },
        { id: "D1", type: "GND", x: 100, y: 150 },
        { id: "D2", type: "OR", x: 200, y: 125 },
        { id: "D3", type: "LED", x: 290, y: 105 },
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
      { description: "Both HIGH -> HIGH", inputs: { IN0: true, IN1: true }, expectedOutputs: { Y: true } },
      { description: "First HIGH, second LOW -> HIGH", inputs: { IN0: true, IN1: false }, expectedOutputs: { Y: true } },
      { description: "First LOW, second HIGH -> HIGH", inputs: { IN0: false, IN1: true }, expectedOutputs: { Y: true } },
      { description: "Both LOW -> LOW", inputs: { IN0: false, IN1: false }, expectedOutputs: { Y: false } },
    ],
  },
};
