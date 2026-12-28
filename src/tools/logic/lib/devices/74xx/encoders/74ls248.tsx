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
 * Internal pull-up resistor outputs
 * Active-high segment outputs (a lit segment is HIGH); the 6 and the 9 have tails
 * LT = Lamp Test (active-low)
 * BI/RBO = Blanking Input/Ripple Blanking Output
 *   One pin, BI here. Pulled LOW from outside it blanks the digit; the part
 *   pulls it LOW itself while it ripple-blanks a zero, for the next digit's
 *   RBI (shared/ripple-blanking), and lets go of it otherwise.
 * RBI = Ripple Blanking Input
 */

import type { DeviceContext, ComputeResults } from "@/tools/logic/lib/types";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import { withRippleBlankingOutput } from "@/tools/logic/lib/devices/shared/ripple-blanking";
import { LIT_WITH_TAILS, SEGMENTS } from "@/tools/logic/lib/devices/shared/seven-segment-glyphs";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput } from "@/tools/logic/lib/utils";

/**
 * TI's function table for the 'LS248 (SDLS083, table T2). The 6 and the 9
 * have their tails, which is what sets this part apart from the 74LS48.
 */
const LIT = LIT_WITH_TAILS;
/** Every segment at one level. */
const all = (level: boolean) => Object.fromEntries(SEGMENTS.map((segment) => [segment, level]));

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

export const IC_74LS248_DEFINITION = defineDipDevice({
  displayName: "74LS248",
  description: "BCD to 7-Segment Decoder Internal Pull-Up (16-pin DIP)",
  category: "74xx-encoders",
  table: PIN_TABLE,
  passInvalidOn: { except: ["LT", "BI", "RBI"] },
  sublabel: "BCD-7seg PU",

  compute: withRippleBlankingOutput((context: DeviceContext): ComputeResults => {
    const lt = getSingleInput(context.input, "LT");
    const bi = getSingleInput(context.input, "BI");
    const rbi = getSingleInput(context.input, "RBI");

    // The outputs are active-high: a lit segment is HIGH. They were driven as
    // the 74LS247's are, LOW for lit, which is the other part of the pair.

    // Blanking input (active-low) - every segment off (LOW), whatever else is set
    if (bi === false) {
      return [{ ticks: 0, output: all(false) }];
    }

    // Lamp test (active-low) - every segment on (HIGH)
    if (lt === false) {
      return [{ ticks: 0, output: all(true) }];
    }

    const aIn = getSingleInput(context.input, "A") === true ? 1 : 0;
    const bIn = getSingleInput(context.input, "B") === true ? 2 : 0;
    const cIn = getSingleInput(context.input, "C") === true ? 4 : 0;
    const dIn = getSingleInput(context.input, "D") === true ? 8 : 0;
    const value = dIn + cIn + bIn + aIn;

    // Ripple blanking (zero suppression)
    if (rbi === false && value === 0) {
      return [{ ticks: 0, output: all(false) }];
    }

    return [{
      ticks: 0,
      output: Object.fromEntries(SEGMENTS.map((segment) => [segment, LIT[value].includes(segment)])),
    }];
  }),

  testCases: {
    // TI's function table for the 'LS248 (SDLS083, table T2): outputs are active-high.
    truthTable: [
      // BI/RBO as an output: pulled LOW while a zero is ripple-blanked, and let go otherwise.
      { description: "Ripple blanking (RBI=L, input 0): BI/RBO is pulled low", inputs: { A: false, B: false, C: false, D: false, LT: true, RBI: false }, expectedOutputs: { BI: false } },
      { description: "RBI=L with an input that is not 0: BI/RBO is let go", inputs: { A: true, B: false, C: true, D: false, LT: true, RBI: false }, expectedOutputs: { BI: null } },
      { description: "RBI=H with input 0: BI/RBO is let go", inputs: { A: false, B: false, C: false, D: false, LT: true, RBI: true }, expectedOutputs: { BI: null } },
      { description: "Lamp test (LT=L) with RBI=L and input 0: BI/RBO is let go", inputs: { A: false, B: false, C: false, D: false, LT: false, RBI: false }, expectedOutputs: { BI: null } },
      { description: "BI=L blanks: every segment LOW, whatever else is set", inputs: { BI: false, LT: false, RBI: true, A: false, B: false, C: false, D: true }, expectedOutputs: { a: false, b: false, c: false, d: false, e: false, f: false, g: false } },
      { description: "LT=L lights every segment (HIGH)", inputs: { BI: true, LT: false, RBI: true, A: false, B: false, C: false, D: false }, expectedOutputs: { a: true, b: true, c: true, d: true, e: true, f: true, g: true } },
      { description: "RBI=L with 0 blanks it (LOW)", inputs: { BI: true, LT: true, RBI: false, A: false, B: false, C: false, D: false }, expectedOutputs: { a: false, b: false, c: false, d: false, e: false, f: false, g: false } },
      { description: "RBI=L does not blank another digit", inputs: { BI: true, LT: true, RBI: false, A: true, B: false, C: false, D: false }, expectedOutputs: { a: false, b: true, c: true, d: false, e: false, f: false, g: false } },
      { description: "BCD 0: a-f HIGH, g LOW", inputs: { BI: true, LT: true, RBI: true, A: false, B: false, C: false, D: false }, expectedOutputs: { a: true, b: true, c: true, d: true, e: true, f: true, g: false } },
      { description: "BCD 1: b,c HIGH", inputs: { BI: true, LT: true, RBI: true, A: true, B: false, C: false, D: false }, expectedOutputs: { a: false, b: true, c: true, d: false, e: false, f: false, g: false } },
      { description: "BCD 6 has its tail: a HIGH", inputs: { BI: true, LT: true, RBI: true, A: false, B: true, C: true, D: false }, expectedOutputs: { a: true, b: false, c: true, d: true, e: true, f: true, g: true } },
      { description: "BCD 8: every segment HIGH", inputs: { BI: true, LT: true, RBI: true, A: false, B: false, C: false, D: true }, expectedOutputs: { a: true, b: true, c: true, d: true, e: true, f: true, g: true } },
      { description: "BCD 9 has its tail: d HIGH", inputs: { BI: true, LT: true, RBI: true, A: true, B: false, C: false, D: true }, expectedOutputs: { a: true, b: true, c: true, d: true, e: false, f: true, g: true } },
      { description: "15 is blank", inputs: { BI: true, LT: true, RBI: true, A: true, B: true, C: true, D: true }, expectedOutputs: { a: false, b: false, c: false, d: false, e: false, f: false, g: false } },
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
        { from: { deviceId: "D2", pinName: "a" }, to: { deviceId: "D3", pinName: "a" } },
        { from: { deviceId: "D2", pinName: "b" }, to: { deviceId: "D3", pinName: "b" } },
        { from: { deviceId: "D2", pinName: "c" }, to: { deviceId: "D3", pinName: "c" } },
        { from: { deviceId: "D2", pinName: "d" }, to: { deviceId: "D3", pinName: "d" } },
        { from: { deviceId: "D2", pinName: "e" }, to: { deviceId: "D3", pinName: "e" } },
        { from: { deviceId: "D2", pinName: "f" }, to: { deviceId: "D3", pinName: "f" } },
        { from: { deviceId: "D2", pinName: "g" }, to: { deviceId: "D3", pinName: "g" } },
      ],
    },
  },
});
