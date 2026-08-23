"use client";

/**
 * 74LS49 - BCD to 7-Segment Decoder (Open Collector)
 * 14-pin DIP package
 *
 * Pinout:
 * 1: B     14: VCC (not simulated)
 * 2: C     13: f
 * 3: BI    12: g
 * 4: D     11: a
 * 5: A     10: b
 * 6: e      9: c
 * 7: GND    8: d
 *
 * Open collector outputs
 * Active-low segment outputs
 * BI = Blanking Input (active-low blanks display)
 * No lamp test or ripple blanking (simplified version of 74LS46)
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
  pinCount: 14,
  left: [
    { name: "B", slot: -3 },
    { name: "C", slot: -2 },
    { name: "BI", slot: -1 },
    { name: "D", slot: 0 },
    { name: "A", slot: 1 },
    { name: "e", slot: 2, kind: "output", openCollector: true },
  ],
  right: [
    { name: "f", slot: -3, kind: "output", openCollector: true },
    { name: "g", slot: -2, kind: "output", openCollector: true },
    { name: "a", slot: -1, kind: "output", openCollector: true },
    { name: "b", slot: 0, kind: "output", openCollector: true },
    { name: "c", slot: 1, kind: "output", openCollector: true },
    { name: "d", slot: 2, kind: "output", openCollector: true },
  ],
};

function Component74LS49({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS49" sublabel="BCD-7seg OC" />
  );
}

export const IC_74LS49_DEFINITION: DeviceDefinition = {
  displayName: "74LS49",
  description: "BCD to 7-Segment Decoder Open Collector (14-pin DIP)",
  isBasic: false,
  category: "74xx-encoders",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const bi = getSingleInput(context.input, "BI");

    // Blanking input
    if (bi === false) {
      return [{
        ticks: 0,
        output: { a: null, b: null, c: null, d: null, e: null, f: null, g: null },
      }];
    }

    const aIn = getSingleInput(context.input, "A") === true ? 1 : 0;
    const bIn = getSingleInput(context.input, "B") === true ? 2 : 0;
    const cIn = getSingleInput(context.input, "C") === true ? 4 : 0;
    const dIn = getSingleInput(context.input, "D") === true ? 8 : 0;
    const value = dIn + cIn + bIn + aIn;

    const pattern = SEGMENT_PATTERNS[value];
    return [{
      ticks: 0,
      output: {
        a: pattern[0] ? null : false,
        b: pattern[1] ? null : false,
        c: pattern[2] ? null : false,
        d: pattern[3] ? null : false,
        e: pattern[4] ? null : false,
        f: pattern[5] ? null : false,
        g: pattern[6] ? null : false,
      },
    }];
  },

  Component: Component74LS49,

  testCases: {
    truthTable: [
      { description: "BCD 0 displays 0 (OC active-low)", inputs: { A: false, B: false, C: false, D: false, BI: true }, expectedOutputs: { a: false, b: false, c: false, d: false, e: false, f: false, g: null } },
      { description: "BCD 1 displays 1", inputs: { A: true, B: false, C: false, D: false, BI: true }, expectedOutputs: { a: null, b: false, c: false } },
      { description: "Blanking (BI=L): all segments high-Z", inputs: { A: false, B: false, C: false, D: false, BI: false }, expectedOutputs: { a: null, b: null, c: null, d: null, e: null, f: null, g: null } },
    ],
  },

  showcaseSchematic: {
    title: "74LS49 Demo",
    description: "BCD to 7-segment decoder with open collector outputs (14-pin).",
    width: 400,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 5,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 110 },
        { id: "D1", type: "DIP_SWITCH", x: 50, y: 180, config: { switchCount: 4 } },
        { id: "D2", type: "74LS49", x: 180, y: 150 },
        { id: "D3", type: "SEVEN_SEGMENT_DISPLAY", x: 320, y: 150 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "BI" } },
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
