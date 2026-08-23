"use client";

/**
 * 74LS173 - 4-Bit D-Type Register with Tri-State Outputs
 * 16-pin DIP package (real IC pinout)
 * 4-bit register with common clock, enable inputs, and tri-state outputs
 *
 * Pinout:
 * 1: M      16: VCC (not simulated)
 * 2: N      15: CLR
 * 3: Q1     14: D4
 * 4: Q2     13: D3
 * 5: Q3     12: D2
 * 6: Q4     11: D1
 * 7: CLK    10: G2
 * 8: GND     9: G1
 *
 * M, N = Output control (both low for enabled outputs)
 * G1, G2 = Data enable (both low to enable data input)
 * CLK = Clock (positive-edge)
 * CLR = Clear (active-high, async)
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
  pinCount: 16,
  left: [
    { name: "M", slot: -3.5 },
    { name: "N", slot: -2.5 },
    { name: "Q1", slot: -1.5, kind: "output" },
    { name: "Q2", slot: -0.5, kind: "output" },
    { name: "Q3", slot: 0.5, kind: "output" },
    { name: "Q4", slot: 1.5, kind: "output" },
    { name: "CLK", slot: 2.5 },
  ],
  right: [
    { name: "CLR", slot: -3.5 },
    { name: "D4", slot: -2.5 },
    { name: "D3", slot: -1.5 },
    { name: "D2", slot: -0.5 },
    { name: "D1", slot: 0.5 },
    { name: "G2", slot: 1.5 },
    { name: "G1", slot: 2.5 },
  ],
};

function Component74LS173({ x, y, mode, context }: DeviceComponentProps) {
  const latch = context.state.get("latch") as number ?? 0;

  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS173">
      {mode === "run" && (
        <text x={BODY_WIDTH / 2} y={8} fill="#22c55e" fontSize={10} fontFamily="monospace" textAnchor="middle" fontWeight="bold">
          {latch.toString(16).toUpperCase()}
        </text>
      )}
    </DipPackage>
  );
}

export const IC_74LS173_DEFINITION: DeviceDefinition = {
  displayName: "74LS173",
  description: "4-Bit D-Type Register with Tri-State (16-pin DIP)",
  isBasic: false,
  category: "74xx-registers",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  getInitialState: () => ({ latch: 0, prevClk: false }),

  compute: (context: DeviceContext): ComputeResults => {
    let latch = (context.state.get("latch") as number) ?? 0;
    const prevClk = context.state.get("prevClk") as LogicValue;

    const clr = getSingleInput(context.input, "CLR");
    const clk = getSingleInput(context.input, "CLK");
    const g1 = getSingleInput(context.input, "G1");
    const g2 = getSingleInput(context.input, "G2");
    const m = getSingleInput(context.input, "M");
    const n = getSingleInput(context.input, "N");

    // Async clear
    if (clr === true) {
      latch = 0;
    }
    // Load on rising edge when G1 and G2 are both low
    else if (g1 === false && g2 === false && isRisingEdge(prevClk, clk)) {
      latch = 0;
      for (let i = 1; i <= 4; i++) {
        if (getSingleInput(context.input, `D${i}`) === true) {
          latch |= (1 << (i - 1));
        }
      }
    }

    // Outputs: M and N both low = enabled, otherwise high-Z
    const outputEnabled = m === false && n === false;
    const output: Record<string, LogicValue> = {};
    for (let i = 1; i <= 4; i++) {
      if (outputEnabled) {
        output[`Q${i}`] = (latch & (1 << (i - 1))) !== 0;
      } else {
        output[`Q${i}`] = null;
      }
    }

    return [{ ticks: 0, output, state: { latch, prevClk: clk } }];
  },

  Component: Component74LS173,

  testCases: {
    sequences: [
      {
        description: "CLR=H clears register asynchronously",
        initialState: { latch: 0x0F, prevClk: true },
        steps: [
          { tick: 0, inputs: { CLR: true, CLK: true, M: false, N: false, G1: false, G2: false }, expectedOutputs: { Q1: false, Q2: false, Q3: false, Q4: false } },
        ],
      },
      {
        description: "Loads data on rising edge when G1=L and G2=L",
        steps: [
          { tick: 0, inputs: { CLR: false, CLK: false, M: false, N: false, G1: false, G2: false, D1: true, D2: false, D3: true, D4: false } },
          { tick: 1, inputs: { CLR: false, CLK: true, M: false, N: false, G1: false, G2: false, D1: true, D2: false, D3: true, D4: false }, expectedOutputs: { Q1: true, Q2: false, Q3: true, Q4: false } },
        ],
      },
      {
        description: "Outputs high-Z when M or N is high",
        initialState: { latch: 0x0F, prevClk: true },
        steps: [
          { tick: 0, inputs: { CLR: false, CLK: true, M: true, N: false, G1: false, G2: false }, expectedOutputs: { Q1: null, Q2: null, Q3: null, Q4: null } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS173 Demo",
    description: "4-bit register with tri-state outputs. M+N control output, G1+G2 control input.",
    width: 400,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "GND", x: 60, y: 60 },
        { id: "D1", type: "FREE_CLOCK", x: 60, y: 220, config: { period: 10 } },
        { id: "D2", type: "DIP_SWITCH", x: 320, y: 100, config: { switchCount: 4 } },
        { id: "D3", type: "74LS173", x: 180, y: 180 },
        { id: "D4", type: "LED", x: 80, y: 120 },
        { id: "D5", type: "LED", x: 80, y: 160 },
        { id: "D6", type: "LED", x: 80, y: 200 },
        { id: "D7", type: "LED", x: 80, y: 240 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "M" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "N" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "CLR" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "G1" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "G2" } },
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
