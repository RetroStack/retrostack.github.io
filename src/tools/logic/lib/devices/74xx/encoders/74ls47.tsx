"use client";

/**
 * 74LS47 - BCD to 7-Segment Decoder/Driver (Active Low, Open Collector)
 * 16-pin DIP package (real IC pinout)
 * Converts BCD input to 7-segment display outputs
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
 * Active-low outputs with open collector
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
import { applyOpenCollector, getSingleInput } from "@/tools/logic/lib/utils";

/** For each input, the levels of a to g: LOW where the segment is lit. The 6 and the 9 have no tails. */
const SEGMENTS = segmentLevels(LIT_WITHOUT_TAILS, false);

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

export const IC_74LS47_DEFINITION = defineDipDevice({
  displayName: "74LS47",
  description: "BCD to 7-Segment Decoder/Driver (16-pin DIP)",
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

    // Blanking Input (active low) - all outputs off (let go)
    if (bi === false) {
      segments = [true, true, true, true, true, true, true];
    }
    // Lamp Test (active low) - all outputs on (low)
    else if (lt === false) {
      segments = [false, false, false, false, false, false, false];
    }
    // Ripple Blanking - blank when input is 0 and RBI is low
    else if (rbi === false && a === false && b === false && c === false && d === false) {
      segments = [true, true, true, true, true, true, true];
    }
    // Normal BCD decode
    else {
      const bcd = (d === true ? 8 : 0) | (c === true ? 4 : 0) | (b === true ? 2 : 0) | (a === true ? 1 : 0);
      segments = SEGMENTS[bcd] ?? SEGMENTS[15];
    }

    // Open-collector outputs: a lit segment is pulled LOW, an unlit one is
    // let go. They were driven HIGH, so two of them wired together read
    // Invalid where an open-collector pair reads LOW.
    const drive = (unlit: boolean) => applyOpenCollector(unlit, true);

    return [{
      ticks: 0,
      output: {
        a: drive(segments[0]),
        b: drive(segments[1]),
        c: drive(segments[2]),
        d: drive(segments[3]),
        e: drive(segments[4]),
        f: drive(segments[5]),
        g: drive(segments[6]),
      },
    }];
  }),

  testCases: {
    // An unlit segment's output lets go (High-Z): these are open-collector outputs.
    truthTable: [
      // BI/RBO as an output: pulled LOW while a zero is ripple-blanked, and let go otherwise.
      { description: "Ripple blanking (RBI=L, input 0): BI/RBO is pulled low", inputs: { A: false, B: false, C: false, D: false, LT: true, RBI: false }, expectedOutputs: { BI: false } },
      { description: "RBI=L with an input that is not 0: BI/RBO is let go", inputs: { A: true, B: false, C: true, D: false, LT: true, RBI: false }, expectedOutputs: { BI: null } },
      { description: "RBI=H with input 0: BI/RBO is let go", inputs: { A: false, B: false, C: false, D: false, LT: true, RBI: true }, expectedOutputs: { BI: null } },
      { description: "Lamp test (LT=L) with RBI=L and input 0: BI/RBO is let go", inputs: { A: false, B: false, C: false, D: false, LT: false, RBI: false }, expectedOutputs: { BI: null } },
      { description: "BCD 0 displays 0 (segments a-f on, g off)", inputs: { A: false, B: false, C: false, D: false, LT: true, BI: true, RBI: true }, expectedOutputs: { a: false, b: false, c: false, d: false, e: false, f: false, g: null } },
      { description: "BCD 1 displays 1 (segments b,c on)", inputs: { A: true, B: false, C: false, D: false, LT: true, BI: true, RBI: true }, expectedOutputs: { a: null, b: false, c: false, d: null, e: null, f: null, g: null } },
      { description: "BCD 6 has no tail on this part: a is off", inputs: { A: false, B: true, C: true, D: false, LT: true, BI: true, RBI: true }, expectedOutputs: { a: null, b: null, c: false, d: false, e: false, f: false, g: false } },
      { description: "BCD 9 has no tail on this part: d is off", inputs: { A: true, B: false, C: false, D: true, LT: true, BI: true, RBI: true }, expectedOutputs: { a: false, b: false, c: false, d: null, e: null, f: false, g: false } },
      { description: "BCD 10 lights d, e and g", inputs: { A: false, B: true, C: false, D: true, LT: true, BI: true, RBI: true }, expectedOutputs: { a: null, b: null, c: null, d: false, e: false, f: null, g: false } },
      { description: "Lamp test (LT=L): all segments on", inputs: { A: false, B: false, C: false, D: false, LT: false, BI: true, RBI: true }, expectedOutputs: { a: false, b: false, c: false, d: false, e: false, f: false, g: false } },
      { description: "Blanking (BI=L): all segments off", inputs: { A: true, B: true, C: true, D: true, LT: true, BI: false, RBI: true }, expectedOutputs: { a: null, b: null, c: null, d: null, e: null, f: null, g: null } },
    ],
  },

  showcaseSchematic: {
    title: "74LS47 Demo",
    description: "BCD to 7-segment decoder. Converts 4-bit BCD to segment outputs.",
    width: 500,
    height: 400,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "VCC", x: 80, y: 100 },
        { id: "D1", type: "DIP_SWITCH", x: 50, y: 200, config: { switchCount: 4 } },
        { id: "D2", type: "74LS47", x: 200, y: 200 },
        // These outputs sink a lit segment LOW, as a common-anode display wants: the
        // display's inputs are inverted, so that LOW lights and a released output does not.
        { id: "D3", type: "SEVEN_SEGMENT_DISPLAY", x: 370, y: 200, pinConfig: { a: { inverted: true }, b: { inverted: true }, c: { inverted: true }, d: { inverted: true }, e: { inverted: true }, f: { inverted: true }, g: { inverted: true } } },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "LT" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "RBI" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "BI" } },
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
