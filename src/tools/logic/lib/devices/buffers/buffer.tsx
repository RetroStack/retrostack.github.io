"use client";

/**
 * Buffer device definition
 * A buffer passes the input signal through unchanged
 */

import type { DeviceContext, PinConfiguration, ComputeResults } from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps } from "@/tools/logic/lib/devices/device-definition";
import { getRawInput } from "@/tools/logic/lib/utils";
import { InputPinLine } from "@/tools/logic/lib/devices/shared/InputPinLine";
import { OutputPinLine } from "@/tools/logic/lib/devices/shared/OutputPinLine";

const WIDTH = 40;
const HEIGHT = 30;
const PIN_LENGTH = 20;

const PIN_CONFIG: PinConfiguration = {
  IN: { x: -PIN_LENGTH, y: 0, direction: "input" },
  OUT: { x: WIDTH + PIN_LENGTH, y: 0, direction: "output", initiator: false },
};

function BufferComponent({ x, y, mode, context }: DeviceComponentProps) {
  const inputValue = getRawInput(context.input, context.pinConfig, "IN");
  const outputValue = context.output.get("OUT");

  const inputOpts = context.pinConfig.get("IN") ?? {};
  const outputOpts = context.pinConfig.get("OUT") ?? {};

  const isActive = mode === "run" && outputValue === true;
  const fillColor = isActive ? "rgba(34, 197, 94, 0.1)" : "transparent";

  const inPin = PIN_CONFIG["IN"];
  const outPin = PIN_CONFIG["OUT"];

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Input pin line */}
      <InputPinLine
        wireX={inPin.x}
        wireY={inPin.y}
        orientation="left"
        length={PIN_LENGTH}
        inverted={inputOpts.inverted ?? false}
        terminated={inputOpts.terminated ?? false}
        value={inputValue}
        mode={mode}
      />

      {/* Output pin line */}
      <OutputPinLine
        bodyX={WIDTH}
        bodyY={outPin.y}
        orientation="right"
        length={PIN_LENGTH}
        inverted={outputOpts.inverted ?? false}
        openCollector={outputOpts.openCollector ?? false}
        terminated={outputOpts.terminated ?? false}
        value={outputValue}
        mode={mode}
      />

      {/* Buffer triangle body */}
      <path d={`M 0 ${-HEIGHT / 2} L ${WIDTH} 0 L 0 ${HEIGHT / 2} Z`} fill={fillColor} stroke="white" strokeWidth={2} />
    </g>
  );
}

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

  compute: (context: DeviceContext): ComputeResults => {
    const input = context.input.get("IN");
    return [
      {
        ticks: 0,
        output: { OUT: input },
      },
    ];
  },

  Component: BufferComponent,

  showcaseSchematic: {
    title: "Buffer Demo",
    description: "A buffer passes the input signal through unchanged. The LED lights when VCC provides HIGH.",
    width: 300,
    height: 200,
    schematic: {
      version: 1,
      nextDeviceId: 4,
      devices: [
        { id: "D0", type: "VCC", x: 80, y: 50 },
        { id: "D1", type: "BUFFER", x: 150, y: 100 },
        { id: "D2", type: "LED", x: 230, y: 80 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName: "IN" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "IN" } },
      ],
    },
  },

  testCases: {
    truthTable: [
      { description: "HIGH in, HIGH out", inputs: { IN: true }, expectedOutputs: { OUT: true } },
      { description: "LOW in, LOW out", inputs: { IN: false }, expectedOutputs: { OUT: false } },
      { description: "NULL in, NULL out", inputs: { IN: null }, expectedOutputs: { OUT: null } },
    ],
  },
};
