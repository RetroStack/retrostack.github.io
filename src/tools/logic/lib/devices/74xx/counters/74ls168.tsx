"use client";

/**
 * 74LS168 - Synchronous Up/Down Decade Counter
 * 16-pin DIP package
 *
 * Pinout:
 * 1: U/D   16: VCC (not simulated)
 * 2: CLK   15: RCO
 * 3: A     14: QA
 * 4: B     13: QB
 * 5: C     12: QC
 * 6: D     11: QD
 * 7: ENP   10: ENT
 * 8: GND    9: LOAD
 *
 * U/D = Up/Down (H=up, L=down)
 * ENP, ENT = Enable inputs (both must be low to count)
 * LOAD = Load (active-low, synchronous)
 * RCO = Ripple Carry Out
 * Counts 0-9 in BCD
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

function Component74LS168({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS168" sublabel="U/D Decade" />
  );
}

export const IC_74LS168_DEFINITION: DeviceDefinition = {
  displayName: "74LS168",
  description: "Synchronous Up/Down Decade Counter (16-pin DIP)",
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

    const clk = getSingleInput(context.input, "CLK");
    const load = getSingleInput(context.input, "LOAD");
    const enp = getSingleInput(context.input, "ENP");
    const ent = getSingleInput(context.input, "ENT");
    const ud = getSingleInput(context.input, "U/D");

    if (isRisingEdge(prevClk, clk)) {
      if (load === false) {
        // Synchronous load
        const a = getSingleInput(context.input, "A") === true ? 1 : 0;
        const b = getSingleInput(context.input, "B") === true ? 2 : 0;
        const c = getSingleInput(context.input, "C") === true ? 4 : 0;
        const d = getSingleInput(context.input, "D") === true ? 8 : 0;
        count = (d + c + b + a) % 10; // BCD, limit to 0-9
      } else if (enp === false && ent === false) {
        // Count enabled
        if (ud === true) {
          // Count up
          count = count >= 9 ? 0 : count + 1;
        } else {
          // Count down
          count = count <= 0 ? 9 : count - 1;
        }
      }
    }

    // RCO active when terminal count and ENT low
    let rco = false;
    if (ent === false) {
      if (ud === true && count === 9) {
        rco = true;
      } else if (ud === false && count === 0) {
        rco = true;
      }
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
      state: { count, prevClk: clk },
    }];
  },

  Component: Component74LS168,

  testCases: {
    sequences: [
      {
        description: "Counts up BCD when U/D=H and ENP=L, ENT=L",
        steps: [
          { tick: 0, inputs: { "U/D": true, LOAD: true, ENP: false, ENT: false, CLK: false } },
          { tick: 1, inputs: { "U/D": true, LOAD: true, ENP: false, ENT: false, CLK: true }, expectedOutputs: { QA: true, QB: false, QC: false, QD: false } },
          { tick: 2, inputs: { "U/D": true, LOAD: true, ENP: false, ENT: false, CLK: false } },
          { tick: 3, inputs: { "U/D": true, LOAD: true, ENP: false, ENT: false, CLK: true }, expectedOutputs: { QA: false, QB: true, QC: false, QD: false } },
        ],
      },
      {
        description: "Counts down BCD when U/D=L",
        initialState: { count: 5, prevClk: false },
        steps: [
          { tick: 0, inputs: { "U/D": false, LOAD: true, ENP: false, ENT: false, CLK: true }, expectedOutputs: { QA: false, QB: false, QC: true, QD: false } },
        ],
      },
      {
        description: "RCO active when count=9 and U/D=H and ENT=L",
        initialState: { count: 9, prevClk: true },
        steps: [
          { tick: 0, inputs: { "U/D": true, LOAD: true, ENP: false, ENT: false, CLK: true }, expectedOutputs: { RCO: true } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS168 Demo",
    description: "Synchronous up/down decade counter (0-9).",
    width: 400,
    height: 380,
    schematic: {
      version: 1,
      nextDeviceId: 7,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 240 },
        { id: "D1", type: "VCC", x: 320, y: 200 },
        { id: "D2", type: "FREE_CLOCK", x: 50, y: 140 },
        { id: "D3", type: "74LS168", x: 180, y: 180 },
        { id: "D4", type: "LED", x: 320, y: 120 },
        { id: "D5", type: "LED", x: 320, y: 150 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "U/D" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "LOAD" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "ENP" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "ENT" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D3", pinName: "CLK" } },
        { from: { deviceId: "D3", pinName: "QA" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "QB" }, to: { deviceId: "D5", pinName: "IN" } },
      ],
    },
  },
};
