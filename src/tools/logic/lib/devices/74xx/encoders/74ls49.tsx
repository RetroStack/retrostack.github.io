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
 * Open collector outputs: each needs a pull-up
 * Active-high segment outputs (a lit segment is released HIGH, an unlit one sinks LOW)
 * BI = Blanking Input (active-low blanks display)
 * No lamp test or ripple blanking
 */

import type { DeviceContext, ComputeResults } from "@/tools/logic/lib/types";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput } from "@/tools/logic/lib/utils";

/**
 * The segments that are lit for each input, a to g: TI's function table for
 * the 'LS49 (SDLS111, table T3). No tails on the 6 and the 9.
 */
const LIT = ["abcdef", "bc", "abdeg", "abcdg", "bcfg", "acdfg", "cdefg", "abc", "abcdefg", "abcfg", "deg", "cdg", "bfg", "adfg", "defg", ""];
const SEGMENTS = ["a", "b", "c", "d", "e", "f", "g"] as const;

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

export const IC_74LS49_DEFINITION = defineDipDevice({
  displayName: "74LS49",
  description: "BCD to 7-Segment Decoder Open Collector (14-pin DIP)",
  category: "74xx-encoders",
  table: PIN_TABLE,
  passInvalidOn: { except: ["BI"] },
  sublabel: "BCD-7seg OC",

  compute: (context: DeviceContext): ComputeResults => {
    const bi = getSingleInput(context.input, "BI");

    const aIn = getSingleInput(context.input, "A") === true ? 1 : 0;
    const bIn = getSingleInput(context.input, "B") === true ? 2 : 0;
    const cIn = getSingleInput(context.input, "C") === true ? 4 : 0;
    const dIn = getSingleInput(context.input, "D") === true ? 8 : 0;
    // Blanking input (active-low): no segment is lit
    const lit = bi === false ? "" : LIT[dIn + cIn + bIn + aIn];

    // Active-high, open-collector: a lit segment is released, for a pull-up
    // to raise, and an unlit one sinks LOW. It was the other way round, as
    // on the active-low 74LS46.
    return [{
      ticks: 0,
      output: Object.fromEntries(SEGMENTS.map((segment) => [segment, lit.includes(segment) ? null : false])),
    }];
  },

  testCases: {
    // TI's function table for the 'LS49 (SDLS111, table T3): active-high, open-collector.
    truthTable: [
      { description: "BCD 0: a-f released (HIGH with a pull-up), g sinks LOW", inputs: { A: false, B: false, C: false, D: false, BI: true }, expectedOutputs: { a: null, b: null, c: null, d: null, e: null, f: null, g: false } },
      { description: "BCD 1: b,c released", inputs: { A: true, B: false, C: false, D: false, BI: true }, expectedOutputs: { a: false, b: null, c: null, d: false, e: false, f: false, g: false } },
      { description: "BCD 6 has no tail on this part: a sinks", inputs: { A: false, B: true, C: true, D: false, BI: true }, expectedOutputs: { a: false, b: false, c: null, d: null, e: null, f: null, g: null } },
      { description: "BCD 9 has no tail on this part: d sinks", inputs: { A: true, B: false, C: false, D: true, BI: true }, expectedOutputs: { a: null, b: null, c: null, d: false, e: false, f: null, g: null } },
      { description: "15 is blank: every output sinks", inputs: { A: true, B: true, C: true, D: true, BI: true }, expectedOutputs: { a: false, b: false, c: false, d: false, e: false, f: false, g: false } },
      { description: "Blanking (BI=L): every output LOW, whatever the digit", inputs: { A: false, B: false, C: false, D: true, BI: false }, expectedOutputs: { a: false, b: false, c: false, d: false, e: false, f: false, g: false } },
    ],
  },

  showcaseSchematic: {
    title: "74LS49 Demo",
    description: "BCD to 7-segment decoder with open collector outputs (14-pin). Each output has its pull-up.",
    width: 500,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 12,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 110 },
        { id: "D1", type: "DIP_SWITCH", x: 50, y: 180, config: { switchCount: 4 } },
        { id: "D2", type: "74LS49", x: 180, y: 150 },
        { id: "D3", type: "SEVEN_SEGMENT_DISPLAY", x: 420, y: 150 },
        // The outputs are open collectors: without a pull-up a lit segment floats and the display stays dark
        { id: "D4", type: "PULL_UP_RESISTOR", x: 250, y: 50 },
        { id: "D5", type: "PULL_UP_RESISTOR", x: 270, y: 50 },
        { id: "D6", type: "PULL_UP_RESISTOR", x: 290, y: 50 },
        { id: "D7", type: "PULL_UP_RESISTOR", x: 310, y: 50 },
        { id: "D8", type: "PULL_UP_RESISTOR", x: 330, y: 50 },
        { id: "D9", type: "PULL_UP_RESISTOR", x: 350, y: 50 },
        { id: "D10", type: "PULL_UP_RESISTOR", x: 370, y: 50 },
      ],
      connections: [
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
        { from: { deviceId: "D4", pinName: "IO" }, to: { deviceId: "D3", pinName: "a" } },
        { from: { deviceId: "D5", pinName: "IO" }, to: { deviceId: "D3", pinName: "b" } },
        { from: { deviceId: "D6", pinName: "IO" }, to: { deviceId: "D3", pinName: "c" } },
        { from: { deviceId: "D7", pinName: "IO" }, to: { deviceId: "D3", pinName: "d" } },
        { from: { deviceId: "D8", pinName: "IO" }, to: { deviceId: "D3", pinName: "e" } },
        { from: { deviceId: "D9", pinName: "IO" }, to: { deviceId: "D3", pinName: "f" } },
        { from: { deviceId: "D10", pinName: "IO" }, to: { deviceId: "D3", pinName: "g" } },
      ],
    },
  },
});
