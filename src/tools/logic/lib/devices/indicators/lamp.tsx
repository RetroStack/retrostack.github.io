"use client";

/**
 * Lamp device definition
 * Visual indicator - lights up when input is HIGH
 */

import type { DeviceContext, PinConfiguration, ComputeResults } from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps } from "@/tools/logic/lib/devices/device-definition";
import { InputPinLine } from "@/tools/logic/lib/devices/shared/InputPinLine";
import { getWireValue } from "@/tools/logic/lib/utils";

const WIDTH = 20;
const HEIGHT = 30;
const PIN_LENGTH = 20;

const PIN_CONFIG: PinConfiguration = {
  IN: { x: 0, y: HEIGHT / 2 + PIN_LENGTH, direction: "input" },
};

function LampComponent({ x, y, mode, context }: DeviceComponentProps) {
  const inputValue = context.input.get("IN");
  const inPin = PIN_CONFIG["IN"];

  const inputOpts = context.pinConfig.get("IN") ?? {};

  // Lamp color based on state
  const lampColor = inputValue === true ? "#22c55e" : inputValue === false ? "#374151" : "#6b7280";

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Input pin line (from bottom) */}
      <InputPinLine
        wireX={0}
        wireY={inPin.y}
        orientation="down"
        length={PIN_LENGTH + 3}
        inverted={inputOpts.inverted ?? false}
        terminated={inputOpts.terminated ?? false}
        // The stub is the wire's side of the bubble; the lamp itself shows what it reads.
        value={getWireValue(context.input, context.pinConfig, "IN")}
        mode={mode}
      />

      {/* Lamp body - circle */}
      <circle cx={0} cy={0} r={12} fill={lampColor} stroke="white" strokeWidth={2} />

      {/* Lamp light arrows */}
      <line x1={8} y1={-8} x2={14} y2={-14} stroke="white" strokeWidth={1} />
      <line x1={12} y1={-6} x2={18} y2={-12} stroke="white" strokeWidth={1} />
    </g>
  );
}

export const LAMP_DEFINITION: DeviceDefinition = {
  displayName: "Lamp",
  description: "Simple on/off indicator",
  category: "indicators",

  getLayout: () => ({
    width: WIDTH,
    height: HEIGHT,
    pins: PIN_CONFIG,
  }),

  compute: (_context: DeviceContext): ComputeResults => {
    // Lamp has no outputs - it's just a display device
    return null;
  },

  Component: LampComponent,

  testCases: {
    truthTable: [
      { description: "Display-only device (no outputs)", inputs: { IN: true }, expectedOutputs: {} },
      { description: "Display-only device with LOW input", inputs: { IN: false }, expectedOutputs: {} },
      { description: "Display-only device with High-Z input", inputs: { IN: null }, expectedOutputs: {} },
    ],
  },

  showcaseSchematic: {
    title: "Lamp Demo",
    description: "A lamp lights up when its input is HIGH. Connected to VCC, it glows continuously.",
    width: 300,
    height: 200,
    schematic: {
      version: 1,
      nextDeviceId: 3,
      devices: [
        { id: "D0", type: "VCC", x: 130, y: 50 },
        { id: "D1", type: "LAMP", x: 130, y: 110 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName: "IN" } },
      ],
    },
  },
};
