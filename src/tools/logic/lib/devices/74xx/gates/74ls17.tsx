"use client";

/**
 * 74LS17 - Hex Buffer/Driver with Open Collector High-Voltage Outputs
 * 14-pin DIP package
 *
 * Pinout:
 * 1: 1A    14: VCC (not simulated)
 * 2: 1Y    13: 6A
 * 3: 2A    12: 6Y
 * 4: 2Y    11: 5A
 * 5: 3A    10: 5Y
 * 6: 3Y     9: 4A
 * 7: GND    8: 4Y
 *
 * Non-inverting buffers with open collector outputs
 * High-voltage capability (15V)
 */

import type { DeviceContext, LogicValue, ComputeResults } from "@/tools/logic/lib/types";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput } from "@/tools/logic/lib/utils";

const PIN_TABLE: DipPinTable = {
  pinCount: 14,
  left: [
    { name: "1A", slot: -3 },
    { name: "1Y", slot: -2, kind: "output", openCollector: true },
    { name: "2A", slot: -1 },
    { name: "2Y", slot: 0, kind: "output", openCollector: true },
    { name: "3A", slot: 1 },
    { name: "3Y", slot: 2, kind: "output", openCollector: true },
  ],
  right: [
    { name: "6A", slot: -3 },
    { name: "6Y", slot: -2, kind: "output", openCollector: true },
    { name: "5A", slot: -1 },
    { name: "5Y", slot: 0, kind: "output", openCollector: true },
    { name: "4A", slot: 1 },
    { name: "4Y", slot: 2, kind: "output", openCollector: true },
  ],
};

export const IC_74LS17_DEFINITION = defineDipDevice({
  displayName: "74LS17",
  description: "Hex Buffer/Driver Open Collector HV (14-pin DIP)",
  category: "74xx-gates",
  table: PIN_TABLE,
  passInvalidOn: { except: [] },
  sublabel: "Hex Buf OC",

  compute: (context: DeviceContext): ComputeResults => {
    const output: Record<string, LogicValue> = {};

    for (let i = 1; i <= 6; i++) {
      const input = getSingleInput(context.input, `${i}A`);
      // Open collector: input high = high-Z, input low = pull low
      output[`${i}Y`] = input === true ? null : false;
    }

    return [{
      ticks: 0,
      output,
    }];
  },

  testCases: {
    truthTable: [
      { description: "OC buffer: input=0 -> low", inputs: { "1A": false }, expectedOutputs: { "1Y": false } },
      { description: "OC buffer: input=1 -> floating", inputs: { "1A": true }, expectedOutputs: { "1Y": null } },
    ],
  },

  showcaseSchematic: {
    title: "74LS17 Demo",
    description: "Hex buffer/driver with open collector high-voltage outputs.",
    width: 400,
    height: 320,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 30, y: 30, config: { switchCount: 3 } },
        { id: "D1", type: "74LS17", x: 180, y: 150 },
        { id: "D2", type: "LED", x: 100, y: 130 },
        { id: "D3", type: "LED", x: 100, y: 160 },
        { id: "D4", type: "LED", x: 100, y: 190 },
        // An open-collector output pulls LOW or lets go. The pull-up on the LED's
        // input is what makes "let go" a HIGH the LED can show.
        { id: "D5", type: "PULL_UP_RESISTOR", x: 70, y: 90 },
        { id: "D6", type: "PULL_UP_RESISTOR", x: 40, y: 120 },
        { id: "D7", type: "PULL_UP_RESISTOR", x: 10, y: 150 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "Q0" }, to: { deviceId: "D1", pinName: "1A" } },
        { from: { deviceId: "D0", pinName: "Q1" }, to: { deviceId: "D1", pinName: "2A" } },
        { from: { deviceId: "D0", pinName: "Q2" }, to: { deviceId: "D1", pinName: "3A" } },
        { from: { deviceId: "D1", pinName: "1Y" }, to: { deviceId: "D2", pinName: "IN" } },
        { from: { deviceId: "D1", pinName: "2Y" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D1", pinName: "3Y" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D5", pinName: "IO" }, to: { deviceId: "D2", pinName: "IN" } },
        { from: { deviceId: "D6", pinName: "IO" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D7", pinName: "IO" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
});
