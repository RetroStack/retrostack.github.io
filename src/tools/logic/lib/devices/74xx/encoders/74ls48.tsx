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
 *   One pin, BI here. Pulled LOW from outside it blanks the digit; the part
 *   pulls it LOW itself while it ripple-blanks a zero, for the next digit's
 *   RBI (shared/ripple-blanking), and lets go of it otherwise.
 */

import type { DeviceContext, ComputeResults } from "@/tools/logic/lib/types";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import { withRippleBlankingOutput } from "@/tools/logic/lib/devices/shared/ripple-blanking";
import { LIT_WITHOUT_TAILS, segmentLevels } from "@/tools/logic/lib/devices/shared/seven-segment-glyphs";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput } from "@/tools/logic/lib/utils";

/** For each input, the levels of a to g: HIGH where the segment is lit. The 6 and the 9 have no tails. */
const SEGMENTS = segmentLevels(LIT_WITHOUT_TAILS, true);

const PIN_TABLE: DipPinTable = {
  pinCount: 16,
  left: [
    { name: "B", slot: -3.5 },
    { name: "C", slot: -2.5 },
    { name: "LT", slot: -1.5 },
    { name: "BI", slot: -0.5, kind: "bidirectional", openCollector: true },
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

export const IC_74LS48_DEFINITION = defineDipDevice({
  displayName: "74LS48",
  description: "BCD to 7-Segment Decoder (Active High, 16-pin DIP)",
  category: "74xx-encoders",
  table: PIN_TABLE,
  passInvalidOn: { except: ["LT", "BI", "RBI"] },
  sublabel: "BCD-7Seg",

  compute: withRippleBlankingOutput((context: DeviceContext): ComputeResults => {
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
  }),

  testCases: {
    truthTable: [
      // BI/RBO as an output: pulled LOW while a zero is ripple-blanked, and let go otherwise.
      { description: "Ripple blanking (RBI=L, input 0): BI/RBO is pulled low", inputs: { A: false, B: false, C: false, D: false, LT: true, RBI: false }, expectedOutputs: { BI: false } },
      { description: "RBI=L with an input that is not 0: BI/RBO is let go", inputs: { A: true, B: false, C: true, D: false, LT: true, RBI: false }, expectedOutputs: { BI: null } },
      { description: "RBI=H with input 0: BI/RBO is let go", inputs: { A: false, B: false, C: false, D: false, LT: true, RBI: true }, expectedOutputs: { BI: null } },
      { description: "Lamp test (LT=L) with RBI=L and input 0: BI/RBO is let go", inputs: { A: false, B: false, C: false, D: false, LT: false, RBI: false }, expectedOutputs: { BI: null } },
      { description: "BCD 0 displays 0 (active high)", inputs: { A: false, B: false, C: false, D: false, LT: true, BI: true, RBI: true }, expectedOutputs: { a: true, b: true, c: true, d: true, e: true, f: true, g: false } },
      { description: "BCD 1 displays 1 (segments b,c on)", inputs: { A: true, B: false, C: false, D: false, LT: true, BI: true, RBI: true }, expectedOutputs: { a: false, b: true, c: true, d: false, e: false, f: false, g: false } },
      { description: "BCD 6 has no tail on this part: a is off", inputs: { A: false, B: true, C: true, D: false, LT: true, BI: true, RBI: true }, expectedOutputs: { a: false, b: false, c: true, d: true, e: true, f: true, g: true } },
      { description: "BCD 9 has no tail on this part: d is off", inputs: { A: true, B: false, C: false, D: true, LT: true, BI: true, RBI: true }, expectedOutputs: { a: true, b: true, c: true, d: false, e: false, f: true, g: true } },
      { description: "BCD 10 lights d, e and g", inputs: { A: false, B: true, C: false, D: true, LT: true, BI: true, RBI: true }, expectedOutputs: { a: false, b: false, c: false, d: true, e: true, f: false, g: true } },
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
});
