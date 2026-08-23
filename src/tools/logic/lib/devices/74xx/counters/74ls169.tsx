"use client";

/**
 * 74LS169 - Synchronous 4-Bit Up/Down Binary Counter
 * 16-pin DIP package (real IC pinout)
 * Synchronous up/down counter with parallel load
 *
 * Pinout:
 * 1: U/D    16: VCC (not simulated)
 * 2: CLK    15: RCO (ripple carry out)
 * 3: A      14: QA
 * 4: B      13: QB
 * 5: C      12: QC
 * 6: D      11: QD
 * 7: ENP    10: ENT
 * 8: GND     9: LOAD
 *
 * U/D: H=count up, L=count down
 * Count when ENP=L and ENT=L
 * Load parallel data when LOAD=L
 * RCO goes low at terminal count when ENT=L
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
    { name: "U/D", slot: -3.5 },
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

function Component74LS169({ x, y, mode, context }: DeviceComponentProps) {
  // Get count for display
  const count = context.state.get("count") as number ?? 0;

  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS169">
      {mode === "run" && (
        <text x={BODY_WIDTH / 2} y={8} fill="#22c55e" fontSize={10} fontFamily="monospace" textAnchor="middle" fontWeight="bold">
          {count.toString(16).toUpperCase()}
        </text>
      )}
    </DipPackage>
  );
}

export const IC_74LS169_DEFINITION: DeviceDefinition = {
  displayName: "74LS169",
  description: "Synchronous Up/Down 4-Bit Binary Counter (16-pin DIP)",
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

    const ud = getSingleInput(context.input, "U/D");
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
      if (load === false) {
        // Parallel load (active-low)
        count = loadData;
      } else if (enp === false && ent === false) {
        // Count (enables are active-low)
        if (ud === true) {
          // Count up
          count = (count + 1) & 0xF;
        } else {
          // Count down
          count = (count - 1 + 16) & 0xF;
        }
      }
    }

    // RCO is low at terminal count when ENT=L
    // Terminal count: 15 when counting up, 0 when counting down
    let rco: boolean;
    if (ent === false) {
      if (ud === true) {
        rco = count !== 15; // Active-low, so low when at 15
      } else {
        rco = count !== 0; // Active-low, so low when at 0
      }
    } else {
      rco = true; // Inactive when ENT is high
    }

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

  Component: Component74LS169,

  testCases: {
    sequences: [
      {
        description: "Counts up on rising edge when U/D=H and ENP=L, ENT=L",
        steps: [
          { tick: 0, inputs: { "U/D": true, LOAD: true, ENP: false, ENT: false, CLK: false } },
          { tick: 1, inputs: { "U/D": true, LOAD: true, ENP: false, ENT: false, CLK: true }, expectedOutputs: { QA: true, QB: false, QC: false, QD: false } },
          { tick: 2, inputs: { "U/D": true, LOAD: true, ENP: false, ENT: false, CLK: false } },
          { tick: 3, inputs: { "U/D": true, LOAD: true, ENP: false, ENT: false, CLK: true }, expectedOutputs: { QA: false, QB: true, QC: false, QD: false } },
        ],
      },
      {
        description: "Counts down when U/D=L",
        initialState: { count: 5, prevClk: false },
        steps: [
          { tick: 0, inputs: { "U/D": false, LOAD: true, ENP: false, ENT: false, CLK: true }, expectedOutputs: { QA: false, QB: false, QC: true, QD: false } },
        ],
      },
      {
        description: "RCO low at terminal count (15) when counting up",
        initialState: { count: 15, prevClk: true },
        steps: [
          { tick: 0, inputs: { "U/D": true, LOAD: true, ENP: false, ENT: false, CLK: true }, expectedOutputs: { RCO: false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS169 Demo",
    description: "Up/down 4-bit binary counter. U/D high=up, low=down.",
    width: 450,
    height: 380,
    schematic: {
      version: 1,
      nextDeviceId: 10,
      devices: [
        { id: "D0", type: "VCC", x: 80, y: 50 },
        { id: "D1", type: "GND", x: 60, y: 250 },
        { id: "D2", type: "FREE_CLOCK", x: 60, y: 100, config: { period: 10 } },
        { id: "D3", type: "74LS169", x: 180, y: 180 },
        { id: "D4", type: "LED", x: 330, y: 100 },
        { id: "D5", type: "LED", x: 330, y: 140 },
        { id: "D6", type: "LED", x: 330, y: 180 },
        { id: "D7", type: "LED", x: 330, y: 220 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "U/D" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "LOAD" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "ENP" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "ENT" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D3", pinName: "CLK" } },
        { from: { deviceId: "D3", pinName: "QA" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "QB" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "QC" }, to: { deviceId: "D6", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "QD" }, to: { deviceId: "D7", pinName: "IN" } },
      ],
    },
  },
};
