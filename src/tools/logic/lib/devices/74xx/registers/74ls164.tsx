"use client";

/**
 * 74LS164 - 8-Bit Serial-In Parallel-Out Shift Register
 * 14-pin DIP package (real IC pinout)
 * Serial input, parallel outputs
 *
 * Pinout:
 * 1: A       14: VCC (not simulated)
 * 2: B       13: QH
 * 3: QA      12: QG
 * 4: QB      11: QF
 * 5: QC      10: QE
 * 6: QD       9: CLR
 * 7: GND      8: CLK
 *
 * A and B are ANDed for serial input
 * CLR is active-low asynchronous clear
 * Positive-edge triggered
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
  pinCount: 14,
  left: [
    { name: "A", slot: -3 },
    { name: "B", slot: -2 },
    { name: "QA", slot: -1, kind: "output" },
    { name: "QB", slot: 0, kind: "output" },
    { name: "QC", slot: 1, kind: "output" },
    { name: "QD", slot: 2, kind: "output" },
  ],
  right: [
    { name: "QH", slot: -3, kind: "output" },
    { name: "QG", slot: -2, kind: "output" },
    { name: "QF", slot: -1, kind: "output" },
    { name: "QE", slot: 0, kind: "output" },
    { name: "CLR", slot: 1 },
    { name: "CLK", slot: 2 },
  ],
};

function Component74LS164({ x, y, mode, context }: DeviceComponentProps) {
  // Show register value
  const reg = context.state.get("register") as number ?? 0;

  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS164">
      {mode === "run" && (
        <text x={BODY_WIDTH / 2} y={8} fill="#22c55e" fontSize={10} fontFamily="monospace" textAnchor="middle" fontWeight="bold">
          {reg.toString(16).toUpperCase().padStart(2, '0')}
        </text>
      )}
    </DipPackage>
  );
}

export const IC_74LS164_DEFINITION: DeviceDefinition = {
  displayName: "74LS164",
  description: "8-Bit Serial-In Parallel-Out Shift Register (14-pin DIP)",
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

    const a = getSingleInput(context.input, "A");
    const b = getSingleInput(context.input, "B");
    const clr = getSingleInput(context.input, "CLR");
    const clk = getSingleInput(context.input, "CLK");

    // Asynchronous clear (active-low)
    if (clr === false) {
      reg = 0;
    } else if (isRisingEdge(prevClk, clk)) {
      // Serial input = A AND B
      const serialIn = (a === true && b === true) ? 1 : 0;
      reg = ((reg << 1) | serialIn) & 0xFF;
    }

    return [{
      ticks: 0,
      output: {
        QA: (reg & 0x01) === 0x01,
        QB: (reg & 0x02) === 0x02,
        QC: (reg & 0x04) === 0x04,
        QD: (reg & 0x08) === 0x08,
        QE: (reg & 0x10) === 0x10,
        QF: (reg & 0x20) === 0x20,
        QG: (reg & 0x40) === 0x40,
        QH: (reg & 0x80) === 0x80,
      },
      state: {
        register: reg,
        prevClk: clk,
      },
    }];
  },

  Component: Component74LS164,

  testCases: {
    sequences: [
      {
        description: "Shifts in serial data on rising edge",
        steps: [
          { tick: 0, inputs: { CLR: true, A: true, B: true, CLK: false } },
          { tick: 1, inputs: { CLR: true, A: true, B: true, CLK: true }, expectedOutputs: { QA: true, QB: false, QC: false, QD: false } },
          { tick: 2, inputs: { CLR: true, A: true, B: true, CLK: false } },
          { tick: 3, inputs: { CLR: true, A: true, B: true, CLK: true }, expectedOutputs: { QA: true, QB: true, QC: false, QD: false } },
        ],
      },
      {
        description: "CLR (active-low) clears register",
        initialState: { register: 0xFF, prevClk: false },
        steps: [
          { tick: 0, inputs: { CLR: false, A: true, B: true, CLK: false }, expectedOutputs: { QA: false, QB: false, QC: false, QD: false } },
        ],
      },
      {
        description: "Serial input is A AND B",
        steps: [
          { tick: 0, inputs: { CLR: true, A: true, B: false, CLK: false } },
          { tick: 1, inputs: { CLR: true, A: true, B: false, CLK: true }, expectedOutputs: { QA: false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS164 Demo",
    description: "8-bit SIPO shift register. Serial data shifts in on clock edge.",
    width: 450,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 10,
      devices: [
        { id: "D0", type: "VCC", x: 310, y: 180 },
        { id: "D1", type: "PUSH_BUTTON", x: 60, y: 90 },
        { id: "D2", type: "VCC", x: 60, y: 130 },
        { id: "D3", type: "FREE_CLOCK", x: 310, y: 220, config: { period: 10 } },
        { id: "D4", type: "74LS164", x: 180, y: 180 },
        { id: "D5", type: "LED", x: 60, y: 140 },
        { id: "D6", type: "LED", x: 60, y: 170 },
        { id: "D7", type: "LED", x: 60, y: 200 },
        { id: "D8", type: "LED", x: 60, y: 230 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D4", pinName: "CLR" } },
        { from: { deviceId: "D1", pinName: "B" }, to: { deviceId: "D4", pinName: "A" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D4", pinName: "B" } },
        { from: { deviceId: "D3", pinName: "OUT" }, to: { deviceId: "D4", pinName: "CLK" } },
        { from: { deviceId: "D4", pinName: "QA" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D4", pinName: "QB" }, to: { deviceId: "D6", pinName: "IN" } },
        { from: { deviceId: "D4", pinName: "QC" }, to: { deviceId: "D7", pinName: "IN" } },
        { from: { deviceId: "D4", pinName: "QD" }, to: { deviceId: "D8", pinName: "IN" } },
      ],
    },
  },
};
