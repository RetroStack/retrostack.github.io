"use client";

/**
 * 74LS06 - Hex Inverter Buffers (Open Collector, 30V)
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
 * Open collector inverting buffer outputs (high voltage capable)
 */

import type { DeviceContext, ComputeResults } from "@/tools/logic/lib/types";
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

export const IC_74LS06_DEFINITION = defineDipDevice({
  displayName: "74LS06",
  description: "Hex Inverter Buffers Open Collector (14-pin DIP)",
  category: "74xx-gates",
  table: PIN_TABLE,
  passInvalidOn: { except: [] },
  sublabel: "Hex INV OC",

  compute: (context: DeviceContext): ComputeResults => {
    const a1 = getSingleInput(context.input, "1A");
    const a2 = getSingleInput(context.input, "2A");
    const a3 = getSingleInput(context.input, "3A");
    const a4 = getSingleInput(context.input, "4A");
    const a5 = getSingleInput(context.input, "5A");
    const a6 = getSingleInput(context.input, "6A");

    // Open collector inverter: false when input is true, null when input is false
    const y1 = a1 === true ? false : null;
    const y2 = a2 === true ? false : null;
    const y3 = a3 === true ? false : null;
    const y4 = a4 === true ? false : null;
    const y5 = a5 === true ? false : null;
    const y6 = a6 === true ? false : null;

    return [{
      ticks: 0,
      output: { "1Y": y1, "2Y": y2, "3Y": y3, "4Y": y4, "5Y": y5, "6Y": y6 },
    }];
  },

  testCases: {
    truthTable: [
      { description: "A=0: INV=1, OC floats", inputs: { "1A": false }, expectedOutputs: { "1Y": null } },
      { description: "A=1: INV=0, OC pulls low", inputs: { "1A": true }, expectedOutputs: { "1Y": false } },
      { description: "Gate 4: A=0 floats", inputs: { "4A": false }, expectedOutputs: { "4Y": null } },
      { description: "Gate 4: A=1 pulls low", inputs: { "4A": true }, expectedOutputs: { "4Y": false } },
    ],
  },

  showcaseSchematic: {
    title: "74LS06 Demo",
    description: "Hex inverter buffers with open collector outputs.",
    width: 400,
    height: 300,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        // The switch is passive: it joins its two pins, it does not drive them.
        // An open TTL input reads HIGH, so the far side is ground: closing the
        // switch takes the input LOW. With VCC there it read HIGH either way.
        { id: "D4", type: "GND", x: 20, y: 150 },
        { id: "D0", type: "SPST_SWITCH", x: 50, y: 80 },
        { id: "D1", type: "74LS06", x: 180, y: 140 },
        { id: "D2", type: "LED", x: 90, y: 100 },
        { id: "D3", type: "PULL_UP_RESISTOR", x: 90, y: 60 },
      ],
      connections: [
        { from: { deviceId: "D4", pinName: "OUT" }, to: { deviceId: "D0", pinName: "A" } },
        { from: { deviceId: "D0", pinName: "B" }, to: { deviceId: "D1", pinName: "1A" } },
        { from: { deviceId: "D1", pinName: "1Y" }, to: { deviceId: "D2", pinName: "IN" } },
        // The pull-up is on the LED's input: a pull reaches the pin it is wired
        // to, and that is where the output is read once it lets go.
        { from: { deviceId: "D3", pinName: "IO" }, to: { deviceId: "D2", pinName: "IN" } },
      ],
    },
  },
});
