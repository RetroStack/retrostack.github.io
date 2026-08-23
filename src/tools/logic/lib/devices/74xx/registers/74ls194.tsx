"use client";

/**
 * 74LS194 - 4-Bit Bidirectional Universal Shift Register
 * 16-pin DIP package (real IC pinout)
 * Can shift left, shift right, parallel load, or hold
 *
 * Pinout:
 * 1: CLR     16: VCC (not simulated)
 * 2: SR      15: QA
 * 3: A       14: QB
 * 4: B       13: QC
 * 5: C       12: QD
 * 6: D       11: CLK
 * 7: SL      10: S1
 * 8: GND      9: S0
 *
 * Mode Select: S1 S0
 *   0  0 = Hold (no change)
 *   0  1 = Shift right (toward QD), SR enters at QA
 *   1  0 = Shift left (toward QA), SL enters at QD
 *   1  1 = Parallel load
 *
 * CLR is active-low asynchronous clear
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
    { name: "CLR", slot: -3.5 },
    { name: "SR", slot: -2.5 },
    { name: "A", slot: -1.5 },
    { name: "B", slot: -0.5 },
    { name: "C", slot: 0.5 },
    { name: "D", slot: 1.5 },
    { name: "SL", slot: 2.5 },
  ],
  right: [
    { name: "QA", slot: -3.5, kind: "output" },
    { name: "QB", slot: -2.5, kind: "output" },
    { name: "QC", slot: -1.5, kind: "output" },
    { name: "QD", slot: -0.5, kind: "output" },
    { name: "CLK", slot: 0.5 },
    { name: "S1", slot: 1.5 },
    { name: "S0", slot: 2.5 },
  ],
};

function Component74LS194({ x, y, mode, context }: DeviceComponentProps) {
  // Show register value
  const reg = context.state.get("register") as number ?? 0;

  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS194">
      {mode === "run" && (
        <text x={BODY_WIDTH / 2} y={8} fill="#22c55e" fontSize={10} fontFamily="monospace" textAnchor="middle" fontWeight="bold">
          {reg.toString(16).toUpperCase()}
        </text>
      )}
    </DipPackage>
  );
}

export const IC_74LS194_DEFINITION: DeviceDefinition = {
  displayName: "74LS194",
  description: "4-Bit Bidirectional Universal Shift Register (16-pin DIP)",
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
    const s0 = getSingleInput(context.input, "S0");
    const s1 = getSingleInput(context.input, "S1");
    const sr = getSingleInput(context.input, "SR");
    const sl = getSingleInput(context.input, "SL");

    // Asynchronous clear (active-low)
    if (clr === false) {
      reg = 0;
    } else if (isRisingEdge(prevClk, clk)) {
      // Mode selection based on S1, S0
      const mode = ((s1 === true ? 1 : 0) << 1) | (s0 === true ? 1 : 0);

      switch (mode) {
        case 0: // Hold
          break;
        case 1: // Shift right (toward QD)
          reg = ((reg >> 1) | (sr === true ? 0x08 : 0)) & 0x0F;
          break;
        case 2: // Shift left (toward QA)
          reg = ((reg << 1) | (sl === true ? 0x01 : 0)) & 0x0F;
          break;
        case 3: // Parallel load
          reg = 0;
          if (getSingleInput(context.input, "A") === true) reg |= 0x08;
          if (getSingleInput(context.input, "B") === true) reg |= 0x04;
          if (getSingleInput(context.input, "C") === true) reg |= 0x02;
          if (getSingleInput(context.input, "D") === true) reg |= 0x01;
          break;
      }
    }

    return [{
      ticks: 0,
      output: {
        QA: (reg & 0x08) !== 0,
        QB: (reg & 0x04) !== 0,
        QC: (reg & 0x02) !== 0,
        QD: (reg & 0x01) !== 0,
      },
      state: {
        register: reg,
        prevClk: clk,
      },
    }];
  },

  Component: Component74LS194,

  testCases: {
    sequences: [
      {
        description: "Shift right (S1=0,S0=1): SR enters at QA",
        initialState: { register: 0, prevClk: false },
        steps: [
          { tick: 0, inputs: { CLR: true, CLK: false, S0: true, S1: false, SR: true, SL: false } },
          { tick: 1, inputs: { CLR: true, CLK: true, S0: true, S1: false, SR: true, SL: false }, expectedOutputs: { QA: true, QB: false, QC: false, QD: false } },
        ],
      },
      {
        description: "Parallel load (S1=1,S0=1)",
        steps: [
          { tick: 0, inputs: { CLR: true, CLK: false, S0: true, S1: true, A: true, B: false, C: true, D: false } },
          { tick: 1, inputs: { CLR: true, CLK: true, S0: true, S1: true, A: true, B: false, C: true, D: false }, expectedOutputs: { QA: true, QB: false, QC: true, QD: false } },
        ],
      },
      {
        description: "CLR (active-low) clears register",
        initialState: { register: 0xF, prevClk: true },
        steps: [
          { tick: 0, inputs: { CLR: false, CLK: true, S0: false, S1: false }, expectedOutputs: { QA: false, QB: false, QC: false, QD: false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS194 Demo",
    description: "4-bit bidirectional shift register. S1,S0 control mode.",
    width: 450,
    height: 400,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "VCC", x: 80, y: 90 },
        { id: "D1", type: "FREE_CLOCK", x: 310, y: 190, config: { period: 10 } },
        { id: "D2", type: "DIP_SWITCH", x: 300, y: 280, config: { switchCount: 2 } },
        { id: "D3", type: "74LS194", x: 180, y: 200 },
        { id: "D4", type: "LED", x: 340, y: 90 },
        { id: "D5", type: "LED", x: 340, y: 130 },
        { id: "D6", type: "LED", x: 340, y: 170 },
        { id: "D7", type: "LED", x: 340, y: 210 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "CLR" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "SR" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "CLK" } },
        { from: { deviceId: "D2", pinName: "Q0" }, to: { deviceId: "D3", pinName: "S0" } },
        { from: { deviceId: "D2", pinName: "Q1" }, to: { deviceId: "D3", pinName: "S1" } },
        { from: { deviceId: "D3", pinName: "QA" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "QB" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "QC" }, to: { deviceId: "D6", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "QD" }, to: { deviceId: "D7", pinName: "IN" } },
      ],
    },
  },
};
