"use client";

/**
 * 74LS85 - 4-Bit Magnitude Comparator
 * 16-pin DIP package (real IC pinout)
 * Compares two 4-bit binary numbers
 *
 * Pinout:
 * 1: B3     16: VCC (not simulated)
 * 2: A<B in 15: A3
 * 3: A=B in 14: B2
 * 4: A>B in 13: A2
 * 5: A>B out 12: A1
 * 6: A=B out 11: B1
 * 7: A<B out 10: A0
 * 8: GND     9: B0
 *
 * A0-A3, B0-B3 are inputs (0 is LSB)
 * Cascade inputs allow chaining multiple comparators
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
  pinCount: 16,
  left: [
    { name: "B3", slot: -3.5 },
    { name: "IA<B", slot: -2.5 },
    { name: "IA=B", slot: -1.5 },
    { name: "IA>B", slot: -0.5 },
    { name: "OA>B", slot: 0.5, kind: "output" },
    { name: "OA=B", slot: 1.5, kind: "output" },
    { name: "OA<B", slot: 2.5, kind: "output" },
  ],
  right: [
    { name: "A3", slot: -3.5 },
    { name: "B2", slot: -2.5 },
    { name: "A2", slot: -1.5 },
    { name: "A1", slot: -0.5 },
    { name: "B1", slot: 0.5 },
    { name: "A0", slot: 1.5 },
    { name: "B0", slot: 2.5 },
  ],
};

function Component74LS85({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS85" sublabel="4-bit Comp" />
  );
}

export const IC_74LS85_DEFINITION: DeviceDefinition = {
  displayName: "74LS85",
  description: "4-Bit Magnitude Comparator (16-pin DIP)",
  isBasic: false,
  category: "74xx-arithmetic",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    // Get inputs
    const a0 = getSingleInput(context.input, "A0");
    const a1 = getSingleInput(context.input, "A1");
    const a2 = getSingleInput(context.input, "A2");
    const a3 = getSingleInput(context.input, "A3");
    const b0 = getSingleInput(context.input, "B0");
    const b1 = getSingleInput(context.input, "B1");
    const b2 = getSingleInput(context.input, "B2");
    const b3 = getSingleInput(context.input, "B3");
    const iaLtB = getSingleInput(context.input, "IA<B");
    const iaEqB = getSingleInput(context.input, "IA=B");
    const iaGtB = getSingleInput(context.input, "IA>B");

    // Check for undefined/null inputs
    if (a0 === undefined || a1 === undefined || a2 === undefined || a3 === undefined ||
        b0 === undefined || b1 === undefined || b2 === undefined || b3 === undefined ||
        a0 === null || a1 === null || a2 === null || a3 === null ||
        b0 === null || b1 === null || b2 === null || b3 === null) {
      return [{
        ticks: 0,
        output: {
          "OA>B": undefined,
          "OA=B": undefined,
          "OA<B": undefined,
        },
      }];
    }

    // Convert to numbers
    const a = (a3 ? 8 : 0) | (a2 ? 4 : 0) | (a1 ? 2 : 0) | (a0 ? 1 : 0);
    const b = (b3 ? 8 : 0) | (b2 ? 4 : 0) | (b1 ? 2 : 0) | (b0 ? 1 : 0);

    let oaGtB: LogicValue;
    let oaEqB: LogicValue;
    let oaLtB: LogicValue;

    if (a > b) {
      oaGtB = true;
      oaEqB = false;
      oaLtB = false;
    } else if (a < b) {
      oaGtB = false;
      oaEqB = false;
      oaLtB = true;
    } else {
      // a == b, use cascade inputs
      if (iaGtB === undefined || iaEqB === undefined || iaLtB === undefined ||
          iaGtB === null || iaEqB === null || iaLtB === null) {
        oaGtB = undefined;
        oaEqB = undefined;
        oaLtB = undefined;
      } else if (iaEqB) {
        // A=B in high dominates: the word is equal, whatever the lower stage says
        oaGtB = false;
        oaEqB = true;
        oaLtB = false;
      } else if (iaGtB && iaLtB) {
        // Contradictory cascade inputs: the datasheet drives every output low
        oaGtB = false;
        oaEqB = false;
        oaLtB = false;
      } else if (!iaGtB && !iaLtB) {
        // No cascade information at all: A>B and A<B both high, A=B low
        oaGtB = true;
        oaEqB = false;
        oaLtB = true;
      } else {
        // Exactly one of A>B in / A<B in is high: pass that verdict through
        oaGtB = iaGtB;
        oaEqB = false;
        oaLtB = iaLtB;
      }
    }

    return [{
      ticks: 0,
      output: {
        "OA>B": oaGtB,
        "OA=B": oaEqB,
        "OA<B": oaLtB,
      },
    }];
  },

  Component: Component74LS85,

  testCases: {
    truthTable: [
      { description: "A > B: 5 > 3", inputs: { A0: true, A1: false, A2: true, A3: false, B0: true, B1: true, B2: false, B3: false, "IA<B": false, "IA=B": true, "IA>B": false }, expectedOutputs: { "OA>B": true, "OA=B": false, "OA<B": false } },
      { description: "A < B: 3 < 7", inputs: { A0: true, A1: true, A2: false, A3: false, B0: true, B1: true, B2: true, B3: false, "IA<B": false, "IA=B": true, "IA>B": false }, expectedOutputs: { "OA>B": false, "OA=B": false, "OA<B": true } },
      { description: "A = B: uses cascade inputs", inputs: { A0: false, A1: true, A2: false, A3: true, B0: false, B1: true, B2: false, B3: true, "IA<B": false, "IA=B": true, "IA>B": false }, expectedOutputs: { "OA>B": false, "OA=B": true, "OA<B": false } },
      // Cascade rows for A = B, from the datasheet function table (A=B in dominates).
      { description: "A = B: IA=B high dominates the other cascade inputs", inputs: { A0: false, A1: true, A2: false, A3: true, B0: false, B1: true, B2: false, B3: true, "IA<B": true, "IA=B": true, "IA>B": true }, expectedOutputs: { "OA>B": false, "OA=B": true, "OA<B": false } },
      { description: "A = B: only IA>B high passes A>B through", inputs: { A0: false, A1: true, A2: false, A3: true, B0: false, B1: true, B2: false, B3: true, "IA<B": false, "IA=B": false, "IA>B": true }, expectedOutputs: { "OA>B": true, "OA=B": false, "OA<B": false } },
      { description: "A = B: only IA<B high passes A<B through", inputs: { A0: false, A1: true, A2: false, A3: true, B0: false, B1: true, B2: false, B3: true, "IA<B": true, "IA=B": false, "IA>B": false }, expectedOutputs: { "OA>B": false, "OA=B": false, "OA<B": true } },
      { description: "A = B: IA>B and IA<B both high drive every output low", inputs: { A0: false, A1: true, A2: false, A3: true, B0: false, B1: true, B2: false, B3: true, "IA<B": true, "IA=B": false, "IA>B": true }, expectedOutputs: { "OA>B": false, "OA=B": false, "OA<B": false } },
      { description: "A = B: all cascade inputs low drive A>B and A<B high", inputs: { A0: false, A1: true, A2: false, A3: true, B0: false, B1: true, B2: false, B3: true, "IA<B": false, "IA=B": false, "IA>B": false }, expectedOutputs: { "OA>B": true, "OA=B": false, "OA<B": true } },
    ],
  },

  showcaseSchematic: {
    title: "74LS85 Demo",
    description: "4-bit comparator. Compares A and B, outputs A>B, A=B, A<B.",
    width: 450,
    height: 400,
    schematic: {
      version: 1,
      nextDeviceId: 10,
      devices: [
        { id: "D0", type: "GND", x: 80, y: 130 },
        { id: "D1", type: "VCC", x: 100, y: 130 },
        { id: "D2", type: "DIP_SWITCH", x: 320, y: 120, config: { switchCount: 4 } },
        { id: "D3", type: "DIP_SWITCH", x: 320, y: 220, config: { switchCount: 4 } },
        { id: "D4", type: "74LS85", x: 200, y: 200 },
        { id: "D5", type: "LED", x: 80, y: 210 },
        { id: "D6", type: "LED", x: 80, y: 240 },
        { id: "D7", type: "LED", x: 80, y: 270 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D4", pinName: "IA<B" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D4", pinName: "IA=B" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D4", pinName: "IA>B" } },
        { from: { deviceId: "D2", pinName: "Q0" }, to: { deviceId: "D4", pinName: "A0" } },
        { from: { deviceId: "D2", pinName: "Q1" }, to: { deviceId: "D4", pinName: "A1" } },
        { from: { deviceId: "D2", pinName: "Q2" }, to: { deviceId: "D4", pinName: "A2" } },
        { from: { deviceId: "D2", pinName: "Q3" }, to: { deviceId: "D4", pinName: "A3" } },
        { from: { deviceId: "D3", pinName: "Q0" }, to: { deviceId: "D4", pinName: "B0" } },
        { from: { deviceId: "D3", pinName: "Q1" }, to: { deviceId: "D4", pinName: "B1" } },
        { from: { deviceId: "D3", pinName: "Q2" }, to: { deviceId: "D4", pinName: "B2" } },
        { from: { deviceId: "D3", pinName: "Q3" }, to: { deviceId: "D4", pinName: "B3" } },
        { from: { deviceId: "D4", pinName: "OA>B" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D4", pinName: "OA=B" }, to: { deviceId: "D6", pinName: "IN" } },
        { from: { deviceId: "D4", pinName: "OA<B" }, to: { deviceId: "D7", pinName: "IN" } },
      ],
    },
  },
};
