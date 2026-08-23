"use client";

/**
 * 74LS163 - 4-Bit Synchronous Binary Counter with Synchronous Clear
 * 16-pin DIP package (real IC pinout)
 * Fully synchronous operation with parallel load
 *
 * Pinout:
 * 1: CLR    16: VCC (not simulated)
 * 2: CLK    15: RCO (ripple carry out)
 * 3: A      14: QA
 * 4: B      13: QB
 * 5: C      12: QC
 * 6: D      11: QD
 * 7: ENP    10: ENT
 * 8: GND     9: LOAD
 *
 * Count when ENP=H and ENT=H
 * Load parallel data when LOAD=L
 * Clear (sync) when CLR=L
 * RCO goes high when count=15 and ENT=H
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
    { name: "CLK", slot: -2.5 },
    { name: "A", slot: -1.5 },
    { name: "B", slot: -0.5 },
    { name: "C", slot: 0.5 },
    { name: "D", slot: 1.5 },
    { name: "ENP", slot: 2.5 },
  ],
  right: [
    { name: "RCO", slot: -3.5, kind: "output" },
    { name: "QA", slot: -2.5, kind: "output" },
    { name: "QB", slot: -1.5, kind: "output" },
    { name: "QC", slot: -0.5, kind: "output" },
    { name: "QD", slot: 0.5, kind: "output" },
    { name: "ENT", slot: 1.5 },
    { name: "LOAD", slot: 2.5 },
  ],
};

function Component74LS163({ x, y, mode, context }: DeviceComponentProps) {
  // Get count for display
  const count = context.state.get("count") as number ?? 0;

  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS163">
      {mode === "run" && (
        <text x={BODY_WIDTH / 2} y={8} fill="#22c55e" fontSize={10} fontFamily="monospace" textAnchor="middle" fontWeight="bold">
          {count.toString(16).toUpperCase()}
        </text>
      )}
    </DipPackage>
  );
}

export const IC_74LS163_DEFINITION: DeviceDefinition = {
  displayName: "74LS163",
  description: "4-Bit Synchronous Binary Counter (16-pin DIP)",
  isBasic: false,
  category: "74xx-counters",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  getInitialState: () => ({
    count: 0,
    prevClk: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let count = (context.state.get("count") as number) ?? 0;
    const prevClk = context.state.get("prevClk") as LogicValue;

    const clr = getSingleInput(context.input, "CLR");
    const clk = getSingleInput(context.input, "CLK");
    const load = getSingleInput(context.input, "LOAD");
    const enp = getSingleInput(context.input, "ENP");
    const ent = getSingleInput(context.input, "ENT");

    // Get parallel load data
    const a = getSingleInput(context.input, "A") === true ? 1 : 0;
    const b = getSingleInput(context.input, "B") === true ? 2 : 0;
    const c = getSingleInput(context.input, "C") === true ? 4 : 0;
    const d = getSingleInput(context.input, "D") === true ? 8 : 0;
    const loadData = a | b | c | d;

    // Synchronous operations on rising edge
    if (isRisingEdge(prevClk, clk)) {
      if (clr === false) {
        // Synchronous clear (active-low)
        count = 0;
      } else if (load === false) {
        // Parallel load (active-low)
        count = loadData;
      } else if (enp === true && ent === true) {
        // Count
        count = (count + 1) & 0xF;
      }
    }

    // RCO is high when count=15 and ENT=H (combinational)
    const rco = count === 15 && ent === true;

    return [{
      ticks: 0,
      output: {
        QA: (count & 1) === 1,
        QB: (count & 2) === 2,
        QC: (count & 4) === 4,
        QD: (count & 8) === 8,
        RCO: rco,
      },
      state: {
        count,
        prevClk: clk,
      },
    }];
  },

  Component: Component74LS163,

  testCases: {
    sequences: [
      {
        description: "Counts on rising edge when enabled",
        steps: [
          { tick: 0, inputs: { CLR: true, LOAD: true, ENP: true, ENT: true, CLK: false, A: false, B: false, C: false, D: false } },
          { tick: 1, inputs: { CLR: true, LOAD: true, ENP: true, ENT: true, CLK: true }, expectedOutputs: { QA: true, QB: false, QC: false, QD: false } },
          { tick: 2, inputs: { CLR: true, LOAD: true, ENP: true, ENT: true, CLK: false } },
          { tick: 3, inputs: { CLR: true, LOAD: true, ENP: true, ENT: true, CLK: true }, expectedOutputs: { QA: false, QB: true, QC: false, QD: false } },
        ],
      },
      {
        description: "Synchronous clear on rising edge",
        initialState: { count: 5, prevClk: false },
        steps: [
          { tick: 0, inputs: { CLR: false, LOAD: true, ENP: true, ENT: true, CLK: true }, expectedOutputs: { QA: false, QB: false, QC: false, QD: false } },
        ],
      },
      {
        description: "Parallel load on rising edge",
        steps: [
          { tick: 0, inputs: { CLR: true, LOAD: false, ENP: true, ENT: true, CLK: false, A: true, B: true, C: false, D: true } },
          { tick: 1, inputs: { CLR: true, LOAD: false, ENP: true, ENT: true, CLK: true, A: true, B: true, C: false, D: true }, expectedOutputs: { QA: true, QB: true, QC: false, QD: true } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS163 Demo",
    description: "4-bit synchronous counter. CLR clears, LOAD loads parallel data, ENP+ENT enables counting.",
    width: 450,
    height: 380,
    schematic: {
      version: 1,
      nextDeviceId: 10,
      devices: [
        { id: "D0", type: "VCC", x: 80, y: 50 },
        { id: "D1", type: "FREE_CLOCK", x: 60, y: 100, config: { period: 10 } },
        { id: "D2", type: "74LS163", x: 180, y: 180 },
        { id: "D3", type: "LED", x: 330, y: 100 },
        { id: "D4", type: "LED", x: 330, y: 140 },
        { id: "D5", type: "LED", x: 330, y: 180 },
        { id: "D6", type: "LED", x: 330, y: 220 },
        { id: "D7", type: "LED", x: 330, y: 60 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "CLR" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "LOAD" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "ENP" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "ENT" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "CLK" } },
        { from: { deviceId: "D2", pinName: "QA" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "QB" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "QC" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "QD" }, to: { deviceId: "D6", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "RCO" }, to: { deviceId: "D7", pinName: "IN" } },
      ],
    },
  },
};
