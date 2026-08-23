"use client";

/**
 * 74LS377 - Octal D-Type Flip-Flop with Enable
 * 20-pin DIP package (real IC pinout)
 * 8 D flip-flops with common clock and enable
 *
 * Pinout:
 * 1: E      20: VCC (not simulated)
 * 2: Q0     19: Q7
 * 3: D0     18: D7
 * 4: D1     17: D6
 * 5: Q1     16: Q6
 * 6: Q2     15: Q5
 * 7: D2     14: D5
 * 8: D3     13: D4
 * 9: Q3     12: Q4
 * 10: GND   11: CLK
 *
 * E = Enable (active-low)
 * CLK = Clock (positive-edge triggered)
 * When E is low, data is latched on rising edge of CLK
 */

import type {
  DeviceContext,
  LogicValue,
  ComputeResults,
} from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps } from "@/tools/logic/lib/devices/index";
import { DipPackage } from "@/tools/logic/lib/devices/shared/DipPackage";
import { dipLayout, type DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { isRisingEdge, getSingleInput } from "@/tools/logic/lib/utils";

const BODY_WIDTH = 60;

const PIN_TABLE: DipPinTable = {
  pinCount: 20,
  left: [
    { name: "E", slot: -4.5 },
    { name: "Q0", slot: -3.5, kind: "output" },
    { name: "D0", slot: -2.5 },
    { name: "D1", slot: -1.5 },
    { name: "Q1", slot: -0.5, kind: "output" },
    { name: "Q2", slot: 0.5, kind: "output" },
    { name: "D2", slot: 1.5 },
    { name: "D3", slot: 2.5 },
    { name: "Q3", slot: 3.5, kind: "output" },
  ],
  right: [
    { name: "Q7", slot: -4.5, kind: "output" },
    { name: "D7", slot: -3.5 },
    { name: "D6", slot: -2.5 },
    { name: "Q6", slot: -1.5, kind: "output" },
    { name: "Q5", slot: -0.5, kind: "output" },
    { name: "D5", slot: 0.5 },
    { name: "D4", slot: 1.5 },
    { name: "Q4", slot: 2.5, kind: "output" },
    { name: "CLK", slot: 3.5 },
  ],
};

function Component74LS377({ x, y, mode, context }: DeviceComponentProps) {
  const latch = context.state.get("latch") as number ?? 0;

  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS377">
      {mode === "run" && (
        <text x={BODY_WIDTH / 2} y={8} fill="#22c55e" fontSize={10} fontFamily="monospace" textAnchor="middle" fontWeight="bold">
          {latch.toString(16).toUpperCase().padStart(2, '0')}
        </text>
      )}
    </DipPackage>
  );
}

export const IC_74LS377_DEFINITION: DeviceDefinition = {
  displayName: "74LS377",
  description: "Octal D-Type Flip-Flop with Enable (20-pin DIP)",
  isBasic: false,
  category: "74xx-latches",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  getInitialState: () => ({ latch: 0, prevClk: false }),

  compute: (context: DeviceContext): ComputeResults => {
    let latch = (context.state.get("latch") as number) ?? 0;
    const prevClk = context.state.get("prevClk") as LogicValue;

    const e = getSingleInput(context.input, "E");
    const clk = getSingleInput(context.input, "CLK");

    if (e === false && isRisingEdge(prevClk, clk)) {
      latch = 0;
      for (let i = 0; i < 8; i++) {
        if (getSingleInput(context.input, `D${i}`) === true) {
          latch |= (1 << i);
        }
      }
    }

    const output: Record<string, LogicValue> = {};
    for (let i = 0; i < 8; i++) {
      output[`Q${i}`] = (latch & (1 << i)) !== 0;
    }

    return [{ ticks: 0, output, state: { latch, prevClk: clk } }];
  },

  Component: Component74LS377,

  testCases: {
    sequences: [
      {
        description: "Latches D inputs on rising CLK when E=L",
        steps: [
          { tick: 0, inputs: { E: false, CLK: false, D0: true, D1: false, D2: true, D3: false } },
          { tick: 1, inputs: { E: false, CLK: true, D0: true, D1: false, D2: true, D3: false }, expectedOutputs: { Q0: true, Q1: false, Q2: true, Q3: false } },
        ],
      },
      {
        description: "Ignores clock when E=H (disabled)",
        initialState: { latch: 0, prevClk: false },
        steps: [
          { tick: 0, inputs: { E: true, CLK: false, D0: true, D1: true, D2: true, D3: true } },
          { tick: 1, inputs: { E: true, CLK: true, D0: true, D1: true, D2: true, D3: true }, expectedOutputs: { Q0: false, Q1: false, Q2: false, Q3: false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS377 Demo",
    description: "Octal D flip-flop with enable. Latches data on rising CLK when E is low.",
    width: 450,
    height: 450,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "GND", x: 80, y: 60 },
        { id: "D1", type: "FREE_CLOCK", x: 320, y: 300, config: { period: 10 } },
        { id: "D2", type: "DIP_SWITCH", x: 50, y: 140, config: { switchCount: 4 } },
        { id: "D3", type: "74LS377", x: 180, y: 200 },
        { id: "D4", type: "LED", x: 60, y: 120 },
        { id: "D5", type: "LED", x: 60, y: 190 },
        { id: "D6", type: "LED", x: 60, y: 220 },
        { id: "D7", type: "LED", x: 60, y: 290 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "E" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "CLK" } },
        { from: { deviceId: "D2", pinName: "Q0" }, to: { deviceId: "D3", pinName: "D0" } },
        { from: { deviceId: "D2", pinName: "Q1" }, to: { deviceId: "D3", pinName: "D1" } },
        { from: { deviceId: "D2", pinName: "Q2" }, to: { deviceId: "D3", pinName: "D2" } },
        { from: { deviceId: "D2", pinName: "Q3" }, to: { deviceId: "D3", pinName: "D3" } },
        { from: { deviceId: "D3", pinName: "Q0" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "Q1" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "Q2" }, to: { deviceId: "D6", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "Q3" }, to: { deviceId: "D7", pinName: "IN" } },
      ],
    },
  },
};
