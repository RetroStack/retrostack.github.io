"use client";

/**
 * 74LS15 - Triple 3-Input AND Gates with Open Collector Outputs
 * 14-pin DIP package (real IC pinout)
 *
 * Pinout:
 * 1: 1A     14: VCC (not simulated)
 * 2: 1B     13: 1C
 * 3: NC     12: 1Y
 * 4: 2A     11: 3C
 * 5: 2B     10: 3B
 * 6: 2Y      9: 3A
 * 7: GND     8: 3Y
 *
 * Each gate: Y = A AND B AND C (open collector)
 */

import type { DeviceContext, LogicValue, ComputeResults } from "@/tools/logic/lib/types";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput } from "@/tools/logic/lib/utils";

const PIN_TABLE: DipPinTable = {
  pinCount: 14,
  left: [
    { name: "1A", slot: -3 },
    { name: "1B", slot: -2 },
    { name: "2A", slot: -1 },
    { name: "2B", slot: 0 },
    { name: "2C", slot: 1 },
    { name: "2Y", slot: 2, kind: "output", openCollector: true },
  ],
  right: [
    { name: "1C", slot: -3 },
    { name: "1Y", slot: -2, kind: "output", openCollector: true },
    { name: "3C", slot: -1 },
    { name: "3B", slot: 0 },
    { name: "3A", slot: 1 },
    { name: "3Y", slot: 2, kind: "output", openCollector: true },
  ],
};

export const IC_74LS15_DEFINITION = defineDipDevice({
  displayName: "74LS15",
  description: "Triple 3-Input AND Gates with Open Collector (14-pin DIP)",
  category: "74xx-gates",
  table: PIN_TABLE,
  passInvalidOn: { except: [] },
  sublabel: "3x3 AND OC",

  compute: (context: DeviceContext): ComputeResults => {
    const output: Record<string, LogicValue> = {};

    for (let i = 1; i <= 3; i++) {
      const a = getSingleInput(context.input, `${i}A`);
      const b = getSingleInput(context.input, `${i}B`);
      const c = getSingleInput(context.input, `${i}C`);
      // 3-input AND with open collector
      const andResult = a === true && b === true && c === true;
      output[`${i}Y`] = andResult ? null : false;
    }

    return [{ ticks: 0, output }];
  },

  /*
   * An open-collector output can only pull LOW. The transistor is on when the
   * gate's logic output is LOW, and off - leaving the pin floating for an
   * external pull-up - when it is HIGH.
   *
   * So for Y = A·B·C: all three inputs high gives a HIGH result, which on this
   * part means *floating*; anything else gives LOW, which the part drives.
   * These three cases had that the other way round, which is why all three
   * failed while `compute` was correct.
   */
  testCases: {
    truthTable: [
      { description: "OC AND: 0,0,0 -> driven low", inputs: { "1A": false, "1B": false, "1C": false }, expectedOutputs: { "1Y": false } },
      { description: "OC AND: 1,1,0 -> driven low", inputs: { "1A": true, "1B": true, "1C": false }, expectedOutputs: { "1Y": false } },
      { description: "OC AND: 1,1,1 -> floating, for the pull-up to take high", inputs: { "1A": true, "1B": true, "1C": true }, expectedOutputs: { "1Y": null } },
      { description: "the second gate behaves the same as the first", inputs: { "2A": true, "2B": true, "2C": true }, expectedOutputs: { "2Y": null } },
      { description: "the third gate behaves the same as the first", inputs: { "3A": true, "3B": false, "3C": true }, expectedOutputs: { "3Y": false } },
    ],
  },

  showcaseSchematic: {
    title: "74LS15 Demo",
    description: "Triple 3-input AND gates with open collector outputs.",
    width: 400,
    height: 300,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 50, y: 80, config: { switchCount: 3 } },
        { id: "D1", type: "74LS15", x: 180, y: 130 },
        { id: "D2", type: "PULL_UP_RESISTOR", x: 300, y: 100 },
        { id: "D3", type: "LED", x: 300, y: 140 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "Q0" }, to: { deviceId: "D1", pinName: "1A" } },
        { from: { deviceId: "D0", pinName: "Q1" }, to: { deviceId: "D1", pinName: "1B" } },
        { from: { deviceId: "D0", pinName: "Q2" }, to: { deviceId: "D1", pinName: "1C" } },
        { from: { deviceId: "D1", pinName: "1Y" }, to: { deviceId: "D2", pinName: "IO" } },
        { from: { deviceId: "D1", pinName: "1Y" }, to: { deviceId: "D3", pinName: "IN" } },
      ],
    },
  },
});
