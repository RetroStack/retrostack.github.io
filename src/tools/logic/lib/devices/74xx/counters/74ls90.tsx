"use client";

/**
 * 74LS90 - Decade Counter (Divide-by-2 and Divide-by-5)
 * 14-pin DIP package (real IC pinout)
 * BCD decade counter with separate divide-by-2 and divide-by-5 sections
 *
 * Pinout:
 * 1: B      14: A (clock input for divide-by-2)
 * 2: R0(1)  13: NC
 * 3: R0(2)  12: QA
 * 4: NC     11: QD
 * 5: VCC    10: GND
 * 6: R9(1)   9: QB
 * 7: R9(2)   8: QC
 *
 * A is clock input for divide-by-2 section (QA)
 * B is clock input for divide-by-5 section (QB, QC, QD)
 * R0 = Reset to 0 when both R0(1) and R0(2) high
 * R9 = Set to 9 when both R9(1) and R9(2) high
 */

import type {
  DeviceContext,
  LogicValue,
  ComputeResults,
} from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps } from "@/tools/logic/lib/devices/index";
import { DipPackage } from "@/tools/logic/lib/devices/shared/DipPackage";
import { dipLayout, type DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { isFallingEdge, getSingleInput } from "@/tools/logic/lib/utils";

const BODY_WIDTH = 60;

const PIN_TABLE: DipPinTable = {
  pinCount: 14,
  left: [
    { name: "B", slot: -3 },
    { name: "R01", slot: -2 },
    { name: "R02", slot: -1 },
    { name: "R91", slot: 1 },
    { name: "R92", slot: 2 },
  ],
  right: [
    { name: "A", slot: -3 },
    { name: "QA", slot: -2, kind: "output" },
    { name: "QD", slot: -1, kind: "output" },
    { name: "QB", slot: 1, kind: "output" },
    { name: "QC", slot: 2, kind: "output" },
  ],
};

function Component74LS90({ x, y, mode, context }: DeviceComponentProps) {
  // Show counter value
  const count = context.state.get("count") as number ?? 0;

  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS90">
      {mode === "run" && (
        <text x={BODY_WIDTH / 2} y={8} fill="#22c55e" fontSize={10} fontFamily="monospace" textAnchor="middle" fontWeight="bold">
          {count}
        </text>
      )}
    </DipPackage>
  );
}

export const IC_74LS90_DEFINITION: DeviceDefinition = {
  displayName: "74LS90",
  description: "Decade Counter (Divide-by-2 and Divide-by-5) (14-pin DIP)",
  isBasic: false,
  category: "74xx-counters",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  getInitialState: () => ({
    count: 0,
    prevClkA: true,
    prevClkB: true,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let count = (context.state.get("count") as number) ?? 0;
    const prevClkA = context.state.get("prevClkA") as LogicValue;
    const prevClkB = context.state.get("prevClkB") as LogicValue;

    const a = getSingleInput(context.input, "A");
    const b = getSingleInput(context.input, "B");
    const r01 = getSingleInput(context.input, "R01");
    const r02 = getSingleInput(context.input, "R02");
    const r91 = getSingleInput(context.input, "R91");
    const r92 = getSingleInput(context.input, "R92");

    // Reset to 0
    if (r01 === true && r02 === true) {
      count = 0;
    }
    // Set to 9
    else if (r91 === true && r92 === true) {
      count = 9;
    }
    else {
      // For BCD counting, connect QA to B:
      // A clocks the divide-by-2 (QA)
      // B clocks the divide-by-5 (QB, QC, QD)

      const qa = (count & 1);
      const bcd5 = (count >> 1) & 0x7; // bits 1,2,3

      // Divide-by-2 section (negative edge triggered)
      let newQa = qa;
      if (isFallingEdge(prevClkA, a)) {
        newQa = qa === 0 ? 1 : 0;
      }

      // Divide-by-5 section (negative edge triggered)
      let newBcd5 = bcd5;
      if (isFallingEdge(prevClkB, b)) {
        newBcd5 = bcd5 >= 4 ? 0 : bcd5 + 1;
      }

      count = newQa | (newBcd5 << 1);
    }

    return [{
      ticks: 0,
      output: {
        QA: (count & 1) === 1,
        QB: (count & 2) === 2,
        QC: (count & 4) === 4,
        QD: (count & 8) === 8,
      },
      state: {
        count,
        prevClkA: a,
        prevClkB: b,
      },
    }];
  },

  Component: Component74LS90,

  testCases: {
    sequences: [
      {
        description: "Reset to 0 when R01 and R02 are high",
        initialState: { count: 7, prevClkA: true, prevClkB: true },
        steps: [
          { tick: 0, inputs: { R01: true, R02: true, R91: false, R92: false, A: true, B: true }, expectedOutputs: { QA: false, QB: false, QC: false, QD: false } },
        ],
      },
      {
        description: "Set to 9 when R91 and R92 are high",
        initialState: { count: 0, prevClkA: true, prevClkB: true },
        steps: [
          { tick: 0, inputs: { R01: false, R02: false, R91: true, R92: true, A: true, B: true }, expectedOutputs: { QA: true, QB: false, QC: false, QD: true } },
        ],
      },
      {
        description: "Divide-by-2 on A clock falling edge",
        initialState: { count: 0, prevClkA: true, prevClkB: true },
        steps: [
          { tick: 0, inputs: { R01: false, R02: false, R91: false, R92: false, A: true, B: true } },
          { tick: 1, inputs: { R01: false, R02: false, R91: false, R92: false, A: false, B: true }, expectedOutputs: { QA: true } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS90 Demo",
    description: "Decade counter. Connect QA to B for BCD counting. R0 resets, R9 sets to 9.",
    width: 450,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "GND", x: 80, y: 110 },
        { id: "D1", type: "FREE_CLOCK", x: 310, y: 100, config: { period: 10 } },
        { id: "D2", type: "74LS90", x: 180, y: 160 },
        { id: "D3", type: "LED", x: 320, y: 130 },
        { id: "D4", type: "LED", x: 320, y: 200 },
        { id: "D5", type: "LED", x: 320, y: 230 },
        { id: "D6", type: "LED", x: 320, y: 145 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "R01" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "R02" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "R91" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "R92" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "A" } },
        { from: { deviceId: "D2", pinName: "QA" }, to: { deviceId: "D2", pinName: "B" } },
        { from: { deviceId: "D2", pinName: "QA" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "QB" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "QC" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "QD" }, to: { deviceId: "D6", pinName: "IN" } },
      ],
    },
  },
};
