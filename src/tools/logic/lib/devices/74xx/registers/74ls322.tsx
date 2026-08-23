"use client";

/**
 * 74LS322 - 8-Bit Shift Register with Sign Extend
 * 20-pin DIP package
 *
 * Pinout:
 * 1: S/P    20: VCC (not simulated)
 * 2: P7     19: DS
 * 3: P6     18: P0
 * 4: Q7     17: Q0
 * 5: P5     16: P1
 * 6: Q6     15: Q1
 * 7: P4     14: P2
 * 8: Q5     13: Q2
 * 9: P3     12: Q3
 * 10: GND   11: CLK
 *
 * S/P = Shift/Parallel mode (1 = shift, 0 = load)
 * DS = Serial data input
 * Extends sign bit during shift
 */

import type {
  DeviceContext,
  LogicValue,
  ComputeResults,
} from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps } from "@/tools/logic/lib/devices/index";
import { DipPackage } from "@/tools/logic/lib/devices/shared/DipPackage";
import { dipLayout, type DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput, isRisingEdge } from "@/tools/logic/lib/utils";

const PIN_TABLE: DipPinTable = {
  pinCount: 20,
  bodyWidth: 70,
  left: [
    { name: "SP", slot: -4.5 },
    { name: "P7", slot: -3.5 },
    { name: "P6", slot: -2.5 },
    { name: "Q7", slot: -1.5, kind: "output" },
    { name: "P5", slot: -0.5 },
    { name: "Q6", slot: 0.5, kind: "output" },
    { name: "P4", slot: 1.5 },
    { name: "Q5", slot: 2.5, kind: "output" },
    { name: "P3", slot: 3.5 },
  ],
  right: [
    { name: "DS", slot: -4.5 },
    { name: "P0", slot: -3.5 },
    { name: "Q0", slot: -2.5, kind: "output" },
    { name: "P1", slot: -1.5 },
    { name: "Q1", slot: -0.5, kind: "output" },
    { name: "P2", slot: 0.5 },
    { name: "Q2", slot: 1.5, kind: "output" },
    { name: "Q3", slot: 2.5, kind: "output" },
    { name: "CLK", slot: 3.5 },
    { name: "Q4", slot: 4.5, kind: "output" },
  ],
};

function Component74LS322({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS322" sublabel="8-bit SR Sign" />
  );
}

export const IC_74LS322_DEFINITION: DeviceDefinition = {
  displayName: "74LS322",
  description: "8-Bit Shift Register with Sign Extend (20-pin DIP)",
  isBasic: false,
  category: "74xx-registers",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  getInitialState: () => ({
    q: 0,
    prevClk: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let q = (context.state.get("q") as number) ?? 0;
    const prevClk = context.state.get("prevClk") as boolean | undefined;

    const clk = getSingleInput(context.input, "CLK");
    const sp = getSingleInput(context.input, "SP");

    if (isRisingEdge(prevClk, clk)) {
      if (sp === true) {
        // Shift right with sign extend
        // The MSB is preserved (sign extend behavior)
        const signBit = q & 0x80;
        q = (q >> 1) | signBit;
      } else {
        // Parallel load
        q = 0;
        if (getSingleInput(context.input, "P0") === true) q |= 1;
        if (getSingleInput(context.input, "P1") === true) q |= 2;
        if (getSingleInput(context.input, "P2") === true) q |= 4;
        if (getSingleInput(context.input, "P3") === true) q |= 8;
        if (getSingleInput(context.input, "P4") === true) q |= 16;
        if (getSingleInput(context.input, "P5") === true) q |= 32;
        if (getSingleInput(context.input, "P6") === true) q |= 64;
        if (getSingleInput(context.input, "P7") === true) q |= 128;
      }
    }

    return [{
      ticks: 0,
      output: {
        Q0: (q & 1) !== 0,
        Q1: (q & 2) !== 0,
        Q2: (q & 4) !== 0,
        Q3: (q & 8) !== 0,
        Q4: (q & 16) !== 0,
        Q5: (q & 32) !== 0,
        Q6: (q & 64) !== 0,
        Q7: (q & 128) !== 0,
      },
      state: { q, prevClk: clk },
    }];
  },

  Component: Component74LS322,

  testCases: {
    sequences: [
      {
        description: "Parallel load (SP=L) on rising CLK",
        steps: [
          { tick: 0, inputs: { SP: false, CLK: false, P0: true, P1: false, P7: true } },
          { tick: 1, inputs: { SP: false, CLK: true, P0: true, P1: false, P7: true }, expectedOutputs: { Q0: true, Q1: false, Q7: true } },
        ],
      },
      {
        description: "Shift right with sign extend (SP=H): MSB preserved",
        initialState: { q: 0x80, prevClk: false },
        steps: [
          { tick: 0, inputs: { SP: true, CLK: true }, expectedOutputs: { Q0: false, Q6: true, Q7: true } },
        ],
      },
      {
        description: "Shift right positive number (no sign extend needed)",
        initialState: { q: 0x40, prevClk: false },
        steps: [
          { tick: 0, inputs: { SP: true, CLK: true }, expectedOutputs: { Q0: false, Q5: true, Q6: false, Q7: false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS322 Demo",
    description: "8-bit shift register with sign extend.",
    width: 400,
    height: 380,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 100 },
        { id: "D1", type: "GND", x: 300, y: 100 },
        { id: "D2", type: "FREE_CLOCK", x: 300, y: 260 },
        { id: "D3", type: "74LS322", x: 180, y: 180 },
        { id: "D4", type: "LED", x: 100, y: 150 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "SP" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "P7" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "P0" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D3", pinName: "CLK" } },
        { from: { deviceId: "D3", pinName: "Q7" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
};
