"use client";

/**
 * 74LS374 - Octal D-Type Flip-Flop with Tri-State Outputs
 * 20-pin DIP package (real IC pinout)
 * 8 D flip-flops with common clock and tri-state outputs
 *
 * Pinout:
 * 1: OE      20: VCC (not simulated)
 * 2: Q0      19: Q7
 * 3: D0      18: D7
 * 4: D1      17: D6
 * 5: Q1      16: Q6
 * 6: Q2      15: Q5
 * 7: D2      14: D5
 * 8: D3      13: D4
 * 9: Q3      12: Q4
 * 10: GND    11: CLK
 *
 * OE low = outputs enabled, OE high = high-Z
 * CLK is positive-edge triggered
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
    { name: "OE", slot: -4.5 },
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

function Component74LS374({ x, y, mode, context }: DeviceComponentProps) {
  // Show register value
  const reg = context.state.get("register") as number ?? 0;

  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS374">
      {mode === "run" && (
        <text x={BODY_WIDTH / 2} y={8} fill="#22c55e" fontSize={10} fontFamily="monospace" textAnchor="middle" fontWeight="bold">
          {reg.toString(16).toUpperCase().padStart(2, '0')}
        </text>
      )}
    </DipPackage>
  );
}

export const IC_74LS374_DEFINITION: DeviceDefinition = {
  displayName: "74LS374",
  description: "Octal D-Type Flip-Flop with Tri-State (20-pin DIP)",
  isBasic: false,
  category: "74xx-latches",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  getInitialState: () => ({
    register: 0,
    prevClk: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let reg = (context.state.get("register") as number) ?? 0;
    const prevClk = context.state.get("prevClk") as LogicValue;

    const oe = getSingleInput(context.input, "OE");
    const clk = getSingleInput(context.input, "CLK");

    // Clock edge - capture D inputs
    if (isRisingEdge(prevClk, clk)) {
      reg = 0;
      for (let i = 0; i < 8; i++) {
        if (getSingleInput(context.input, `D${i}`) === true) {
          reg |= (1 << i);
        }
      }
    }

    // Output depends on OE
    const output: Record<string, LogicValue> = {};
    for (let i = 0; i < 8; i++) {
      if (oe === true) {
        // High impedance when OE is high
        output[`Q${i}`] = null;
      } else {
        // Normal output
        output[`Q${i}`] = (reg & (1 << i)) !== 0;
      }
    }

    return [{
      ticks: 0,
      output,
      state: {
        register: reg,
        prevClk: clk,
      },
    }];
  },

  Component: Component74LS374,

  testCases: {
    sequences: [
      {
        description: "Captures D inputs on rising clock edge",
        initialState: { register: 0, prevClk: false },
        steps: [
          { tick: 0, inputs: { OE: false, CLK: false, D0: true, D1: false, D2: true, D3: false } },
          { tick: 1, inputs: { OE: false, CLK: true, D0: true, D1: false, D2: true, D3: false }, expectedOutputs: { Q0: true, Q1: false, Q2: true, Q3: false } },
        ],
      },
      {
        description: "OE high puts outputs in high-Z",
        initialState: { register: 0xFF, prevClk: true },
        steps: [
          { tick: 0, inputs: { OE: true, CLK: true }, expectedOutputs: { Q0: null, Q1: null, Q2: null, Q3: null } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS374 Demo",
    description: "Octal D flip-flop with tri-state outputs. CLK edge captures data.",
    width: 450,
    height: 450,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "GND", x: 80, y: 60 },
        { id: "D1", type: "FREE_CLOCK", x: 310, y: 300, config: { period: 10 } },
        { id: "D2", type: "DIP_SWITCH", x: 50, y: 180, config: { switchCount: 4 } },
        { id: "D3", type: "74LS374", x: 180, y: 200 },
        { id: "D4", type: "LED", x: 60, y: 130 },
        { id: "D5", type: "LED", x: 60, y: 175 },
        { id: "D6", type: "LED", x: 60, y: 220 },
        { id: "D7", type: "LED", x: 60, y: 285 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "OE" } },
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
