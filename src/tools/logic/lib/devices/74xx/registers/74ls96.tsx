"use client";

/**
 * 74LS96 - 5-Bit Shift Register
 * 16-pin DIP package
 *
 * Pinout:
 * 1: CLK    16: VCC (not simulated)
 * 2: A      15: QE
 * 3: B      14: QD
 * 4: C      13: QC
 * 5: D      12: QB
 * 6: E      11: QA
 * 7: PE     10: CLR
 * 8: GND     9: SER
 *
 * PE = Parallel Enable (active-low)
 * CLR = Clear (active-low)
 * SER = Serial Input
 * When PE=L, parallel load on clock edge
 * When PE=H, serial shift on clock edge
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
import { getSingleInput, isRisingEdge } from "@/tools/logic/lib/utils";

const PIN_TABLE: DipPinTable = {
  pinCount: 16,
  left: [
    { name: "CLK", slot: -3.5 },
    { name: "A", slot: -2.5 },
    { name: "B", slot: -1.5 },
    { name: "C", slot: -0.5 },
    { name: "D", slot: 0.5 },
    { name: "E", slot: 1.5 },
    { name: "PE", slot: 2.5 },
  ],
  right: [
    { name: "QE", slot: -3.5, kind: "output" },
    { name: "QD", slot: -2.5, kind: "output" },
    { name: "QC", slot: -1.5, kind: "output" },
    { name: "QB", slot: -0.5, kind: "output" },
    { name: "QA", slot: 0.5, kind: "output" },
    { name: "CLR", slot: 1.5 },
    { name: "SER", slot: 2.5 },
  ],
};

function Component74LS96({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS96" sublabel="5-bit Shift" />
  );
}

export const IC_74LS96_DEFINITION: DeviceDefinition = {
  displayName: "74LS96",
  description: "5-Bit Shift Register (16-pin DIP)",
  isBasic: false,
  category: "74xx-registers",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  getInitialState: () => ({
    qa: false,
    qb: false,
    qc: false,
    qd: false,
    qe: false,
    prevClk: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let qa = (context.state.get("qa") as boolean) ?? false;
    let qb = (context.state.get("qb") as boolean) ?? false;
    let qc = (context.state.get("qc") as boolean) ?? false;
    let qd = (context.state.get("qd") as boolean) ?? false;
    let qe = (context.state.get("qe") as boolean) ?? false;
    const prevClk = context.state.get("prevClk") as boolean | undefined;

    const clk = getSingleInput(context.input, "CLK");
    const clr = getSingleInput(context.input, "CLR");
    const pe = getSingleInput(context.input, "PE");

    // Asynchronous clear (active-low)
    if (clr === false) {
      qa = false;
      qb = false;
      qc = false;
      qd = false;
      qe = false;
    } else if (isRisingEdge(prevClk, clk)) {
      if (pe === false) {
        // Parallel load
        qa = getSingleInput(context.input, "A") === true;
        qb = getSingleInput(context.input, "B") === true;
        qc = getSingleInput(context.input, "C") === true;
        qd = getSingleInput(context.input, "D") === true;
        qe = getSingleInput(context.input, "E") === true;
      } else {
        // Serial shift right
        const ser = getSingleInput(context.input, "SER");
        qe = qd;
        qd = qc;
        qc = qb;
        qb = qa;
        qa = ser === true;
      }
    }

    return [{
      ticks: 0,
      output: { QA: qa, QB: qb, QC: qc, QD: qd, QE: qe },
      state: { qa, qb, qc, qd, qe, prevClk: clk },
    }];
  },

  Component: Component74LS96,

  testCases: {
    sequences: [
      {
        description: "CLR=L clears all outputs asynchronously",
        initialState: { qa: true, qb: true, qc: true, qd: true, qe: true, prevClk: false },
        steps: [
          { tick: 0, inputs: { CLR: false, PE: true, CLK: false }, expectedOutputs: { QA: false, QE: false } },
        ],
      },
      {
        description: "PE=L: Parallel load on rising CLK",
        initialState: { qa: false, qb: false, qc: false, qd: false, qe: false, prevClk: false },
        steps: [
          { tick: 0, inputs: { CLR: true, PE: false, CLK: true, A: true, E: true }, expectedOutputs: { QA: true, QE: true } },
        ],
      },
      {
        description: "PE=H: Serial shift on rising CLK",
        initialState: { qa: false, qb: false, qc: false, qd: false, qe: false, prevClk: false },
        steps: [
          { tick: 0, inputs: { CLR: true, PE: true, CLK: true, SER: true }, expectedOutputs: { QA: true, QB: false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS96 Demo",
    description: "5-bit shift register with parallel load capability.",
    width: 400,
    height: 380,
    schematic: {
      version: 1,
      nextDeviceId: 7,
      devices: [
        { id: "D0", type: "VCC", x: 320, y: 180 },
        { id: "D1", type: "VCC", x: 320, y: 240 },
        { id: "D2", type: "FREE_CLOCK", x: 50, y: 100 },
        { id: "D3", type: "74LS96", x: 180, y: 180 },
        { id: "D4", type: "LED", x: 320, y: 100 },
        { id: "D5", type: "LED", x: 320, y: 130 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "CLR" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "PE" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "SER" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D3", pinName: "CLK" } },
        { from: { deviceId: "D3", pinName: "QA" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "QB" }, to: { deviceId: "D5", pinName: "IN" } },
      ],
    },
  },
};
