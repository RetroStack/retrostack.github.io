"use client";

/**
 * 74LS48 - BCD to 7-Segment Decoder/Driver (Active High, Internal Pull-ups)
 * 16-pin DIP package (real IC pinout)
 * Converts BCD input to 7-segment display outputs (active high)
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
 * Active-high outputs with internal pull-ups
 * LT = Lamp Test, RBI = Ripple Blanking Input
 * BI/RBO = Blanking Input / Ripple Blanking Output
 */

import type {
  DeviceContext,
  ComputeResults,
} from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps } from "@/tools/logic/lib/devices/index";
import { DipPackage } from "@/tools/logic/lib/devices/shared/DipPackage";
import { dipLayout, type DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput } from "@/tools/logic/lib/utils";

const SEGMENTS: Record<number, boolean[]> = {
  0:  [true,  true,  true,  true,  true,  true,  false],  // 0
  1:  [false, true,  true,  false, false, false, false],  // 1
  2:  [true,  true,  false, true,  true,  false, true],   // 2
  3:  [true,  true,  true,  true,  false, false, true],   // 3
  4:  [false, true,  true,  false, false, true,  true],   // 4
  5:  [true,  false, true,  true,  false, true,  true],   // 5
  6:  [true,  false, true,  true,  true,  true,  true],   // 6
  7:  [true,  true,  true,  false, false, false, false],  // 7
  8:  [true,  true,  true,  true,  true,  true,  true],   // 8
  9:  [true,  true,  true,  true,  false, true,  true],   // 9
  10: [false, false, false, true,  true,  true,  true],   // Special
  11: [false, false, true,  true,  true,  false, true],   // Special
  12: [false, true,  false, false, true,  true,  true],   // Special
  13: [true,  false, true,  false, true,  true,  true],   // Special
  14: [false, false, false, true,  true,  true,  true],   // Special
  15: [false, false, false, false, false, false, false],  // Blank
};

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

function Component74LS48({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS48" sublabel="BCD-7Seg" />
  );
}

export const IC_74LS48_DEFINITION: DeviceDefinition = {
  displayName: "74LS48",
  description: "BCD to 7-Segment Decoder (Active High, 16-pin DIP)",
  isBasic: false,
  category: "74xx-encoders",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const a = getSingleInput(context.input, "A");
    const b = getSingleInput(context.input, "B");
    const c = getSingleInput(context.input, "C");
    const d = getSingleInput(context.input, "D");
    const lt = getSingleInput(context.input, "LT");
    const bi = getSingleInput(context.input, "BI");
    const rbi = getSingleInput(context.input, "RBI");

    let segments: boolean[];

    // Blanking Input (active low) - all outputs off (low)
    if (bi === false) {
      segments = [false, false, false, false, false, false, false];
    }
    // Lamp Test (active low) - all outputs on (high)
    else if (lt === false) {
      segments = [true, true, true, true, true, true, true];
    }
    // Ripple Blanking - blank when input is 0 and RBI is low
    else if (rbi === false && a === false && b === false && c === false && d === false) {
      segments = [false, false, false, false, false, false, false];
    }
    // Normal BCD decode
    else {
      const bcd = (d === true ? 8 : 0) | (c === true ? 4 : 0) | (b === true ? 2 : 0) | (a === true ? 1 : 0);
      segments = SEGMENTS[bcd] ?? SEGMENTS[15];
    }

    return [{
      ticks: 0,
      output: {
        a: segments[0],
        b: segments[1],
        c: segments[2],
        d: segments[3],
        e: segments[4],
        f: segments[5],
        g: segments[6],
      },
    }];
  },

  Component: Component74LS48,

  testCases: {
    truthTable: [
      { description: "BCD 0 displays 0 (active high)", inputs: { A: false, B: false, C: false, D: false, LT: true, BI: true, RBI: true }, expectedOutputs: { a: true, b: true, c: true, d: true, e: true, f: true, g: false } },
      { description: "BCD 1 displays 1 (segments b,c on)", inputs: { A: true, B: false, C: false, D: false, LT: true, BI: true, RBI: true }, expectedOutputs: { a: false, b: true, c: true, d: false, e: false, f: false, g: false } },
      { description: "Lamp test (LT=L): all segments on", inputs: { A: false, B: false, C: false, D: false, LT: false, BI: true, RBI: true }, expectedOutputs: { a: true, b: true, c: true, d: true, e: true, f: true, g: true } },
      { description: "Blanking (BI=L): all segments off", inputs: { A: true, B: true, C: true, D: true, LT: true, BI: false, RBI: true }, expectedOutputs: { a: false, b: false, c: false, d: false, e: false, f: false, g: false } },
    ],
  },

  showcaseSchematic: {
    title: "74LS48 Demo",
    description: "BCD to 7-segment decoder (active high). Use with common cathode display.",
    width: 500,
    height: 400,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "VCC", x: 80, y: 100 },
        { id: "D1", type: "DIP_SWITCH", x: 50, y: 200, config: { switchCount: 4 } },
        { id: "D2", type: "74LS48", x: 200, y: 200 },
        { id: "D3", type: "LED", x: 340, y: 120 },
        { id: "D4", type: "LED", x: 340, y: 160 },
        { id: "D5", type: "LED", x: 340, y: 200 },
        { id: "D6", type: "LED", x: 340, y: 240 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "LT" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "RBI" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "BI" } },
        { from: { deviceId: "D1", pinName: "Q0" }, to: { deviceId: "D2", pinName: "A" } },
        { from: { deviceId: "D1", pinName: "Q1" }, to: { deviceId: "D2", pinName: "B" } },
        { from: { deviceId: "D1", pinName: "Q2" }, to: { deviceId: "D2", pinName: "C" } },
        { from: { deviceId: "D1", pinName: "Q3" }, to: { deviceId: "D2", pinName: "D" } },
        { from: { deviceId: "D2", pinName: "a" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "b" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "c" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "d" }, to: { deviceId: "D6", pinName: "IN" } },
      ],
    },
  },
};
