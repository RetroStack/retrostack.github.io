"use client";

/**
 * 74LS180 - 9-Bit Odd/Even Parity Generator/Checker
 * 14-pin DIP package (real IC pinout)
 * Generates or checks parity for up to 9 bits
 *
 * Pinout:
 * 1: G      14: VCC (not simulated)
 * 2: H      13: A
 * 3: EVEN   12: B
 * 4: ODD    11: C
 * 5: SOUT   10: D
 * 6: EOUT    9: E
 * 7: GND     8: F
 *
 * A-H = Data inputs
 * EVEN = Even parity input
 * ODD = Odd parity input
 * SOUT = Sum output (high if odd number of high inputs)
 * EOUT = Even output (complement of SOUT)
 */

import type { DeviceContext, LogicValue, ComputeResults } from "@/tools/logic/lib/types";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput } from "@/tools/logic/lib/utils";

const PIN_TABLE: DipPinTable = {
  pinCount: 14,
  left: [
    { name: "G", slot: -3 },
    { name: "H", slot: -2 },
    { name: "EVEN", slot: -1 },
    { name: "ODD", slot: 0 },
    { name: "SOUT", slot: 1, kind: "output" },
    { name: "EOUT", slot: 2, kind: "output" },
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

export const IC_74LS180_DEFINITION = defineDipDevice({
  displayName: "74LS180",
  description: "9-Bit Parity Generator/Checker (14-pin DIP)",
  category: "74xx-arithmetic",
  table: PIN_TABLE,
  passInvalidOn: { except: [] },
  sublabel: "Parity",

  compute: (context: DeviceContext): ComputeResults => {
    // Count number of high data inputs
    const dataInputs = ["A", "B", "C", "D", "E", "F", "G", "H"];
    let count = 0;
    for (const pin of dataInputs) {
      if (getSingleInput(context.input, pin) === true) count++;
    }

    const even = getSingleInput(context.input, "EVEN");
    const odd = getSingleInput(context.input, "ODD");

    let sout: LogicValue;
    let eout: LogicValue;

    // The function table, by the EVEN and ODD inputs:
    // EVEN=H, ODD=L: SOUT=sum mod 2, EOUT=complement
    // EVEN=L, ODD=H: SOUT=complement, EOUT=sum mod 2
    // EVEN=H, ODD=H: SOUT=L, EOUT=L
    // EVEN=L, ODD=L: SOUT=H, EOUT=H
    // The last two were the other way round: both outputs low for L/L and
    // high for H/H, against the sheets of three vendors.

    const sumOdd = (count % 2) === 1;

    if (even === false && odd === false) {
      sout = true;
      eout = true;
    } else if (even === true && odd === false) {
      sout = sumOdd;
      eout = !sumOdd;
    } else if (even === false && odd === true) {
      sout = !sumOdd;
      eout = sumOdd;
    } else {
      sout = false;
      eout = false;
    }

    return [{ ticks: 0, output: { SOUT: sout, EOUT: eout } }];
  },

  testCases: {
    truthTable: [
      // The last two rows of the function table, whatever the data: the
      // National, Signetics and ITT sheets agree on them.
      { description: "EVEN=L, ODD=L: both outputs high, odd count (1)", inputs: { EVEN: false, ODD: false, A: true, B: false, C: false, D: false, E: false, F: false, G: false, H: false }, expectedOutputs: { SOUT: true, EOUT: true } },
      { description: "EVEN=L, ODD=L: both outputs high, even count (2)", inputs: { EVEN: false, ODD: false, A: true, B: true, C: false, D: false, E: false, F: false, G: false, H: false }, expectedOutputs: { SOUT: true, EOUT: true } },
      { description: "EVEN=H, ODD=H: both outputs low, odd count (1)", inputs: { EVEN: true, ODD: true, A: true, B: false, C: false, D: false, E: false, F: false, G: false, H: false }, expectedOutputs: { SOUT: false, EOUT: false } },
      { description: "EVEN=H, ODD=H: both outputs low, even count (2)", inputs: { EVEN: true, ODD: true, A: true, B: true, C: false, D: false, E: false, F: false, G: false, H: false }, expectedOutputs: { SOUT: false, EOUT: false } },
      { description: "EVEN=H, ODD=L: Odd count of 1s (1) → SOUT=H, EOUT=L", inputs: { EVEN: true, ODD: false, A: true, B: false, C: false, D: false }, expectedOutputs: { SOUT: true, EOUT: false } },
      { description: "EVEN=H, ODD=L: Even count of 1s (2) → SOUT=L, EOUT=H", inputs: { EVEN: true, ODD: false, A: true, B: true, C: false, D: false }, expectedOutputs: { SOUT: false, EOUT: true } },
      { description: "EVEN=L, ODD=H: Odd count (1) → SOUT=L, EOUT=H (inverted)", inputs: { EVEN: false, ODD: true, A: true, B: false, C: false, D: false }, expectedOutputs: { SOUT: false, EOUT: true } },
      { description: "EVEN=L, ODD=H: Even count (0) → SOUT=H, EOUT=L (inverted)", inputs: { EVEN: false, ODD: true, A: false, B: false, C: false, D: false }, expectedOutputs: { SOUT: true, EOUT: false } },
    ],
  },

  showcaseSchematic: {
    title: "74LS180 Demo",
    description: "9-bit parity generator/checker. SOUT=odd parity, EOUT=even.",
    width: 400,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 80 },
        { id: "D1", type: "GND", x: 60, y: 130 },
        { id: "D2", type: "DIP_SWITCH", x: 320, y: 80, config: { switchCount: 4 } },
        { id: "D3", type: "74LS180", x: 180, y: 150 },
        { id: "D4", type: "LED", x: 80, y: 180 },
        { id: "D5", type: "LED", x: 80, y: 220 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "EVEN" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "ODD" } },
        { from: { deviceId: "D2", pinName: "Q0" }, to: { deviceId: "D3", pinName: "A" } },
        { from: { deviceId: "D2", pinName: "Q1" }, to: { deviceId: "D3", pinName: "B" } },
        { from: { deviceId: "D2", pinName: "Q2" }, to: { deviceId: "D3", pinName: "C" } },
        { from: { deviceId: "D2", pinName: "Q3" }, to: { deviceId: "D3", pinName: "D" } },
        { from: { deviceId: "D3", pinName: "SOUT" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "EOUT" }, to: { deviceId: "D5", pinName: "IN" } },
      ],
    },
  },
});
