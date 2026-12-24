"use client";

/**
 * 2-to-1 Multiplexer device definition
 * Y = sel ? D1 : D0
 */

import type { DeviceContext, PinConfiguration, LogicValue, ComputeResults } from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps } from "@/tools/logic/lib/devices/device-definition";
import { getRawInput, getSingleInput } from "@/tools/logic/lib/utils";
import { InputPinLine } from "@/tools/logic/lib/devices/shared/InputPinLine";
import { OutputPinLine } from "@/tools/logic/lib/devices/shared/OutputPinLine";

const WIDTH = 40;
const HEIGHT = 50;
const PIN_LENGTH = 20;
const PIN_SPACING = 16;

const PIN_CONFIG: PinConfiguration = {
  D0: { x: -PIN_LENGTH, y: -PIN_SPACING * 0.5, direction: "input" },
  D1: { x: -PIN_LENGTH, y: PIN_SPACING * 0.5, direction: "input" },
  SEL: { x: WIDTH / 2, y: HEIGHT / 2 + PIN_LENGTH, direction: "input" },
  Y: { x: WIDTH + PIN_LENGTH, y: 0, direction: "output", initiator: false },
};

function Mux2to1Component({ x, y, mode, context }: DeviceComponentProps) {
  const d0Value = getRawInput(context.input, context.pinConfig, "D0");
  const d1Value = getRawInput(context.input, context.pinConfig, "D1");
  const selValue = getRawInput(context.input, context.pinConfig, "SEL");
  const yValue = context.output.get("Y");

  const d0Opts = context.pinConfig.get("D0") ?? {};
  const d1Opts = context.pinConfig.get("D1") ?? {};
  const selOpts = context.pinConfig.get("SEL") ?? {};
  const yOpts = context.pinConfig.get("Y") ?? {};

  const isActive = mode === "run" && yValue === true;
  const fillColor = isActive ? "rgba(34, 197, 94, 0.1)" : "transparent";

  const d0Pin = PIN_CONFIG["D0"];
  const d1Pin = PIN_CONFIG["D1"];
  const selPin = PIN_CONFIG["SEL"];
  const yPin = PIN_CONFIG["Y"];

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* D0 input pin */}
      <InputPinLine
        wireX={d0Pin.x}
        wireY={d0Pin.y}
        orientation="left"
        length={PIN_LENGTH}
        inverted={d0Opts.inverted ?? false}
        terminated={d0Opts.terminated ?? false}
        value={d0Value}
        mode={mode}
      />
      <text x={8} y={d0Pin.y + 4} fill="white" fontSize={9}>
        D0
      </text>

      {/* D1 input pin */}
      <InputPinLine
        wireX={d1Pin.x}
        wireY={d1Pin.y}
        orientation="left"
        length={PIN_LENGTH}
        inverted={d1Opts.inverted ?? false}
        terminated={d1Opts.terminated ?? false}
        value={d1Value}
        mode={mode}
      />
      <text x={8} y={d1Pin.y + 4} fill="white" fontSize={9}>
        D1
      </text>

      {/* SEL input pin (bottom) */}
      <InputPinLine
        wireX={selPin.x}
        wireY={selPin.y}
        orientation="down"
        length={PIN_LENGTH}
        inverted={selOpts.inverted ?? false}
        terminated={selOpts.terminated ?? false}
        value={selValue}
        mode={mode}
      />

      {/* Y output pin */}
      <OutputPinLine
        bodyX={WIDTH}
        bodyY={yPin.y}
        orientation="right"
        length={PIN_LENGTH}
        inverted={yOpts.inverted ?? false}
        openCollector={yOpts.openCollector ?? false}
        terminated={yOpts.terminated ?? false}
        value={yValue}
        mode={mode}
      />

      {/* MUX body - rectangle */}
      <rect x={0} y={-HEIGHT / 2} width={WIDTH} height={HEIGHT} fill={fillColor} stroke="white" strokeWidth={2} />
    </g>
  );
}

export const MUX_2TO1_DEFINITION: DeviceDefinition = {
  displayName: "2-to-1 Mux",
  description: "Select between two inputs",
  category: "mux",

  getLayout: () => ({
    width: WIDTH,
    height: HEIGHT,
    pins: PIN_CONFIG,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    const d0 = getSingleInput(context.input, "D0");
    const d1 = getSingleInput(context.input, "D1");
    const sel = getSingleInput(context.input, "SEL");

    let output: LogicValue;
    if (sel === undefined) {
      output = undefined;
    } else if (sel === null) {
      output = null; // Indeterminate selection
    } else if (sel === true) {
      output = d1;
    } else {
      output = d0;
    }

    return [
      {
        ticks: 0,
        output: { Y: output },
      },
    ];
  },

  Component: Mux2to1Component,

  showcaseSchematic: {
    title: "2-to-1 MUX Demo",
    description: "Selects between D0 (GND) and D1 (VCC) based on SEL. With the SEL switch open, SEL is pulled LOW and the output is D0. Close the switch to select D1.",
    width: 500,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "GND", x: 90, y: 90 },
        { id: "D1", type: "VCC", x: 90, y: 150 },
        { id: "D2", type: "VCC", x: 210, y: 260 },
        { id: "D3", type: "SPST_SWITCH", x: 160, y: 225 },
        { id: "D4", type: "MUX_2TO1", x: 200, y: 140 },
        { id: "D5", type: "LED", x: 300, y: 120 },
        // An open switch drives nothing: without the pull-down SEL floats and the output is High-Z
        { id: "D6", type: "PULL_DOWN_RESISTOR", x: 260, y: 220 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D4", pinName: "D0" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D4", pinName: "D1" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D3", pinName: "B" } },
        { from: { deviceId: "D3", pinName: "A" }, to: { deviceId: "D4", pinName: "SEL" } },
        { from: { deviceId: "D4", pinName: "Y" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D6", pinName: "IO" }, to: { deviceId: "D4", pinName: "SEL" } },
      ],
    },
  },

  testCases: {
    truthTable: [
      { description: "SEL=LOW selects D0=HIGH", inputs: { SEL: false, D0: true, D1: false }, expectedOutputs: { Y: true } },
      { description: "SEL=LOW selects D0=LOW", inputs: { SEL: false, D0: false, D1: true }, expectedOutputs: { Y: false } },
      { description: "SEL=HIGH selects D1=HIGH", inputs: { SEL: true, D0: false, D1: true }, expectedOutputs: { Y: true } },
      { description: "SEL=HIGH selects D1=LOW", inputs: { SEL: true, D0: true, D1: false }, expectedOutputs: { Y: false } },
    ],
  },
};
