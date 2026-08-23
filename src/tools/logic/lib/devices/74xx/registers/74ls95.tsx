"use client";

/**
 * 74LS95 - 4-Bit Parallel-Access Shift Register
 * 14-pin DIP package (real IC pinout)
 *
 * Pinout:
 * 1: SER    14: VCC (not simulated)
 * 2: A      13: QD
 * 3: B      12: QC
 * 4: C      11: QB
 * 5: D      10: QA
 * 6: MODE    9: CLK2 (parallel load)
 * 7: GND     8: CLK1 (shift)
 *
 * MODE=L: Serial shift right on CLK1
 * MODE=H: Parallel load on CLK2
 * SER = Serial input
 * A-D = Parallel inputs
 * QA-QD = Outputs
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
  pinCount: 14,
  left: [
    { name: "SER", slot: -3 },
    { name: "A", slot: -2 },
    { name: "B", slot: -1 },
    { name: "C", slot: 0 },
    { name: "D", slot: 1 },
    { name: "MODE", slot: 2 },
  ],
  right: [
    { name: "QD", slot: -3, kind: "output" },
    { name: "QC", slot: -2, kind: "output" },
    { name: "QB", slot: -1, kind: "output" },
    { name: "QA", slot: 0, kind: "output" },
    { name: "CLK2", slot: 1 },
    { name: "CLK1", slot: 2 },
  ],
};

function Component74LS95({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS95" sublabel="4-bit Shift" />
  );
}

export const IC_74LS95_DEFINITION: DeviceDefinition = {
  displayName: "74LS95",
  description: "4-Bit Parallel-Access Shift Register (14-pin DIP)",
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
    prevClk1: false,
    prevClk2: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let qa = (context.state.get("qa") as boolean) ?? false;
    let qb = (context.state.get("qb") as boolean) ?? false;
    let qc = (context.state.get("qc") as boolean) ?? false;
    let qd = (context.state.get("qd") as boolean) ?? false;
    const prevClk1 = context.state.get("prevClk1") as boolean | undefined;
    const prevClk2 = context.state.get("prevClk2") as boolean | undefined;

    const mode = getSingleInput(context.input, "MODE");
    const clk1 = getSingleInput(context.input, "CLK1");
    const clk2 = getSingleInput(context.input, "CLK2");

    if (mode === false) {
      // Shift mode: shift right on CLK1 rising edge
      if (isRisingEdge(prevClk1, clk1)) {
        const ser = getSingleInput(context.input, "SER");
        qd = qc;
        qc = qb;
        qb = qa;
        qa = ser === true;
      }
    } else {
      // Parallel load mode: load on CLK2 rising edge
      if (isRisingEdge(prevClk2, clk2)) {
        qa = getSingleInput(context.input, "A") === true;
        qb = getSingleInput(context.input, "B") === true;
        qc = getSingleInput(context.input, "C") === true;
        qd = getSingleInput(context.input, "D") === true;
      }
    }

    return [{
      ticks: 0,
      output: {
        QA: qa,
        QB: qb,
        QC: qc,
        QD: qd,
      },
      state: { qa, qb, qc, qd, prevClk1: clk1, prevClk2: clk2 },
    }];
  },

  Component: Component74LS95,

  testCases: {
    sequences: [
      {
        description: "MODE=L: Serial shift right on CLK1",
        initialState: { qa: false, qb: false, qc: false, qd: false, prevClk1: false, prevClk2: false },
        steps: [
          { tick: 0, inputs: { MODE: false, CLK1: true, CLK2: false, SER: true }, expectedOutputs: { QA: true, QD: false } },
          { tick: 1, inputs: { MODE: false, CLK1: false, CLK2: false, SER: true }, expectedOutputs: { QA: true } },
          { tick: 2, inputs: { MODE: false, CLK1: true, CLK2: false, SER: false }, expectedOutputs: { QA: false, QB: true } },
        ],
      },
      {
        description: "MODE=H: Parallel load on CLK2",
        initialState: { qa: false, qb: false, qc: false, qd: false, prevClk1: false, prevClk2: false },
        steps: [
          { tick: 0, inputs: { MODE: true, CLK1: false, CLK2: true, A: true, B: false, C: true, D: false }, expectedOutputs: { QA: true, QB: false, QC: true, QD: false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS95 Demo",
    description: "4-bit shift register. MODE=L shifts, MODE=H loads parallel.",
    width: 400,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "GND", x: 60, y: 200 },
        { id: "D1", type: "VCC", x: 60, y: 80 },
        { id: "D2", type: "FREE_CLOCK", x: 320, y: 200 },
        { id: "D3", type: "74LS95", x: 180, y: 150 },
        { id: "D4", type: "LED", x: 320, y: 80 },
        { id: "D5", type: "LED", x: 320, y: 110 },
        { id: "D6", type: "LED", x: 320, y: 140 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "MODE" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "SER" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D3", pinName: "CLK1" } },
        { from: { deviceId: "D3", pinName: "QA" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "QB" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "QC" }, to: { deviceId: "D6", pinName: "IN" } },
      ],
    },
  },
};
