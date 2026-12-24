"use client";

/**
 * Full Adder device definition
 * Adds two 1-bit inputs plus carry-in, produces SUM and CARRY-OUT
 * SUM = A XOR B XOR CIN, COUT = (A AND B) OR (CIN AND (A XOR B))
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
const BODY_HEIGHT = 60;

const PIN_CONFIG: PinConfiguration = {
  A: { x: -PIN_LENGTH, y: -16, direction: "input" },
  B: { x: -PIN_LENGTH, y: 0, direction: "input" },
  CIN: { x: -PIN_LENGTH, y: 16, direction: "input" },
  SUM: { x: BODY_WIDTH + PIN_LENGTH, y: -8, direction: "output", initiator: false },
  COUT: { x: BODY_WIDTH + PIN_LENGTH, y: 8, direction: "output", initiator: false },
};

function FullAdderComponent({ x, y, mode, context }: DeviceComponentProps) {
  const aValue = getRawInput(context.input, context.pinConfig, "A");
  const bValue = getRawInput(context.input, context.pinConfig, "B");
  const cinValue = getRawInput(context.input, context.pinConfig, "CIN");
  const sumValue = context.output.get("SUM");
  const coutValue = context.output.get("COUT");

  const aOpts = context.pinConfig.get("A") ?? {};
  const bOpts = context.pinConfig.get("B") ?? {};
  const cinOpts = context.pinConfig.get("CIN") ?? {};
  const sumOpts = context.pinConfig.get("SUM") ?? {};
  const coutOpts = context.pinConfig.get("COUT") ?? {};

  const isActive = mode === "run" && (sumValue === true || coutValue === true);
  const fillColor = isActive ? "rgba(34, 197, 94, 0.1)" : "transparent";

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Input pins */}
      <InputPinLine wireX={-PIN_LENGTH} wireY={-16} orientation="left" length={PIN_LENGTH}
        inverted={aOpts.inverted ?? false} terminated={aOpts.terminated ?? false} value={aValue} mode={mode} />
      <text x={4} y={-13} fill="white" fontSize={8} fontFamily="monospace">A</text>

      <InputPinLine wireX={-PIN_LENGTH} wireY={0} orientation="left" length={PIN_LENGTH}
        inverted={bOpts.inverted ?? false} terminated={bOpts.terminated ?? false} value={bValue} mode={mode} />
      <text x={4} y={3} fill="white" fontSize={8} fontFamily="monospace">B</text>

      <InputPinLine wireX={-PIN_LENGTH} wireY={16} orientation="left" length={PIN_LENGTH}
        inverted={cinOpts.inverted ?? false} terminated={cinOpts.terminated ?? false} value={cinValue} mode={mode} />
      <text x={4} y={19} fill="white" fontSize={8} fontFamily="monospace">Ci</text>

      {/* Output pins */}
      <OutputPinLine bodyX={BODY_WIDTH} bodyY={-8} orientation="right" length={PIN_LENGTH}
        inverted={sumOpts.inverted ?? false} openCollector={sumOpts.openCollector ?? false}
        terminated={sumOpts.terminated ?? false} value={sumValue} mode={mode} />
      <text x={BODY_WIDTH - 16} y={-5} fill="white" fontSize={8} fontFamily="monospace">S</text>

      <OutputPinLine bodyX={BODY_WIDTH} bodyY={8} orientation="right" length={PIN_LENGTH}
        inverted={coutOpts.inverted ?? false} openCollector={coutOpts.openCollector ?? false}
        terminated={coutOpts.terminated ?? false} value={coutValue} mode={mode} />
      <text x={BODY_WIDTH - 20} y={11} fill="white" fontSize={8} fontFamily="monospace">Co</text>

      {/* Device body */}
      <rect x={0} y={-BODY_HEIGHT / 2} width={BODY_WIDTH} height={BODY_HEIGHT}
        fill={fillColor} stroke="white" strokeWidth={2} />

      {/* Label */}
      <text x={BODY_WIDTH / 2} y={-BODY_HEIGHT / 2 + 12} fill="white" fontSize={9} fontFamily="monospace" textAnchor="middle">
        FA
      </text>

      {/* Plus symbol */}
      <text x={BODY_WIDTH / 2} y={8} fill="white" fontSize={14} fontFamily="monospace" textAnchor="middle">
        +
      </text>
    </g>
  );
}

export const FULL_ADDER_DEFINITION: DeviceDefinition = {
  displayName: "Full Adder",
  description: "Adds A + B + CIN = SUM + COUT (cascadable)",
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
    const cin = getSingleInput(context.input, "CIN");

    let sum: LogicValue;
    let cout: LogicValue;

    // Handle undefined
    if (a === undefined || b === undefined || cin === undefined) {
      sum = undefined;
      cout = undefined;
    }
    // Handle null (high-Z)
    else if (a === null || b === null || cin === null) {
      sum = null;
      cout = null;
    }
    // Normal operation
    else {
      // Count number of HIGH inputs
      const count = (a ? 1 : 0) + (b ? 1 : 0) + (cin ? 1 : 0);
      // SUM = count is odd (1 or 3)
      sum = count % 2 === 1;
      // COUT = count >= 2
      cout = count >= 2;
    }

    return [{ ticks: 0, output: { SUM: sum, COUT: cout } }];
  },

  Component: FullAdderComponent,

  showcaseSchematic: {
    title: "Full Adder Demo",
    description: "Adds A + B + Cin. With A=1, B=1, Cin=1: SUM=1, COUT=1 (1+1+1=3=11b).",
    width: 350,
    height: 220,
    schematic: {
      version: 1,
      nextDeviceId: 7,
      devices: [
        { id: "D0", type: "VCC", x: 80, y: 50 },
        { id: "D1", type: "VCC", x: 80, y: 100 },
        { id: "D2", type: "VCC", x: 80, y: 150 },
        { id: "D3", type: "FULL_ADDER", x: 170, y: 100 },
        { id: "D4", type: "LED", x: 280, y: 72 },
        { id: "D5", type: "LED", x: 280, y: 118 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "A" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "B" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D3", pinName: "CIN" } },
        { from: { deviceId: "D3", pinName: "SUM" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "COUT" }, to: { deviceId: "D5", pinName: "IN" } },
      ],
    },
  },

  testCases: {
    truthTable: [
      { description: "0+0+0 = 0, cout 0", inputs: { A: false, B: false, CIN: false }, expectedOutputs: { SUM: false, COUT: false } },
      { description: "0+0+1 = 1, cout 0", inputs: { A: false, B: false, CIN: true }, expectedOutputs: { SUM: true, COUT: false } },
      { description: "0+1+0 = 1, cout 0", inputs: { A: false, B: true, CIN: false }, expectedOutputs: { SUM: true, COUT: false } },
      { description: "0+1+1 = 0, cout 1", inputs: { A: false, B: true, CIN: true }, expectedOutputs: { SUM: false, COUT: true } },
      { description: "1+0+0 = 1, cout 0", inputs: { A: true, B: false, CIN: false }, expectedOutputs: { SUM: true, COUT: false } },
      { description: "1+0+1 = 0, cout 1", inputs: { A: true, B: false, CIN: true }, expectedOutputs: { SUM: false, COUT: true } },
      { description: "1+1+0 = 0, cout 1", inputs: { A: true, B: true, CIN: false }, expectedOutputs: { SUM: false, COUT: true } },
      { description: "1+1+1 = 1, cout 1", inputs: { A: true, B: true, CIN: true }, expectedOutputs: { SUM: true, COUT: true } },
    ],
  },
};
