"use client";

/**
 * 74LS273 - Octal D-Type Flip-Flops with Clear
 * 20-pin DIP package (real IC pinout)
 * 8 D flip-flops with common clock and clear
 *
 * Pinout:
 * 1: CLR     20: VCC (not simulated)
 * 2: Q1      19: Q8
 * 3: D1      18: D8
 * 4: D2      17: D7
 * 5: Q2      16: Q7
 * 6: Q3      15: Q6
 * 7: D3      14: D6
 * 8: D4      13: D5
 * 9: Q4      12: Q5
 * 10: GND    11: CLK
 *
 * CLR is active-low asynchronous clear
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
    { name: "CLR", slot: -4.5 },
    { name: "Q1", slot: -3.5, kind: "output" },
    { name: "D1", slot: -2.5 },
    { name: "D2", slot: -1.5 },
    { name: "Q2", slot: -0.5, kind: "output" },
    { name: "Q3", slot: 0.5, kind: "output" },
    { name: "D3", slot: 1.5 },
    { name: "D4", slot: 2.5 },
    { name: "Q4", slot: 3.5, kind: "output" },
  ],
  right: [
    { name: "Q8", slot: -4.5, kind: "output" },
    { name: "D8", slot: -3.5 },
    { name: "D7", slot: -2.5 },
    { name: "Q7", slot: -1.5, kind: "output" },
    { name: "Q6", slot: -0.5, kind: "output" },
    { name: "D6", slot: 0.5 },
    { name: "D5", slot: 1.5 },
    { name: "Q5", slot: 2.5, kind: "output" },
    { name: "CLK", slot: 3.5 },
  ],
};

function Component74LS273({ x, y, mode, context }: DeviceComponentProps) {
  // Show register value
  const reg = context.state.get("register") as number ?? 0;

  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS273">
      {mode === "run" && (
        <text x={BODY_WIDTH / 2} y={8} fill="#22c55e" fontSize={10} fontFamily="monospace" textAnchor="middle" fontWeight="bold">
          {reg.toString(16).toUpperCase().padStart(2, '0')}
        </text>
      )}
    </DipPackage>
  );
}

export const IC_74LS273_DEFINITION: DeviceDefinition = {
  displayName: "74LS273",
  description: "Octal D-Type Flip-Flops with Clear (20-pin DIP)",
  isBasic: false,
  category: "74xx-registers",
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

    const clr = getSingleInput(context.input, "CLR");
    const clk = getSingleInput(context.input, "CLK");

    // Asynchronous clear (active-low)
    if (clr === false) {
      reg = 0;
    } else if (isRisingEdge(prevClk, clk)) {
      // Capture D inputs on rising edge
      reg = 0;
      for (let i = 1; i <= 8; i++) {
        if (getSingleInput(context.input, `D${i}`) === true) {
          reg |= (1 << (i - 1));
        }
      }
    }

    return [{
      ticks: 0,
      output: {
        Q1: (reg & 0x01) !== 0,
        Q2: (reg & 0x02) !== 0,
        Q3: (reg & 0x04) !== 0,
        Q4: (reg & 0x08) !== 0,
        Q5: (reg & 0x10) !== 0,
        Q6: (reg & 0x20) !== 0,
        Q7: (reg & 0x40) !== 0,
        Q8: (reg & 0x80) !== 0,
      },
      state: {
        register: reg,
        prevClk: clk,
      },
    }];
  },

  Component: Component74LS273,

  testCases: {
    sequences: [
      {
        description: "Async clear (CLR=L) resets all flip-flops",
        initialState: { register: 0xFF, prevClk: false },
        steps: [
          { tick: 0, inputs: { CLR: false, CLK: false }, expectedOutputs: { Q1: false, Q2: false, Q3: false, Q4: false, Q5: false, Q6: false, Q7: false, Q8: false } },
        ],
      },
      {
        description: "Captures D inputs on rising clock edge",
        initialState: { register: 0, prevClk: false },
        steps: [
          { tick: 0, inputs: { CLR: true, CLK: false, D1: true, D2: true, D3: false, D4: false, D5: false, D6: false, D7: false, D8: false } },
          { tick: 1, inputs: { CLR: true, CLK: true, D1: true, D2: true, D3: false, D4: false, D5: false, D6: false, D7: false, D8: false }, expectedOutputs: { Q1: true, Q2: true, Q3: false, Q4: false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS273 Demo",
    description: "Octal D flip-flop with common clock and clear.",
    width: 450,
    height: 450,
    schematic: {
      version: 1,
      nextDeviceId: 10,
      devices: [
        { id: "D0", type: "VCC", x: 80, y: 60 },
        { id: "D1", type: "FREE_CLOCK", x: 310, y: 300, config: { period: 10 } },
        { id: "D2", type: "DIP_SWITCH", x: 50, y: 180, config: { switchCount: 4 } },
        { id: "D3", type: "74LS273", x: 180, y: 200 },
        { id: "D4", type: "LED", x: 60, y: 115 },
        { id: "D5", type: "LED", x: 60, y: 195 },
        { id: "D6", type: "LED", x: 60, y: 240 },
        { id: "D7", type: "LED", x: 60, y: 305 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "CLR" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "CLK" } },
        { from: { deviceId: "D2", pinName: "Q0" }, to: { deviceId: "D3", pinName: "D1" } },
        { from: { deviceId: "D2", pinName: "Q1" }, to: { deviceId: "D3", pinName: "D2" } },
        { from: { deviceId: "D2", pinName: "Q2" }, to: { deviceId: "D3", pinName: "D3" } },
        { from: { deviceId: "D2", pinName: "Q3" }, to: { deviceId: "D3", pinName: "D4" } },
        { from: { deviceId: "D3", pinName: "Q1" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "Q2" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "Q3" }, to: { deviceId: "D6", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "Q4" }, to: { deviceId: "D7", pinName: "IN" } },
      ],
    },
  },
};
