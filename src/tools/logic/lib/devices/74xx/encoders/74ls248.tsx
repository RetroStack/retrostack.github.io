"use client";

/**
 * 74LS248 - BCD to 7-Segment Decoder (Internal Pull-Up Resistors)
 * 16-pin DIP package
 *
 * Pinout:
 * 1: B      16: VCC (not simulated)
 * 2: C      15: f
 * 3: LT     14: g
 * 4: BI/RBO 13: a
 * 5: RBI    12: b
 * 6: D      11: c
 * 7: A      10: d
 * 8: GND     9: e
 *
 * Internal pull-up resistor outputs (can drive LEDs directly)
 * Active-low segment outputs
 * LT = Lamp Test (active-low)
 * BI/RBO = Blanking Input/Ripple Blanking Output
 * RBI = Ripple Blanking Input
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

const SEGMENT_PATTERNS: boolean[][] = [
  [false, false, false, false, false, false, true],  // 0
  [true, false, false, true, true, true, true],       // 1
  [false, false, true, false, false, true, false],    // 2
  [false, false, false, false, true, true, false],    // 3
  [true, false, false, true, true, false, false],     // 4
  [false, true, false, false, true, false, false],    // 5
  [false, true, false, false, false, false, false],   // 6
  [false, false, false, true, true, true, true],      // 7
  [false, false, false, false, false, false, false],  // 8
  [false, false, false, false, true, false, false],   // 9
  [true, true, true, false, false, true, false],      // 10
  [true, true, false, false, true, true, false],      // 11
  [true, false, true, true, true, false, false],      // 12
  [false, true, false, true, true, false, false],     // 13
  [true, true, true, false, false, false, false],     // 14
  [true, true, true, true, true, true, true],         // 15
];

const PIN_TABLE: DipPinTable = {
  pinCount: 16,
  left: [
    { name: "B", slot: -3.5 },
    { name: "C", slot: -2.5 },
    { name: "LT", slot: -1.5 },
    { name: "BI", slot: -0.5 },
    { name: "RBI", slot: 0.5 },
    { name: "D", slot: 1.5 },
    { name: "A", slot: 2.5 },
  ],
  right: [
    { name: "f", slot: -3.5, kind: "output" },
    { name: "g", slot: -2.5, kind: "output" },
    { name: "a", slot: -1.5, kind: "output" },
    { name: "b", slot: -0.5, kind: "output" },
    { name: "c", slot: 0.5, kind: "output" },
    { name: "d", slot: 1.5, kind: "output" },
    { name: "e", slot: 2.5, kind: "output" },
  ],
};

function Component74LS248({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS248" sublabel="BCD-7seg PU" />
  );
}

export const IC_74LS248_DEFINITION: DeviceDefinition = {
  displayName: "74LS248",
  description: "BCD to 7-Segment Decoder Internal Pull-Up (16-pin DIP)",
  isBasic: false,
  category: "74xx-encoders",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const lt = getSingleInput(context.input, "LT");
    const bi = getSingleInput(context.input, "BI");
    const rbi = getSingleInput(context.input, "RBI");

    // Blanking input (active-low) - all segments off (high)
    if (bi === false) {
      return [{
        ticks: 0,
        output: { a: true, b: true, c: true, d: true, e: true, f: true, g: true },
      }];
    }

    // Lamp test (active-low) - all segments on (low)
    if (lt === false) {
      return [{
        ticks: 0,
        output: { a: false, b: false, c: false, d: false, e: false, f: false, g: false },
      }];
    }

    const aIn = getSingleInput(context.input, "A") === true ? 1 : 0;
    const bIn = getSingleInput(context.input, "B") === true ? 2 : 0;
    const cIn = getSingleInput(context.input, "C") === true ? 4 : 0;
    const dIn = getSingleInput(context.input, "D") === true ? 8 : 0;
    const value = dIn + cIn + bIn + aIn;

    // Ripple blanking (zero suppression)
    if (rbi === false && value === 0) {
      return [{
        ticks: 0,
        output: { a: true, b: true, c: true, d: true, e: true, f: true, g: true },
      }];
    }

    const pattern = SEGMENT_PATTERNS[value];
    return [{
      ticks: 0,
      output: {
        a: pattern[0],
        b: pattern[1],
        c: pattern[2],
        d: pattern[3],
        e: pattern[4],
        f: pattern[5],
        g: pattern[6],
      },
    }];
  },

  Component: Component74LS248,

  testCases: {
    truthTable: [
      { description: "BI=L blanks all segments (high)", inputs: { BI: false, LT: true, RBI: true, A: false, B: false, C: false, D: false }, expectedOutputs: { a: true, b: true, c: true, d: true, e: true, f: true, g: true } },
      { description: "LT=L lights all segments (low)", inputs: { BI: true, LT: false, RBI: true, A: false, B: false, C: false, D: false }, expectedOutputs: { a: false, b: false, c: false, d: false, e: false, f: false, g: false } },
      { description: "BCD 0: a-f on (low), g off (high)", inputs: { BI: true, LT: true, RBI: true, A: false, B: false, C: false, D: false }, expectedOutputs: { a: false, b: false, c: false, d: false, e: false, f: false, g: true } },
      { description: "BCD 1: b,c on (low)", inputs: { BI: true, LT: true, RBI: true, A: true, B: false, C: false, D: false }, expectedOutputs: { a: true, b: false, c: false, d: true, e: true, f: true, g: true } },
      { description: "BCD 8: all segments on (low)", inputs: { BI: true, LT: true, RBI: true, A: false, B: false, C: false, D: true }, expectedOutputs: { a: false, b: false, c: false, d: false, e: false, f: false, g: false } },
    ],
  },

  showcaseSchematic: {
    title: "74LS248 Demo",
    description: "BCD to 7-segment decoder with internal pull-up resistors.",
    width: 400,
    height: 380,
    schematic: {
      version: 1,
      nextDeviceId: 5,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 140 },
        { id: "D1", type: "DIP_SWITCH", x: 50, y: 230, config: { switchCount: 4 } },
        { id: "D2", type: "74LS248", x: 180, y: 180 },
        { id: "D3", type: "SEVEN_SEGMENT_DISPLAY", x: 320, y: 180 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "LT" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "BI" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "RBI" } },
        { from: { deviceId: "D1", pinName: "Q0" }, to: { deviceId: "D2", pinName: "A" } },
        { from: { deviceId: "D1", pinName: "Q1" }, to: { deviceId: "D2", pinName: "B" } },
        { from: { deviceId: "D1", pinName: "Q2" }, to: { deviceId: "D2", pinName: "C" } },
        { from: { deviceId: "D1", pinName: "Q3" }, to: { deviceId: "D2", pinName: "D" } },
        { from: { deviceId: "D2", pinName: "a" }, to: { deviceId: "D3", pinName: "A" } },
        { from: { deviceId: "D2", pinName: "b" }, to: { deviceId: "D3", pinName: "B" } },
        { from: { deviceId: "D2", pinName: "c" }, to: { deviceId: "D3", pinName: "C" } },
        { from: { deviceId: "D2", pinName: "d" }, to: { deviceId: "D3", pinName: "D" } },
        { from: { deviceId: "D2", pinName: "e" }, to: { deviceId: "D3", pinName: "E" } },
        { from: { deviceId: "D2", pinName: "f" }, to: { deviceId: "D3", pinName: "F" } },
        { from: { deviceId: "D2", pinName: "g" }, to: { deviceId: "D3", pinName: "G" } },
      ],
    },
  },
};
