"use client";

/**
 * Half Adder device definition
 * Adds two 1-bit inputs, produces SUM and CARRY outputs
 * SUM = A XOR B, CARRY = A AND B
 */

import type {
  DeviceContext,
  PinConfiguration,
  LogicValue,
  ComputeResults,
} from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps } from "@/tools/logic/lib/devices/device-definition";
import { getRawInput, getSingleInput } from "@/tools/logic/lib/utils";
import { InputPinLine } from "@/tools/logic/lib/devices/shared/InputPinLine";
import { OutputPinLine } from "@/tools/logic/lib/devices/shared/OutputPinLine";

const PIN_LENGTH = 20;
const BODY_WIDTH = 50;
const BODY_HEIGHT = 50;

const PIN_CONFIG: PinConfiguration = {
  A: { x: -PIN_LENGTH, y: -10, direction: "input" },
  B: { x: -PIN_LENGTH, y: 10, direction: "input" },
  SUM: { x: BODY_WIDTH + PIN_LENGTH, y: -10, direction: "output", initiator: false },
  CARRY: { x: BODY_WIDTH + PIN_LENGTH, y: 10, direction: "output", initiator: false },
};

function HalfAdderComponent({ x, y, mode, context }: DeviceComponentProps) {
  const aValue = getRawInput(context.input, context.pinConfig, "A");
  const bValue = getRawInput(context.input, context.pinConfig, "B");
  const sumValue = context.output.get("SUM");
  const carryValue = context.output.get("CARRY");

  const aOpts = context.pinConfig.get("A") ?? {};
  const bOpts = context.pinConfig.get("B") ?? {};
  const sumOpts = context.pinConfig.get("SUM") ?? {};
  const carryOpts = context.pinConfig.get("CARRY") ?? {};

  const isActive = mode === "run" && (sumValue === true || carryValue === true);
  const fillColor = isActive ? "rgba(34, 197, 94, 0.1)" : "transparent";

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Input pins */}
      <InputPinLine wireX={-PIN_LENGTH} wireY={-10} orientation="left" length={PIN_LENGTH}
        inverted={aOpts.inverted ?? false} terminated={aOpts.terminated ?? false} value={aValue} mode={mode} />
      <text x={4} y={-7} fill="white" fontSize={8} fontFamily="monospace">A</text>

      <InputPinLine wireX={-PIN_LENGTH} wireY={10} orientation="left" length={PIN_LENGTH}
        inverted={bOpts.inverted ?? false} terminated={bOpts.terminated ?? false} value={bValue} mode={mode} />
      <text x={4} y={13} fill="white" fontSize={8} fontFamily="monospace">B</text>

      {/* Output pins */}
      <OutputPinLine bodyX={BODY_WIDTH} bodyY={-10} orientation="right" length={PIN_LENGTH}
        inverted={sumOpts.inverted ?? false} openCollector={sumOpts.openCollector ?? false}
        terminated={sumOpts.terminated ?? false} value={sumValue} mode={mode} />
      <text x={BODY_WIDTH - 20} y={-7} fill="white" fontSize={8} fontFamily="monospace">S</text>

      <OutputPinLine bodyX={BODY_WIDTH} bodyY={10} orientation="right" length={PIN_LENGTH}
        inverted={carryOpts.inverted ?? false} openCollector={carryOpts.openCollector ?? false}
        terminated={carryOpts.terminated ?? false} value={carryValue} mode={mode} />
      <text x={BODY_WIDTH - 20} y={13} fill="white" fontSize={8} fontFamily="monospace">C</text>

      {/* Device body */}
      <rect x={0} y={-BODY_HEIGHT / 2} width={BODY_WIDTH} height={BODY_HEIGHT}
        fill={fillColor} stroke="white" strokeWidth={2} />

      {/* Label */}
      <text x={BODY_WIDTH / 2} y={-BODY_HEIGHT / 2 + 14} fill="white" fontSize={9} fontFamily="monospace" textAnchor="middle">
        HA
      </text>

      {/* Plus symbol */}
      <text x={BODY_WIDTH / 2} y={8} fill="white" fontSize={14} fontFamily="monospace" textAnchor="middle">
        +
      </text>
    </g>
  );
}

export const HALF_ADDER_DEFINITION: DeviceDefinition = {
  displayName: "Half Adder",
  description: "Adds two 1-bit inputs (A+B = SUM, CARRY)",
  isBasic: true,
  category: "arithmetic",

  getLayout: () => ({
    width: BODY_WIDTH,
    height: BODY_HEIGHT,
    pins: PIN_CONFIG,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    const a = getSingleInput(context.input, "A");
    const b = getSingleInput(context.input, "B");

    let sum: LogicValue;
    let carry: LogicValue;

    // Handle undefined
    if (a === undefined || b === undefined) {
      sum = undefined;
      carry = undefined;
    }
    // Handle null (high-Z)
    else if (a === null || b === null) {
      sum = null;
      carry = null;
    }
    // Normal operation
    else {
      // SUM = A XOR B
      sum = a !== b;
      // CARRY = A AND B
      carry = a && b;
    }

    return [{ ticks: 0, output: { SUM: sum, CARRY: carry } }];
  },

  Component: HalfAdderComponent,

  showcaseSchematic: {
    title: "Half Adder Demo",
    description: "Adds A + B. With A=1 and B=1: SUM=0 (XOR), CARRY=1 (AND).",
    width: 350,
    height: 200,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "VCC", x: 80, y: 70 },
        { id: "D1", type: "VCC", x: 80, y: 120 },
        { id: "D2", type: "HALF_ADDER", x: 170, y: 95 },
        { id: "D3", type: "LED", x: 280, y: 65 },
        { id: "D4", type: "LED", x: 280, y: 115 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "A" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "B" } },
        { from: { deviceId: "D2", pinName: "SUM" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "CARRY" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },

  testCases: {
    truthTable: [
      { description: "0+0 = 0, carry 0", inputs: { A: false, B: false }, expectedOutputs: { SUM: false, CARRY: false } },
      { description: "0+1 = 1, carry 0", inputs: { A: false, B: true }, expectedOutputs: { SUM: true, CARRY: false } },
      { description: "1+0 = 1, carry 0", inputs: { A: true, B: false }, expectedOutputs: { SUM: true, CARRY: false } },
      { description: "1+1 = 0, carry 1", inputs: { A: true, B: true }, expectedOutputs: { SUM: false, CARRY: true } },
    ],
  },
};
