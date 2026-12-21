"use client";

/**
 * 74LS07 - Hex Buffers (Open Collector, 30V)
 * 14-pin DIP package (real IC pinout)
 * Contains 6 independent buffer/drivers with open collector outputs
 *
 * Pinout:
 * 1: 1A    14: VCC (not simulated)
 * 2: 1Y    13: 6A
 * 3: 2A    12: 6Y
 * 4: 2Y    11: 5A
 * 5: 3A    10: 5Y
 * 6: 3Y     9: 4A
 * 7: GND    8: 4Y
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

export const IC_74LS07_DEFINITION = defineDipDevice({
  displayName: "74LS07",
  description: "Hex Buffers with Open Collector (14-pin DIP)",
  category: "74xx-gates",
  table: PIN_TABLE,
  sublabel: "OC Buffer",

  compute: (context: DeviceContext): ComputeResults => {
    // Buffer: output follows input. An open collector can only sink current,
    // so a HIGH is the output released (high-Z, for a pull-up to raise) and a
    // LOW is the output sinking. This had the two the other way round, which
    // is the 74LS06 (the inverting part).
    const ocBuffer = (input: LogicValue): LogicValue => {
      if (input === true) return null; // Released
      if (input === false) return false; // Sinking to ground
      return undefined;
    };

    return [{
      ticks: 0,
      output: {
        "1Y": ocBuffer(getSingleInput(context.input, "1A")),
        "2Y": ocBuffer(getSingleInput(context.input, "2A")),
        "3Y": ocBuffer(getSingleInput(context.input, "3A")),
        "4Y": ocBuffer(getSingleInput(context.input, "4A")),
        "5Y": ocBuffer(getSingleInput(context.input, "5A")),
        "6Y": ocBuffer(getSingleInput(context.input, "6A")),
      },
    }];
  },

  testCases: {
    truthTable: [
      { description: "OC Buffer: 1 -> high-Z (released; a pull-up makes it HIGH)", inputs: { "1A": true }, expectedOutputs: { "1Y": null } },
      { description: "OC Buffer: 0 -> 0 (sinking)", inputs: { "1A": false }, expectedOutputs: { "1Y": false } },
      { description: "OC Buffer: every section follows its own input", inputs: { "1A": true, "2A": false, "3A": true, "4A": false, "5A": true, "6A": false }, expectedOutputs: { "1Y": null, "2Y": false, "3Y": null, "4Y": false, "5Y": null, "6Y": false } },
    ],
  },

  showcaseSchematic: {
    title: "74LS07 Demo",
    description: "Hex buffer with open collector outputs. Requires pull-up resistor.",
    width: 400,
    height: 300,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 50, y: 140, config: { switchCount: 3 } },
        { id: "D1", type: "74LS07", x: 180, y: 150 },
        { id: "D2", type: "LED", x: 60, y: 130 },
        { id: "D3", type: "PULL_UP_RESISTOR", x: 75, y: 105 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "Q0" }, to: { deviceId: "D1", pinName: "1A" } },
        { from: { deviceId: "D1", pinName: "1Y" }, to: { deviceId: "D2", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "IO" }, to: { deviceId: "D2", pinName: "IN" } },
      ],
    },
  },
});
