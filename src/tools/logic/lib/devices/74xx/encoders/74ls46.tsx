"use client";

/**
 * 74LS46 - BCD to 7-Segment Decoder (Open Collector, 30V)
 * 16-pin DIP package
 *
 * Pinout:
 * 1: B      16: VCC (not simulated)
 * 2: C      15: f
 * 3: LT     14: g
 * 4: BI/RBO 13: a
 * 5: RBI    12: b
 * 6: D      11: c
 * 7: A       10: d
 * 8: GND     9: e
 *
 * Open collector outputs (30V capable)
 * Active-low segment outputs
 * LT = Lamp Test (active-low, all segments on)
 * BI/RBO = Blanking Input/Ripple Blanking Output
 *   One pin, BI here. Pulled LOW from outside it blanks the digit; the part
 *   pulls it LOW itself while it ripple-blanks a zero, for the next digit's
 *   RBI (shared/ripple-blanking), and lets go of it otherwise.
 * RBI = Ripple Blanking Input (blanks leading zeros)
 */

import type { DeviceContext, ComputeResults } from "@/tools/logic/lib/types";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import { withRippleBlankingOutput } from "@/tools/logic/lib/devices/shared/ripple-blanking";
import { LIT_WITHOUT_TAILS, segmentLevels } from "@/tools/logic/lib/devices/shared/seven-segment-glyphs";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput } from "@/tools/logic/lib/utils";

/** For each input, a to g: true where the segment is off. The outputs are active-low, and the 6 and the 9 have no tails. */
const SEGMENT_PATTERNS = segmentLevels(LIT_WITHOUT_TAILS, false);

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
    { name: "f", slot: -3.5, kind: "output", openCollector: true },
    { name: "g", slot: -2.5, kind: "output", openCollector: true },
    { name: "a", slot: -1.5, kind: "output", openCollector: true },
    { name: "b", slot: -0.5, kind: "output", openCollector: true },
    { name: "c", slot: 0.5, kind: "output", openCollector: true },
    { name: "d", slot: 1.5, kind: "output", openCollector: true },
    { name: "e", slot: 2.5, kind: "output", openCollector: true },
  ],
};

export const IC_74LS46_DEFINITION = defineDipDevice({
  displayName: "74LS46",
  description: "BCD to 7-Segment Decoder Open Collector (16-pin DIP)",
  category: "74xx-encoders",
  table: PIN_TABLE,
  passInvalidOn: { except: ["LT", "BI", "RBI"] },
  sublabel: "BCD-7seg OC",

  compute: withRippleBlankingOutput((context: DeviceContext): ComputeResults => {
    const lt = getSingleInput(context.input, "LT");
    const bi = getSingleInput(context.input, "BI");
    const rbi = getSingleInput(context.input, "RBI");

    // Blanking input overrides everything
    if (bi === false) {
      // All outputs off (high-Z for OC)
      return [{
        ticks: 0,
        output: { a: null, b: null, c: null, d: null, e: null, f: null, g: null },
      }];
    }

    // Lamp test - all segments on
    if (lt === false) {
      // All segments on (pulled low)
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

    // Ripple blanking for leading zero suppression
    if (rbi === false && value === 0) {
      return [{
        ticks: 0,
        output: { a: null, b: null, c: null, d: null, e: null, f: null, g: null },
      }];
    }

    const pattern = SEGMENT_PATTERNS[value];
    // OC outputs: false = pulling low (ON), null = floating (OFF)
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
  }),

  testCases: {
    truthTable: [
      // BI/RBO as an output: pulled LOW while a zero is ripple-blanked, and let go otherwise.
      { description: "Ripple blanking (RBI=L, input 0): BI/RBO is pulled low", inputs: { A: false, B: false, C: false, D: false, LT: true, RBI: false }, expectedOutputs: { BI: false } },
      { description: "RBI=L with an input that is not 0: BI/RBO is let go", inputs: { A: true, B: false, C: true, D: false, LT: true, RBI: false }, expectedOutputs: { BI: null } },
      { description: "RBI=H with input 0: BI/RBO is let go", inputs: { A: false, B: false, C: false, D: false, LT: true, RBI: true }, expectedOutputs: { BI: null } },
      { description: "Lamp test (LT=L) with RBI=L and input 0: BI/RBO is let go", inputs: { A: false, B: false, C: false, D: false, LT: false, RBI: false }, expectedOutputs: { BI: null } },
      // BCD to 7-segment decode (OC outputs: false=pulling low, null=floating)
      { description: "BCD=0 displays '0' (all but g)", inputs: { LT: true, BI: true, RBI: true, A: false, B: false, C: false, D: false }, expectedOutputs: { a: false, b: false, c: false, d: false, e: false, f: false, g: null } },
      { description: "BCD=1 displays '1' (b,c only)", inputs: { LT: true, BI: true, RBI: true, A: true, B: false, C: false, D: false }, expectedOutputs: { a: null, b: false, c: false, d: null, e: null, f: null, g: null } },
      { description: "BCD 6 has no tail on this part: a is off", inputs: { A: false, B: true, C: true, D: false, LT: true, BI: true, RBI: true }, expectedOutputs: { a: null, b: null, c: false, d: false, e: false, f: false, g: false } },
      { description: "BCD 9 has no tail on this part: d is off", inputs: { A: true, B: false, C: false, D: true, LT: true, BI: true, RBI: true }, expectedOutputs: { a: false, b: false, c: false, d: null, e: null, f: false, g: false } },
      { description: "BCD 10 lights d, e and g", inputs: { A: false, B: true, C: false, D: true, LT: true, BI: true, RBI: true }, expectedOutputs: { a: null, b: null, c: null, d: false, e: false, f: null, g: false } },
      { description: "LT=L lamp test (all segments on)", inputs: { LT: false, BI: true, RBI: true, A: false, B: false, C: false, D: false }, expectedOutputs: { a: false, b: false, c: false, d: false, e: false, f: false, g: false } },
      { description: "BI=L blanks all (high-Z)", inputs: { LT: true, BI: false, RBI: true, A: false, B: false, C: false, D: false }, expectedOutputs: { a: null, b: null, g: null } },
    ],
  },

  showcaseSchematic: {
    title: "74LS46 Demo",
    description: "BCD to 7-segment decoder with open collector outputs.",
    width: 400,
    height: 380,
    schematic: {
      version: 1,
      nextDeviceId: 5,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 140 },
        { id: "D1", type: "DIP_SWITCH", x: 50, y: 230, config: { switchCount: 4 } },
        { id: "D2", type: "74LS46", x: 180, y: 180 },
        // These outputs sink a lit segment LOW, as a common-anode display wants: the
        // display's inputs are inverted, so that LOW lights and a released output does not.
        { id: "D3", type: "SEVEN_SEGMENT_DISPLAY", x: 320, y: 180, pinConfig: { a: { inverted: true }, b: { inverted: true }, c: { inverted: true }, d: { inverted: true }, e: { inverted: true }, f: { inverted: true }, g: { inverted: true } } },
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
