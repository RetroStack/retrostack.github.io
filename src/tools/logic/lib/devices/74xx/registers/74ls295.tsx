"use client";

/**
 * 74LS295 - 4-Bit Bidirectional Shift Register with Tri-State
 * 14-pin DIP package
 *
 * Pinout:
 * 1: DS1    14: VCC (not simulated)
 * 2: P0     13: OE
 * 3: P1     12: DS0
 * 4: P2     11: Q0
 * 5: P3     10: Q1
 * 6: S0      9: Q2
 * 7: GND     8: Q3
 *
 * S0 = Mode select (0 = shift right, 1 = shift left)
 * DS0 = Serial input for shift right
 * DS1 = Serial input for shift left
 * OE = Output Enable (active-low)
 * Shifts on positive edge of S0 or S1 changing
 */

import type {
  DeviceContext,
  LogicValue,
  ComputeResults,
} from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps } from "@/tools/logic/lib/devices/index";
import { DipPackage } from "@/tools/logic/lib/devices/shared/DipPackage";
import { dipLayout, type DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput } from "@/tools/logic/lib/utils";

const PIN_TABLE: DipPinTable = {
  pinCount: 14,
  left: [
    { name: "DS1", slot: -3 },
    { name: "P0", slot: -2 },
    { name: "P1", slot: -1 },
    { name: "P2", slot: 0 },
    { name: "P3", slot: 1 },
    { name: "S0", slot: 2 },
  ],
  right: [
    { name: "OE", slot: -3 },
    { name: "DS0", slot: -2 },
    { name: "Q0", slot: -1, kind: "output" },
    { name: "Q1", slot: 0, kind: "output" },
    { name: "Q2", slot: 1, kind: "output" },
    { name: "Q3", slot: 2, kind: "output" },
  ],
};

function Component74LS295({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS295" sublabel="4-bit SR 3S" />
  );
}

export const IC_74LS295_DEFINITION: DeviceDefinition = {
  displayName: "74LS295",
  description: "4-Bit Bidirectional Shift Register with Tri-State (14-pin DIP)",
  isBasic: false,
  category: "74xx-registers",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  getInitialState: () => ({
    q: 0,
    prevS0: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let q = (context.state.get("q") as number) ?? 0;
    const prevS0 = context.state.get("prevS0") as boolean | undefined;

    const s0 = getSingleInput(context.input, "S0");
    const oe = getSingleInput(context.input, "OE");

    // S0 rising edge: shift right (DS0 enters at Q3)
    // S0 falling edge: shift left (DS1 enters at Q0)
    if (prevS0 === false && s0 === true) {
      // Shift right
      const ds0 = getSingleInput(context.input, "DS0") === true ? 8 : 0;
      q = (q >> 1) | ds0;
    } else if (prevS0 === true && s0 === false) {
      // Shift left
      const ds1 = getSingleInput(context.input, "DS1") === true ? 1 : 0;
      q = ((q << 1) | ds1) & 0xF;
    }

    // Tri-state output control (active-low)
    const outputEnabled = oe !== true;

    const q0: LogicValue = outputEnabled ? (q & 1) !== 0 : null;
    const q1: LogicValue = outputEnabled ? (q & 2) !== 0 : null;
    const q2: LogicValue = outputEnabled ? (q & 4) !== 0 : null;
    const q3: LogicValue = outputEnabled ? (q & 8) !== 0 : null;

    return [{
      ticks: 0,
      output: { Q0: q0, Q1: q1, Q2: q2, Q3: q3 },
      state: { q, prevS0: s0 },
    }];
  },

  Component: Component74LS295,

  testCases: {
    sequences: [
      {
        description: "Shift right on S0 rising edge, DS0 enters at Q3",
        initialState: { q: 0, prevS0: false },
        steps: [
          { tick: 0, inputs: { OE: false, S0: true, DS0: true }, expectedOutputs: { Q0: false, Q1: false, Q2: false, Q3: true } },
        ],
      },
      {
        description: "Shift left on S0 falling edge, DS1 enters at Q0",
        initialState: { q: 0x8, prevS0: true },
        steps: [
          { tick: 0, inputs: { OE: false, S0: false, DS1: true }, expectedOutputs: { Q0: true, Q1: false, Q2: false, Q3: false } },
        ],
      },
      {
        description: "OE=H disables outputs (high-Z)",
        initialState: { q: 0xF, prevS0: true },
        steps: [
          { tick: 0, inputs: { OE: true, S0: true }, expectedOutputs: { Q0: null, Q1: null, Q2: null, Q3: null } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS295 Demo",
    description: "4-bit bidirectional shift register with tri-state outputs.",
    width: 400,
    height: 320,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 100 },
        { id: "D1", type: "GND", x: 300, y: 100 },
        { id: "D2", type: "FREE_CLOCK", x: 50, y: 220 },
        { id: "D3", type: "74LS295", x: 180, y: 150 },
        { id: "D4", type: "LED", x: 320, y: 180 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "DS0" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "OE" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D3", pinName: "S0" } },
        { from: { deviceId: "D3", pinName: "Q3" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
};
