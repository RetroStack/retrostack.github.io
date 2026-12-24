"use client";

/**
 * Tri-State Inverter device definition
 * Inverter with enable input - outputs high-Z when disabled
 */

import type { DeviceContext, PinConfiguration, LogicValue, ComputeResults } from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps } from "@/tools/logic/lib/devices/device-definition";
import { getRawInput } from "@/tools/logic/lib/utils";
import { InputPinLine } from "@/tools/logic/lib/devices/shared/InputPinLine";
import { OutputPinLine } from "@/tools/logic/lib/devices/shared/OutputPinLine";

const WIDTH = 40;
const HEIGHT = 30;
const OUTPUT_BUBBLE_RADIUS = 5;
const PIN_LENGTH = 20;

const PIN_CONFIG: PinConfiguration = {
  IN: { x: -PIN_LENGTH, y: 0, direction: "input" },
  EN: { x: WIDTH / 2, y: -HEIGHT / 2 - PIN_LENGTH, direction: "input" },
  OUT: { x: WIDTH + OUTPUT_BUBBLE_RADIUS * 2 + PIN_LENGTH, y: 0, direction: "output", initiator: false },
};

function TriStateInverterComponent({ x, y, mode, context }: DeviceComponentProps) {
  const inputValue = getRawInput(context.input, context.pinConfig, "IN");
  const enableValue = getRawInput(context.input, context.pinConfig, "EN");
  const outputValue = context.output.get("OUT");

  const inputOpts = context.pinConfig.get("IN") ?? {};
  const enableOpts = context.pinConfig.get("EN") ?? {};
  const outputOpts = context.pinConfig.get("OUT") ?? {};

  const isActive = mode === "run" && outputValue === true;
  const fillColor = isActive ? "rgba(34, 197, 94, 0.1)" : "transparent";

  const inPin = PIN_CONFIG["IN"];
  const enPin = PIN_CONFIG["EN"];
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

      {/* Enable pin line (top) */}
      <InputPinLine
        wireX={enPin.x}
        wireY={enPin.y}
        orientation="up"
        length={PIN_LENGTH}
        inverted={enableOpts.inverted ?? false}
        terminated={enableOpts.terminated ?? false}
        value={enableValue}
        mode={mode}
      />

      {/* Output pin line (starts after the built-in inversion bubble) */}
      <OutputPinLine
        bodyX={WIDTH + OUTPUT_BUBBLE_RADIUS * 2}
        bodyY={outPin.y}
        orientation="right"
        length={PIN_LENGTH}
        inverted={outputOpts.inverted ?? false}
        openCollector={outputOpts.openCollector ?? false}
        terminated={outputOpts.terminated ?? false}
        value={outputValue}
        mode={mode}
      />

      {/* Inverter triangle body */}
      <path d={`M 0 ${-HEIGHT / 2} L ${WIDTH} 0 L 0 ${HEIGHT / 2} Z`} fill={fillColor} stroke="white" strokeWidth={2} />

      {/* Built-in output inversion bubble */}
      <circle
        cx={WIDTH + OUTPUT_BUBBLE_RADIUS}
        cy={0}
        r={OUTPUT_BUBBLE_RADIUS}
        fill="transparent"
        stroke="white"
        strokeWidth={2}
      />
    </g>
  );
}

export const TRI_STATE_INVERTER_DEFINITION: DeviceDefinition = {
  displayName: "Tri-State Inverter",
  description: "Inverter with enable control",
  category: "buffers",

  getLayout: () => ({
    width: WIDTH,
    height: HEIGHT,
    pins: PIN_CONFIG,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    const input = context.input.get("IN");
    const enable = context.input.get("EN");

    let output: LogicValue;
    if (enable === undefined) {
      output = undefined;
    } else if (enable === true) {
      // Invert the input when enabled
      if (input === null || input === undefined) {
        output = input;
      } else {
        output = !input;
      }
    } else {
      output = null; // high-Z when disabled
    }

    return [
      {
        ticks: 0,
        output: { OUT: output },
      },
    ];
  },

  Component: TriStateInverterComponent,

  showcaseSchematic: {
    title: "Tri-State Inverter Demo",
    description: "Inverts input when EN is HIGH. With VCC input and enabled, output is LOW so the LED stays OFF.",
    width: 300,
    height: 200,
    schematic: {
      version: 1,
      nextDeviceId: 5,
      devices: [
        { id: "D0", type: "VCC", x: 80, y: 50 },
        { id: "D1", type: "VCC", x: 175, y: 30 },
        { id: "D2", type: "TRI_STATE_INVERTER", x: 150, y: 100 },
        { id: "D3", type: "LED", x: 245, y: 80 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "IN" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "EN" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D3", pinName: "IN" } },
      ],
    },
  },

  testCases: {
    truthTable: [
      { description: "EN=HIGH, IN=HIGH -> OUT=LOW (inverted)", inputs: { EN: true, IN: true }, expectedOutputs: { OUT: false } },
      { description: "EN=HIGH, IN=LOW -> OUT=HIGH (inverted)", inputs: { EN: true, IN: false }, expectedOutputs: { OUT: true } },
      { description: "EN=LOW, IN=HIGH -> OUT=HIGH-Z", inputs: { EN: false, IN: true }, expectedOutputs: { OUT: null } },
      { description: "EN=LOW, IN=LOW -> OUT=HIGH-Z", inputs: { EN: false, IN: false }, expectedOutputs: { OUT: null } },
      { description: "EN=HIGH, IN=NULL -> OUT=NULL", inputs: { EN: true, IN: null }, expectedOutputs: { OUT: null } },
      { description: "EN=NULL, IN=HIGH -> OUT=HIGH-Z", inputs: { EN: null, IN: true }, expectedOutputs: { OUT: null } },
    ],
  },
};
