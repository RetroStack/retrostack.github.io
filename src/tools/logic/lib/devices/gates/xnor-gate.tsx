"use client";

/**
 * XNOR Gate device definition
 * Output is true if even number of inputs are true (even parity / inverted XOR)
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

function XNORComponent({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <VariableInputGateBase
      x={x}
      y={y}
      mode={mode}
      context={context}
      bodyEndX={VARIABLE_GATE_WIDTH * 0.6}
      outputBubbleRadius={OUTPUT_BUBBLE_RADIUS}
      renderBody={(fillColor, height) => (
        <>
          {/* Extra input curve for XNOR */}
          <path
            d={`M -5 ${-height / 2} Q ${VARIABLE_GATE_WIDTH * 0.15} 0 -5 ${height / 2}`}
            fill="transparent"
            stroke="white"
            strokeWidth={2}
          />
          {/* XNOR gate body - curved shape */}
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
        </>
      )}
    />
  );
}

export const XNOR_DEFINITION: DeviceDefinition = {
  displayName: "XNOR",
  description: "HIGH when even number of inputs are HIGH",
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

    // XNOR logic: even parity (inverted XOR)
    let result: LogicValue;
    if (inputs.some((v) => v === undefined)) {
      result = undefined;
    } else if (inputs.some((v) => v === null)) {
      result = null;
    } else {
      // Count true inputs
      const trueCount = inputs.filter((v) => v === true).length;
      result = trueCount % 2 === 0;
    }

    return [
      {
        ticks: 0,
        output: { Y: result },
      },
    ];
  },

  Component: XNORComponent,

  showcaseSchematic: {
    title: "XNOR Gate Demo",
    description: "Output is HIGH when inputs are the same (even parity / inverted XOR). Different inputs result in LOW, so the LED stays OFF.",
    width: 400,
    height: 250,
    schematic: {
      version: 1,
      nextDeviceId: 5,
      devices: [
        { id: "D0", type: "VCC", x: 100, y: 70 },
        { id: "D1", type: "GND", x: 100, y: 150 },
        { id: "D2", type: "XNOR", x: 200, y: 125 },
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
      { description: "Both HIGH -> HIGH", inputs: { IN0: true, IN1: true }, expectedOutputs: { Y: true } },
      { description: "First HIGH, second LOW -> LOW", inputs: { IN0: true, IN1: false }, expectedOutputs: { Y: false } },
      { description: "First LOW, second HIGH -> LOW", inputs: { IN0: false, IN1: true }, expectedOutputs: { Y: false } },
      { description: "Both LOW -> HIGH", inputs: { IN0: false, IN1: false }, expectedOutputs: { Y: true } },
    ],
  },
};
