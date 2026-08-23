"use client";

/**
 * 74LS190 - Synchronous Up/Down BCD Decade Counter
 * 16-pin DIP package (real IC pinout)
 *
 * Pinout:
 * 1: B      16: VCC (not simulated)
 * 2: QB     15: A
 * 3: QA     14: CLK
 * 4: CTEN   13: D/U
 * 5: D/U    12: C (load data)
 * 6: QC     11: LOAD (active low)
 * 7: QD     10: CTEN (enable)
 * 8: GND     9: D
 *
 * Note: Simplified pinout for simulation
 * D/U = Direction (LOW=up, HIGH=down)
 * CTEN = Count enable (active-low)
 * LOAD = Parallel load (active-low)
 * RCO = Ripple carry out
 * MAX/MIN = Terminal count output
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
    { name: "D", slot: -3.5 },
    { name: "C", slot: -2.5 },
    { name: "B", slot: -1.5 },
    { name: "A", slot: -0.5 },
    { name: "LOAD", slot: 0.5 },
    { name: "CTEN", slot: 1.5 },
    { name: "D/U", slot: 2.5 },
  ],
  right: [
    { name: "CLK", slot: -3.5 },
    { name: "QD", slot: -2.5, kind: "output" },
    { name: "QC", slot: -1.5, kind: "output" },
    { name: "QB", slot: -0.5, kind: "output" },
    { name: "QA", slot: 0.5, kind: "output" },
    { name: "RCO", slot: 1.5, kind: "output" },
    { name: "MAX", slot: 2.5, kind: "output" },
  ],
};

function Component74LS190({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS190" sublabel="BCD Up/Down" />
  );
}

export const IC_74LS190_DEFINITION: DeviceDefinition = {
  displayName: "74LS190",
  description: "Synchronous Up/Down BCD Decade Counter (16-pin DIP)",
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
    const prevClk = context.state.get("prevClk") as boolean | undefined;

    const load = getSingleInput(context.input, "LOAD");
    const cten = getSingleInput(context.input, "CTEN");
    const du = getSingleInput(context.input, "D/U");
    const clk = getSingleInput(context.input, "CLK");
    const clkRising = isRisingEdge(prevClk, clk);

    // Parallel load (active-low) - asynchronous
    if (load === false) {
      let loadVal = 0;
      if (getSingleInput(context.input, "A") === true) loadVal |= 1;
      if (getSingleInput(context.input, "B") === true) loadVal |= 2;
      if (getSingleInput(context.input, "C") === true) loadVal |= 4;
      if (getSingleInput(context.input, "D") === true) loadVal |= 8;
      // BCD: limit to 0-9
      count = loadVal > 9 ? 9 : loadVal;
    } else if (clkRising && cten === false) {
      // Count on rising edge when enabled (CTEN active-low)
      if (du === false) {
        // Count up
        count = count >= 9 ? 0 : count + 1;
      } else {
        // Count down
        count = count <= 0 ? 9 : count - 1;
      }
    }

    // Terminal count detection
    const atMax = count === 9 && du === false;
    const atMin = count === 0 && du === true;
    const terminalCount = atMax || atMin;

    // RCO is active-low when at terminal count and CTEN is low
    const rco = !(terminalCount && cten === false);

    return [{
      ticks: 0,
      output: {
        QA: (count & 1) === 1,
        QB: (count & 2) === 2,
        QC: (count & 4) === 4,
        QD: (count & 8) === 8,
        RCO: rco,
        MAX: terminalCount,
      },
      state: { count, prevClk: clk },
    }];
  },

  Component: Component74LS190,

  testCases: {
    sequences: [
      {
        description: "Counts up when D/U=L and CTEN=L",
        steps: [
          { tick: 0, inputs: { LOAD: true, CTEN: false, "D/U": false, CLK: false } },
          { tick: 1, inputs: { LOAD: true, CTEN: false, "D/U": false, CLK: true }, expectedOutputs: { QA: true, QB: false, QC: false, QD: false } },
          { tick: 2, inputs: { LOAD: true, CTEN: false, "D/U": false, CLK: false } },
          { tick: 3, inputs: { LOAD: true, CTEN: false, "D/U": false, CLK: true }, expectedOutputs: { QA: false, QB: true, QC: false, QD: false } },
        ],
      },
      {
        description: "Parallel load when LOAD=L",
        steps: [
          { tick: 0, inputs: { LOAD: false, CTEN: false, "D/U": false, CLK: false, A: true, B: true, C: false, D: false }, expectedOutputs: { QA: true, QB: true, QC: false, QD: false } },
        ],
      },
      {
        description: "MAX output at terminal count (9)",
        initialState: { count: 9, prevClk: true },
        steps: [
          { tick: 0, inputs: { LOAD: true, CTEN: false, "D/U": false, CLK: true }, expectedOutputs: { MAX: true } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS190 Demo",
    description: "BCD up/down counter. D/U selects direction, CTEN enables.",
    width: 450,
    height: 380,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "GND", x: 60, y: 160 },
        { id: "D1", type: "DIP_SWITCH", x: 50, y: 220, config: { switchCount: 1 } },
        { id: "D2", type: "FREE_CLOCK", x: 320, y: 80 },
        { id: "D3", type: "74LS190", x: 180, y: 180 },
        { id: "D4", type: "LED", x: 340, y: 140 },
        { id: "D5", type: "LED", x: 340, y: 170 },
        { id: "D6", type: "LED", x: 340, y: 200 },
        { id: "D7", type: "LED", x: 340, y: 230 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "CTEN" } },
        { from: { deviceId: "D1", pinName: "Q0" }, to: { deviceId: "D3", pinName: "D/U" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D3", pinName: "CLK" } },
        { from: { deviceId: "D3", pinName: "QA" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "QB" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "QC" }, to: { deviceId: "D6", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "QD" }, to: { deviceId: "D7", pinName: "IN" } },
      ],
    },
  },
};
