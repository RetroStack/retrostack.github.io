"use client";

/**
 * 74LS45 - BCD to Decimal Decoder/Driver
 * 16-pin DIP package
 *
 * Pinout:
 * 1: Y0    16: VCC (not simulated)
 * 2: Y1    15: A
 * 3: Y2    14: B
 * 4: Y3    13: C
 * 5: Y4    12: D
 * 6: Y5    11: Y9
 * 7: Y6    10: Y8
 * 8: GND    9: Y7
 *
 * Active-low outputs (30V, 80mA sink capability)
 * Outputs Y0-Y9 based on BCD input DCBA
 * Invalid BCD (10-15) turns all outputs off
 */

import type { DeviceContext, ComputeResults, LogicValue } from "@/tools/logic/lib/types";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput } from "@/tools/logic/lib/utils";

const PIN_TABLE: DipPinTable = {
  pinCount: 16,
  left: [
    { name: "Y0", slot: -3.5, kind: "output", openCollector: true },
    { name: "Y1", slot: -2.5, kind: "output", openCollector: true },
    { name: "Y2", slot: -1.5, kind: "output", openCollector: true },
    { name: "Y3", slot: -0.5, kind: "output", openCollector: true },
    { name: "Y4", slot: 0.5, kind: "output", openCollector: true },
    { name: "Y5", slot: 1.5, kind: "output", openCollector: true },
    { name: "Y6", slot: 2.5, kind: "output", openCollector: true },
  ],
  right: [
    { name: "A", slot: -3.5 },
    { name: "B", slot: -2.5 },
    { name: "C", slot: -1.5 },
    { name: "D", slot: -0.5 },
    { name: "Y9", slot: 0.5, kind: "output", openCollector: true },
    { name: "Y8", slot: 1.5, kind: "output", openCollector: true },
    { name: "Y7", slot: 2.5, kind: "output", openCollector: true },
  ],
};

export const IC_74LS45_DEFINITION = defineDipDevice({
  displayName: "74LS45",
  description: "BCD to Decimal Decoder/Driver (16-pin DIP)",
  category: "74xx-encoders",
  table: PIN_TABLE,
  passInvalidOn: { except: [] },
  sublabel: "BCD-DEC Drv",

  compute: (context: DeviceContext): ComputeResults => {
    const a = getSingleInput(context.input, "A") === true ? 1 : 0;
    const b = getSingleInput(context.input, "B") === true ? 2 : 0;
    const c = getSingleInput(context.input, "C") === true ? 4 : 0;
    const d = getSingleInput(context.input, "D") === true ? 8 : 0;
    const value = d + c + b + a;

    // Open-collector outputs, as the 74LS145's: the selected one pulls LOW
    // and the others let go. They were driven HIGH, which two outputs wired
    // together cannot both do and stay valid. Only 0-9 select one.
    const outputs: Record<string, LogicValue> = {
      Y0: null, Y1: null, Y2: null, Y3: null, Y4: null,
      Y5: null, Y6: null, Y7: null, Y8: null, Y9: null,
    };

    if (value <= 9) {
      outputs[`Y${value}`] = false;
    }

    return [{
      ticks: 0,
      output: outputs,
    }];
  },

  testCases: {
    truthTable: [
      // BCD to decimal decode: the selected output pulls low, the others let go (open collector)
      { description: "BCD=0000 → Y0 low", inputs: { A: false, B: false, C: false, D: false }, expectedOutputs: { Y0: false, Y1: null, Y9: null } },
      { description: "BCD=0001 → Y1 low", inputs: { A: true, B: false, C: false, D: false }, expectedOutputs: { Y0: null, Y1: false, Y2: null } },
      { description: "BCD=1001 → Y9 low", inputs: { A: true, B: false, C: false, D: true }, expectedOutputs: { Y8: null, Y9: false } },
      { description: "BCD=1010 (invalid) → no output pulls low", inputs: { A: false, B: true, C: false, D: true }, expectedOutputs: { Y0: null, Y1: null, Y9: null } },
    ],
  },

  showcaseSchematic: {
    title: "74LS45 Demo",
    description: "BCD to decimal decoder with open-collector outputs: the selected one pulls low. Each LED has a pull-up, so it shows the others high.",
    width: 400,
    height: 380,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 320, y: 120, config: { switchCount: 4 } },
        { id: "D1", type: "74LS45", x: 180, y: 180 },
        { id: "D2", type: "LED", x: 100, y: 60 },
        { id: "D3", type: "LED", x: 60, y: 85 },
        { id: "D4", type: "LED", x: 50, y: 170 },
        // An open-collector output pulls LOW or lets go. The pull-up on the LED's
        // input is what makes "let go" a HIGH the LED can show.
        { id: "D5", type: "PULL_UP_RESISTOR", x: 55, y: 25 },
        { id: "D6", type: "PULL_UP_RESISTOR", x: 15, y: 45 },
        { id: "D7", type: "PULL_UP_RESISTOR", x: 5, y: 130 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "Q0" }, to: { deviceId: "D1", pinName: "A" } },
        { from: { deviceId: "D0", pinName: "Q1" }, to: { deviceId: "D1", pinName: "B" } },
        { from: { deviceId: "D0", pinName: "Q2" }, to: { deviceId: "D1", pinName: "C" } },
        { from: { deviceId: "D0", pinName: "Q3" }, to: { deviceId: "D1", pinName: "D" } },
        { from: { deviceId: "D1", pinName: "Y0" }, to: { deviceId: "D2", pinName: "IN" } },
        { from: { deviceId: "D1", pinName: "Y1" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D1", pinName: "Y2" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D5", pinName: "IO" }, to: { deviceId: "D2", pinName: "IN" } },
        { from: { deviceId: "D6", pinName: "IO" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D7", pinName: "IO" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
});
