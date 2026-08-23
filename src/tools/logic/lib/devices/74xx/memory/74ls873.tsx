"use client";

/**
 * 74LS873 - 8-Bit Transparent Latch with Parity
 * 24-pin DIP package
 *
 * Pinout:
 * 1: OE       24: VCC (not simulated)
 * 2: D0       23: Q7
 * 3: D1       22: Q6
 * 4: D2       21: Q5
 * 5: D3       20: Q4
 * 6: D4       19: Q3
 * 7: D5       18: Q2
 * 8: D6       17: Q1
 * 9: D7       16: Q0
 * 10: PE      15: PO
 * 11: LE      14: NC
 * 12: GND     13: NC
 *
 * LE = Latch Enable (transparent when high)
 * OE = Output Enable (active-low)
 * PE = Parity input
 * PO = Parity output (odd parity of D0-D7 + PE)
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
  pinCount: 24,
  bodyWidth: 70,
  left: [
    { name: "OE", slot: -5.5 },
    { name: "D0", slot: -4.5 },
    { name: "D1", slot: -3.5 },
    { name: "D2", slot: -2.5 },
    { name: "D3", slot: -1.5 },
    { name: "D4", slot: -0.5 },
    { name: "D5", slot: 0.5 },
    { name: "D6", slot: 1.5 },
    { name: "D7", slot: 2.5 },
    { name: "PE", slot: 3.5 },
    { name: "LE", slot: 4.5 },
  ],
  right: [
    { name: "Q7", slot: -5.5, kind: "output" },
    { name: "Q6", slot: -4.5, kind: "output" },
    { name: "Q5", slot: -3.5, kind: "output" },
    { name: "Q4", slot: -2.5, kind: "output" },
    { name: "Q3", slot: -1.5, kind: "output" },
    { name: "Q2", slot: -0.5, kind: "output" },
    { name: "Q1", slot: 0.5, kind: "output" },
    { name: "Q0", slot: 1.5, kind: "output" },
    { name: "PO", slot: 2.5, kind: "output" },
  ],
};

function Component74LS873({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS873" sublabel="8-bit Latch+P" />
  );
}

export const IC_74LS873_DEFINITION: DeviceDefinition = {
  displayName: "74LS873",
  description: "8-Bit Transparent Latch with Parity (24-pin DIP)",
  isBasic: false,
  category: "74xx-memory",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  getInitialState: () => ({
    q0: false,
    q1: false,
    q2: false,
    q3: false,
    q4: false,
    q5: false,
    q6: false,
    q7: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    const oe = getSingleInput(context.input, "OE");
    const le = getSingleInput(context.input, "LE");

    // Get latched values
    let q0 = context.state.get("q0") as boolean;
    let q1 = context.state.get("q1") as boolean;
    let q2 = context.state.get("q2") as boolean;
    let q3 = context.state.get("q3") as boolean;
    let q4 = context.state.get("q4") as boolean;
    let q5 = context.state.get("q5") as boolean;
    let q6 = context.state.get("q6") as boolean;
    let q7 = context.state.get("q7") as boolean;

    // When LE is high, latch is transparent
    if (le === true) {
      q0 = getSingleInput(context.input, "D0") === true;
      q1 = getSingleInput(context.input, "D1") === true;
      q2 = getSingleInput(context.input, "D2") === true;
      q3 = getSingleInput(context.input, "D3") === true;
      q4 = getSingleInput(context.input, "D4") === true;
      q5 = getSingleInput(context.input, "D5") === true;
      q6 = getSingleInput(context.input, "D6") === true;
      q7 = getSingleInput(context.input, "D7") === true;
    }

    // Calculate parity (odd parity: output high if odd number of 1s including PE)
    const pe = getSingleInput(context.input, "PE") === true;
    let parity = pe;
    if (q0) parity = !parity;
    if (q1) parity = !parity;
    if (q2) parity = !parity;
    if (q3) parity = !parity;
    if (q4) parity = !parity;
    if (q5) parity = !parity;
    if (q6) parity = !parity;
    if (q7) parity = !parity;

    // Output enable (active-low)
    const outputEnabled = oe !== true;

    const outputs: Record<string, LogicValue> = {
      Q0: outputEnabled ? q0 : null,
      Q1: outputEnabled ? q1 : null,
      Q2: outputEnabled ? q2 : null,
      Q3: outputEnabled ? q3 : null,
      Q4: outputEnabled ? q4 : null,
      Q5: outputEnabled ? q5 : null,
      Q6: outputEnabled ? q6 : null,
      Q7: outputEnabled ? q7 : null,
      PO: outputEnabled ? parity : null,
    };

    return [{
      ticks: 0,
      output: outputs,
      state: { q0, q1, q2, q3, q4, q5, q6, q7 },
    }];
  },

  Component: Component74LS873,

  testCases: {
    sequences: [
      {
        description: "LE=H (transparent), OE=L: Q0 follows D0",
        steps: [
          { tick: 0, inputs: { OE: false, LE: true, D0: true, PE: false }, expectedOutputs: { Q0: true } },
          { tick: 1, inputs: { OE: false, LE: true, D0: false, PE: false }, expectedOutputs: { Q0: false } },
        ],
      },
      {
        description: "LE=L (latched): Q0 holds value",
        initialState: { q0: true, q1: false, q2: false, q3: false, q4: false, q5: false, q6: false, q7: false },
        steps: [
          { tick: 0, inputs: { OE: false, LE: false, D0: false }, expectedOutputs: { Q0: true } },
        ],
      },
      {
        description: "OE=H: outputs high-Z",
        steps: [
          { tick: 0, inputs: { OE: true, LE: true, D0: true }, expectedOutputs: { Q0: null, PO: null } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS873 Demo",
    description: "8-bit transparent latch with parity output.",
    width: 400,
    height: 440,
    schematic: {
      version: 1,
      nextDeviceId: 5,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 80 },
        { id: "D1", type: "GND", x: 60, y: 140 },
        { id: "D2", type: "74LS873", x: 180, y: 200 },
        { id: "D3", type: "LED", x: 320, y: 240 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "LE" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "OE" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "D0" } },
        { from: { deviceId: "D2", pinName: "Q0" }, to: { deviceId: "D3", pinName: "IN" } },
      ],
    },
  },
};
