"use client";

/**
 * 74LS280 - 9-Bit Odd/Even Parity Generator/Checker
 * 14-pin DIP package (real IC pinout)
 * Generates or checks parity for up to 9 bits
 *
 * Pinout:
 * 1: G      14: VCC (not simulated)
 * 2: H      13: A
 * 3: NC     12: B
 * 4: I      11: C
 * 5: ODD     10: D
 * 6: EVEN    9: E
 * 7: GND     8: F
 *
 * A-I = Data inputs (9 bits)
 * ODD = High if odd number of high inputs
 * EVEN = High if even number of high inputs (complement of ODD)
 */

import type { DeviceContext, ComputeResults } from "@/tools/logic/lib/types";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput } from "@/tools/logic/lib/utils";

const PIN_TABLE: DipPinTable = {
  pinCount: 14,
  left: [
    { name: "G", slot: -3 },
    { name: "H", slot: -2 },
    { name: "I", slot: -1 },
    { name: "ODD", slot: 0, kind: "output" },
    { name: "EVEN", slot: 1, kind: "output" },
  ],
  right: [
    { name: "A", slot: -3 },
    { name: "B", slot: -2 },
    { name: "C", slot: -1 },
    { name: "D", slot: 0 },
    { name: "E", slot: 1 },
    { name: "F", slot: 2 },
  ],
};

export const IC_74LS280_DEFINITION = defineDipDevice({
  displayName: "74LS280",
  description: "9-Bit Odd/Even Parity Generator/Checker (14-pin DIP)",
  category: "74xx-arithmetic",
  table: PIN_TABLE,
  passInvalidOn: { except: [] },
  sublabel: "9-bit Parity",

  compute: (context: DeviceContext): ComputeResults => {
    // Count number of high data inputs
    const dataInputs = ["A", "B", "C", "D", "E", "F", "G", "H", "I"];
    let count = 0;
    for (const pin of dataInputs) {
      if (getSingleInput(context.input, pin) === true) count++;
    }

    const isOdd = (count % 2) === 1;

    return [{ ticks: 0, output: { ODD: isOdd, EVEN: !isOdd } }];
  },

  /*
   * All nine inputs are driven in every case.
   *
   * These four used to set A-D only. A floating TTL input reads HIGH, so E-I
   * counted as five more highs - an odd number - and inverted the parity of
   * every case. `compute` was correct; the cases were under-specified, which is
   * exactly the failure a nine-input part invites.
   */
  testCases: {
    truthTable: [
      {
        description: "no inputs high: even parity",
        inputs: { A: false, B: false, C: false, D: false, E: false, F: false, G: false, H: false, I: false },
        expectedOutputs: { ODD: false, EVEN: true },
      },
      {
        description: "one input high: odd parity",
        inputs: { A: true, B: false, C: false, D: false, E: false, F: false, G: false, H: false, I: false },
        expectedOutputs: { ODD: true, EVEN: false },
      },
      {
        description: "two inputs high: even parity",
        inputs: { A: true, B: true, C: false, D: false, E: false, F: false, G: false, H: false, I: false },
        expectedOutputs: { ODD: false, EVEN: true },
      },
      {
        description: "three inputs high: odd parity",
        inputs: { A: true, B: true, C: true, D: false, E: false, F: false, G: false, H: false, I: false },
        expectedOutputs: { ODD: true, EVEN: false },
      },
      {
        description: "all nine high: odd parity",
        inputs: { A: true, B: true, C: true, D: true, E: true, F: true, G: true, H: true, I: true },
        expectedOutputs: { ODD: true, EVEN: false },
      },
      {
        description: "the high inputs on the far side of the package count too",
        inputs: { A: false, B: false, C: false, D: false, E: false, F: false, G: true, H: true, I: true },
        expectedOutputs: { ODD: true, EVEN: false },
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS280 Demo",
    description: "9-bit parity generator/checker. ODD=1 if odd number of high inputs.",
    width: 400,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 320, y: 80, config: { switchCount: 4 } },
        { id: "D1", type: "74LS280", x: 180, y: 140 },
        { id: "D2", type: "LED", x: 80, y: 120 },
        { id: "D3", type: "LED", x: 80, y: 160 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "Q0" }, to: { deviceId: "D1", pinName: "A" } },
        { from: { deviceId: "D0", pinName: "Q1" }, to: { deviceId: "D1", pinName: "B" } },
        { from: { deviceId: "D0", pinName: "Q2" }, to: { deviceId: "D1", pinName: "C" } },
        { from: { deviceId: "D0", pinName: "Q3" }, to: { deviceId: "D1", pinName: "D" } },
        { from: { deviceId: "D1", pinName: "ODD" }, to: { deviceId: "D2", pinName: "IN" } },
        { from: { deviceId: "D1", pinName: "EVEN" }, to: { deviceId: "D3", pinName: "IN" } },
      ],
    },
  },
});
