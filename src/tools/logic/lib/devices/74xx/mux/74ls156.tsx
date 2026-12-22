"use client";

/**
 * 74LS156 - Dual 2-to-4 Decoder/Demultiplexer with Open Collector Outputs
 * 16-pin DIP package (real IC pinout)
 * Two 1-line to 4-line decoders/demuxes with common select
 *
 * Pinout:
 * 1: 1C     16: VCC (not simulated)
 * 2: 1G     15: 2C
 * 3: B      14: 2G
 * 4: 1Y3    13: A
 * 5: 1Y2    12: 2Y3
 * 6: 1Y1    11: 2Y2
 * 7: 1Y0    10: 2Y1
 * 8: GND     9: 2Y0
 *
 * A, B = Select inputs
 * 1C = Data input for decoder 1 (directly)
 * 2C = Data input for decoder 2 (inverted internally)
 * 1G, 2G = Enable inputs (active-low)
 * Outputs are open collector
 */

import type { DeviceContext, LogicValue, ComputeResults } from "@/tools/logic/lib/types";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput } from "@/tools/logic/lib/utils";

const PIN_TABLE: DipPinTable = {
  pinCount: 16,
  left: [
    { name: "1C", slot: -3.5 },
    { name: "1G", slot: -2.5 },
    { name: "B", slot: -1.5 },
    { name: "1Y3", slot: -0.5, kind: "output", openCollector: true },
    { name: "1Y2", slot: 0.5, kind: "output", openCollector: true },
    { name: "1Y1", slot: 1.5, kind: "output", openCollector: true },
    { name: "1Y0", slot: 2.5, kind: "output", openCollector: true },
  ],
  right: [
    { name: "2C", slot: -3.5 },
    { name: "2G", slot: -2.5 },
    { name: "A", slot: -1.5 },
    { name: "2Y3", slot: -0.5, kind: "output", openCollector: true },
    { name: "2Y2", slot: 0.5, kind: "output", openCollector: true },
    { name: "2Y1", slot: 1.5, kind: "output", openCollector: true },
    { name: "2Y0", slot: 2.5, kind: "output", openCollector: true },
  ],
};

export const IC_74LS156_DEFINITION = defineDipDevice({
  displayName: "74LS156",
  description: "Dual 2-to-4 Decoder with Open Collector (16-pin DIP)",
  category: "74xx-mux",
  table: PIN_TABLE,
  passInvalidOn: { except: ["1G", "2G"] },
  sublabel: "2-to-4 OC",

  compute: (context: DeviceContext): ComputeResults => {
    const a = getSingleInput(context.input, "A");
    const b = getSingleInput(context.input, "B");
    const g1 = getSingleInput(context.input, "1G");
    const g2 = getSingleInput(context.input, "2G");
    const c1 = getSingleInput(context.input, "1C");
    const c2 = getSingleInput(context.input, "2C");

    const addr = (b === true ? 2 : 0) | (a === true ? 1 : 0);

    const output: Record<string, LogicValue> = {};

    // Decoder 1: enabled when G1=L and C1=H
    // Open collector: selected output goes LOW (false), others high-Z (null)
    const enable1 = g1 === false && c1 === true;
    for (let i = 0; i < 4; i++) {
      output[`1Y${i}`] = (enable1 && addr === i) ? false : null;
    }

    // Decoder 2: enabled when G2=L and C2=L (C2 is inverted internally)
    const enable2 = g2 === false && c2 === false;
    for (let i = 0; i < 4; i++) {
      output[`2Y${i}`] = (enable2 && addr === i) ? false : null;
    }

    return [{ ticks: 0, output }];
  },

  testCases: {
    truthTable: [
      { description: "Decoder 1 enabled (G1=L, C1=H), addr=0: Y0=L (OC)", inputs: { "1G": false, "1C": true, A: false, B: false }, expectedOutputs: { "1Y0": false, "1Y1": null, "1Y2": null, "1Y3": null } },
      { description: "Decoder 1 enabled, addr=2: Y2=L (OC)", inputs: { "1G": false, "1C": true, A: false, B: true }, expectedOutputs: { "1Y0": null, "1Y1": null, "1Y2": false, "1Y3": null } },
      { description: "Decoder 1 disabled (C1=L): all floating (OC)", inputs: { "1G": false, "1C": false, A: false, B: false }, expectedOutputs: { "1Y0": null, "1Y1": null, "1Y2": null, "1Y3": null } },
      { description: "Decoder 2 enabled (G2=L, C2=L), addr=0: Y0=L (OC)", inputs: { "2G": false, "2C": false, A: false, B: false }, expectedOutputs: { "2Y0": false, "2Y1": null, "2Y2": null, "2Y3": null } },
    ],
  },

  showcaseSchematic: {
    title: "74LS156 Demo",
    description: "Dual 2-to-4 decoder with open collector outputs.",
    width: 400,
    height: 380,
    schematic: {
      version: 1,
      nextDeviceId: 10,
      devices: [
        { id: "D0", type: "GND", x: 60, y: 100 },
        { id: "D1", type: "VCC", x: 60, y: 60 },
        { id: "D2", type: "DIP_SWITCH", x: 320, y: 100, config: { switchCount: 2 } },
        { id: "D3", type: "74LS156", x: 180, y: 180 },
        { id: "D4", type: "PULL_UP_RESISTOR", x: 80, y: 130 },
        { id: "D5", type: "LED", x: 80, y: 170 },
        { id: "D6", type: "PULL_UP_RESISTOR", x: 80, y: 200 },
        { id: "D7", type: "LED", x: 80, y: 240 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "1G" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "1C" } },
        { from: { deviceId: "D2", pinName: "Q0" }, to: { deviceId: "D3", pinName: "A" } },
        { from: { deviceId: "D2", pinName: "Q1" }, to: { deviceId: "D3", pinName: "B" } },
        { from: { deviceId: "D3", pinName: "1Y0" }, to: { deviceId: "D4", pinName: "IO" } },
        { from: { deviceId: "D3", pinName: "1Y0" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "1Y1" }, to: { deviceId: "D6", pinName: "IO" } },
        { from: { deviceId: "D3", pinName: "1Y1" }, to: { deviceId: "D7", pinName: "IN" } },
      ],
    },
  },
});
