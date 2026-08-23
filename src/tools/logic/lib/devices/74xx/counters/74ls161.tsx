"use client";

/**
 * 74LS161 - 4-Bit Synchronous Binary Counter with Asynchronous Clear
 * 16-pin DIP package (real IC pinout)
 * Same as 74LS163 but with asynchronous clear instead of synchronous
 *
 * Pinout:
 * 1: CLR     16: VCC (not simulated)
 * 2: CLK     15: RCO
 * 3: A       14: QA
 * 4: B       13: QB
 * 5: C       12: QC
 * 6: D       11: QD
 * 7: ENP     10: ENT
 * 8: GND      9: LOAD
 *
 * CLR = Asynchronous clear (active-low)
 * LOAD = Parallel load (active-low, synchronous)
 * ENP, ENT = Count enable (both must be high to count)
 * RCO = Ripple carry out (high when count = 15 and ENT is high)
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

function Component74LS161({ x, y, mode, context }: DeviceComponentProps) {
  // Show counter value
  const count = context.state.get("count") as number ?? 0;

  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS161">
      {mode === "run" && (
        <text x={BODY_WIDTH / 2} y={8} fill="#22c55e" fontSize={10} fontFamily="monospace" textAnchor="middle" fontWeight="bold">
          {count.toString(16).toUpperCase()}
        </text>
      )}
    </DipPackage>
  );
}

export const IC_74LS161_DEFINITION: DeviceDefinition = {
  displayName: "74LS161",
  description: "4-Bit Binary Counter with Async Clear (16-pin DIP)",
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

    // Asynchronous clear (active-low) - happens immediately
    if (clr === false) {
      count = 0;
    } else if (isRisingEdge(prevClk, clk)) {
      if (load === false) {
        // Parallel load (synchronous)
        count = 0;
        if (getSingleInput(context.input, "A") === true) count |= 0x1;
        if (getSingleInput(context.input, "B") === true) count |= 0x2;
        if (getSingleInput(context.input, "C") === true) count |= 0x4;
        if (getSingleInput(context.input, "D") === true) count |= 0x8;
      } else if (enp === true && ent === true) {
        // Count
        count = (count + 1) & 0xF;
      }
    }

    // RCO is high when count=15 AND ENT is high
    const rco = (count === 0xF) && (ent === true);

    return [{
      ticks: 0,
      output: {
        QA: (count & 0x1) !== 0,
        QB: (count & 0x2) !== 0,
        QC: (count & 0x4) !== 0,
        QD: (count & 0x8) !== 0,
        RCO: rco,
      },
      state: {
        count,
        prevClk: clk,
      },
    }];
  },

  Component: Component74LS161,

  testCases: {
    sequences: [
      {
        description: "Asynchronous clear (CLR=L)",
        initialState: { count: 10, prevClk: false },
        steps: [
          { tick: 0, inputs: { CLR: false, CLK: false, LOAD: true, ENP: true, ENT: true }, expectedOutputs: { QA: false, QB: false, QC: false, QD: false } },
        ],
      },
      {
        description: "Count on rising edge when enabled",
        initialState: { count: 5, prevClk: false },
        steps: [
          { tick: 0, inputs: { CLR: true, CLK: false, LOAD: true, ENP: true, ENT: true } },
          { tick: 1, inputs: { CLR: true, CLK: true, LOAD: true, ENP: true, ENT: true }, expectedOutputs: { QA: false, QB: true, QC: true, QD: false } },
        ],
      },
      {
        description: "RCO high when count=15 and ENT=H",
        initialState: { count: 15, prevClk: true },
        steps: [
          { tick: 0, inputs: { CLR: true, CLK: true, LOAD: true, ENP: true, ENT: true }, expectedOutputs: { QA: true, QB: true, QC: true, QD: true, RCO: true } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS161 Demo",
    description: "4-bit binary counter with asynchronous clear.",
    width: 400,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "VCC", x: 80, y: 90 },
        { id: "D1", type: "FREE_CLOCK", x: 60, y: 130, config: { period: 10 } },
        { id: "D2", type: "74LS161", x: 180, y: 180 },
        { id: "D3", type: "LED", x: 320, y: 110 },
        { id: "D4", type: "LED", x: 320, y: 150 },
        { id: "D5", type: "LED", x: 320, y: 190 },
        { id: "D6", type: "LED", x: 320, y: 230 },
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
      ],
    },
  },
};
