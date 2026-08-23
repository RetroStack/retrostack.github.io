"use client";

/**
 * 74LS176 - Presettable Decade Counter/Latch
 * 14-pin DIP package
 *
 * Pinout:
 * 1: LOAD   14: VCC (not simulated)
 * 2: QC     13: CLR
 * 3: D0     12: QB
 * 4: D1     11: QA
 * 5: CLK1   10: D3
 * 6: CLK2    9: D2
 * 7: GND     8: QD
 *
 * Decade counter (0-9) with parallel load
 * - CLK1: Clock input for LSB (divide by 2)
 * - CLK2: Clock input for upper bits (divide by 5)
 * - LOAD (active-low): Load parallel data
 * - CLR (active-low): Asynchronous clear
 * - D0-D3: Parallel data inputs
 * - QA-QD: Counter outputs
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

const PIN_TABLE: DipPinTable = {
  pinCount: 14,
  left: [
    { name: "LOAD", slot: -3 },
    { name: "QC", slot: -2, kind: "output" },
    { name: "D0", slot: -1 },
    { name: "D1", slot: 0 },
    { name: "CLK1", slot: 1 },
    { name: "CLK2", slot: 2 },
  ],
  right: [
    { name: "CLR", slot: -3 },
    { name: "QB", slot: -2, kind: "output" },
    { name: "QA", slot: -1, kind: "output" },
    { name: "D3", slot: 0 },
    { name: "D2", slot: 1 },
    { name: "QD", slot: 2, kind: "output" },
  ],
};

function Component74LS176({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS176" sublabel="Decade Ctr" />
  );
}

export const IC_74LS176_DEFINITION: DeviceDefinition = {
  displayName: "74LS176",
  description: "Presettable Decade Counter/Latch (14-pin DIP)",
  isBasic: false,
  category: "74xx-counters",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  getInitialState: () => ({
    count: 0,
    prevClk1: false,
    prevClk2: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let count = (context.state.get("count") as number) ?? 0;
    const prevClk1 = context.state.get("prevClk1") as LogicValue;
    const prevClk2 = context.state.get("prevClk2") as LogicValue;

    const clr = getSingleInput(context.input, "CLR");
    const load = getSingleInput(context.input, "LOAD");
    const clk1 = getSingleInput(context.input, "CLK1");
    const clk2 = getSingleInput(context.input, "CLK2");

    // Get parallel data
    const d0 = getSingleInput(context.input, "D0") === true ? 1 : 0;
    const d1 = getSingleInput(context.input, "D1") === true ? 2 : 0;
    const d2 = getSingleInput(context.input, "D2") === true ? 4 : 0;
    const d3 = getSingleInput(context.input, "D3") === true ? 8 : 0;
    const loadData = Math.min(d0 + d1 + d2 + d3, 9); // Clamp to decade

    // CLR is active-low (asynchronous)
    if (clr === false) {
      count = 0;
    } else if (load === false) {
      // LOAD is active-low
      count = loadData;
    } else {
      // The 74LS176 has separate clocks for LSB and upper bits
      // CLK1 clocks the LSB (divide by 2)
      // CLK2 clocks the upper 3 bits (divide by 5)
      // For simplicity, we'll use CLK1 as the main counter clock
      if (isRisingEdge(prevClk1, clk1)) {
        count = (count + 1) % 10;
      }
    }

    const qa = (count & 1) === 1;
    const qb = (count & 2) === 2;
    const qc = (count & 4) === 4;
    const qd = (count & 8) === 8;

    return [{
      ticks: 0,
      output: {
        "QA": qa,
        "QB": qb,
        "QC": qc,
        "QD": qd,
      },
      state: {
        count,
        prevClk1: clk1,
        prevClk2: clk2,
      },
    }];
  },

  Component: Component74LS176,

  testCases: {
    sequences: [
      {
        description: "CLR=L clears counter asynchronously",
        initialState: { count: 7, prevClk1: true, prevClk2: true },
        steps: [
          { tick: 0, inputs: { CLR: false, LOAD: true, CLK1: true, CLK2: true }, expectedOutputs: { QA: false, QB: false, QC: false, QD: false } },
        ],
      },
      {
        description: "LOAD=L loads parallel data",
        steps: [
          { tick: 0, inputs: { CLR: true, LOAD: false, CLK1: false, CLK2: false, D0: true, D1: false, D2: true, D3: false }, expectedOutputs: { QA: true, QB: false, QC: true, QD: false } },
        ],
      },
      {
        description: "Counts on rising edge of CLK1",
        steps: [
          { tick: 0, inputs: { CLR: true, LOAD: true, CLK1: false, CLK2: true } },
          { tick: 1, inputs: { CLR: true, LOAD: true, CLK1: true, CLK2: true }, expectedOutputs: { QA: true, QB: false, QC: false, QD: false } },
          { tick: 2, inputs: { CLR: true, LOAD: true, CLK1: false, CLK2: true } },
          { tick: 3, inputs: { CLR: true, LOAD: true, CLK1: true, CLK2: true }, expectedOutputs: { QA: false, QB: true, QC: false, QD: false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS176 Demo",
    description: "Presettable decade counter. Counts 0-9.",
    width: 400,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 7,
      devices: [
        { id: "D0", type: "VCC", x: 300, y: 80 },
        { id: "D1", type: "FREE_CLOCK", x: 60, y: 180, config: { period: 8 } },
        { id: "D2", type: "74LS176", x: 180, y: 140 },
        { id: "D3", type: "LED", x: 320, y: 100 },
        { id: "D4", type: "LED", x: 320, y: 140 },
        { id: "D5", type: "LED", x: 100, y: 100 },
        { id: "D6", type: "LED", x: 320, y: 180 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "CLR" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "LOAD" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "CLK1" } },
        { from: { deviceId: "D2", pinName: "QA" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "QB" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "QC" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "QD" }, to: { deviceId: "D6", pinName: "IN" } },
      ],
    },
  },
};
