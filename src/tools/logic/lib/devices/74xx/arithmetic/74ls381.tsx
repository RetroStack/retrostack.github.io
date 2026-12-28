"use client";

/**
 * 74LS381 - 4-Bit ALU/Function Generator
 * 20-pin DIP package
 *
 * As drawn here, down the left and down the right:
 *   left:  A0, B0, A1, B1, A2, B2, CN, F0, F1
 *   right: A3, B3, F3, F2, P, G, CN4, S2, S1, S0
 *
 * Where it differs from the chip. The chip, by the 74F381's sheets in the
 * datasheet corpus, has no carry out: its pins are 1 A1, 2 B1, 3 A0, 4 B0,
 * 5 S0, 6 S1, 7 S2, 8 F0, 9 F1, 11 F2, 12 F3, 13 G, 14 P, 15 CN, 16 B3,
 * 17 A3, 18 B2 and 19 A2. CN4 is this device's own, which gives it nineteen
 * pins where the package has eighteen beside its power pins, and its pins
 * are not laid out as the chip's.
 *
 * Simplified ALU with 8 functions:
 * S2 S1 S0 | Function
 * 0  0  0  | Clear (F = 0)
 * 0  0  1  | B minus A
 * 0  1  0  | A minus B
 * 0  1  1  | A plus B
 * 1  0  0  | A XOR B
 * 1  0  1  | A OR B
 * 1  1  0  | A AND B
 * 1  1  1  | Preset (F = 1111)
 */

import type { DeviceContext, ComputeResults } from "@/tools/logic/lib/types";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput } from "@/tools/logic/lib/utils";
import { aluGroupCarry } from "@/tools/logic/lib/devices/shared/group-carry";

const PIN_TABLE: DipPinTable = {
  pinCount: 20,
  bodyWidth: 70,
  left: [
    { name: "A0", slot: -4.5 },
    { name: "B0", slot: -3.5 },
    { name: "A1", slot: -2.5 },
    { name: "B1", slot: -1.5 },
    { name: "A2", slot: -0.5 },
    { name: "B2", slot: 0.5 },
    { name: "CN", slot: 1.5 },
    { name: "F0", slot: 2.5, kind: "output" },
    { name: "F1", slot: 3.5, kind: "output" },
  ],
  right: [
    { name: "A3", slot: -4.5 },
    { name: "B3", slot: -3.5 },
    { name: "F3", slot: -2.5, kind: "output" },
    { name: "F2", slot: -1.5, kind: "output" },
    { name: "P", slot: -0.5, kind: "output" },
    { name: "G", slot: 0.5, kind: "output" },
    { name: "CN4", slot: 1.5, kind: "output" },
    { name: "S2", slot: 2.5 },
    { name: "S1", slot: 3.5 },
    { name: "S0", slot: 4.5 },
  ],
};

export const IC_74LS381_DEFINITION = defineDipDevice({
  displayName: "74LS381",
  description: "4-Bit ALU/Function Generator (20-pin DIP)",
  category: "74xx-arithmetic",
  table: PIN_TABLE,
  passInvalidOn: { except: [] },
  sublabel: "4-bit ALU",

  compute: (context: DeviceContext): ComputeResults => {
    // Get inputs
    const a = (getSingleInput(context.input, "A0") === true ? 1 : 0) |
              (getSingleInput(context.input, "A1") === true ? 2 : 0) |
              (getSingleInput(context.input, "A2") === true ? 4 : 0) |
              (getSingleInput(context.input, "A3") === true ? 8 : 0);

    const b = (getSingleInput(context.input, "B0") === true ? 1 : 0) |
              (getSingleInput(context.input, "B1") === true ? 2 : 0) |
              (getSingleInput(context.input, "B2") === true ? 4 : 0) |
              (getSingleInput(context.input, "B3") === true ? 8 : 0);

    const cn = getSingleInput(context.input, "CN") === true ? 1 : 0;

    const s = (getSingleInput(context.input, "S0") === true ? 1 : 0) |
              (getSingleInput(context.input, "S1") === true ? 2 : 0) |
              (getSingleInput(context.input, "S2") === true ? 4 : 0);

    let f: number;
    let cout = false;

    switch (s) {
      case 0: // Clear
        f = 0;
        break;
      // The carry of a subtraction is HIGH when nothing was borrowed, as on
      // the 74LS382. It was HIGH for every subtraction: a negative result
      // masked to five bits is above 15, which the first test took for a carry.
      case 1: // B minus A
        {
          const result = b - a - (1 - cn);
          f = result & 0xF;
          cout = result >= 0;
        }
        break;
      case 2: // A minus B
        {
          const result = a - b - (1 - cn);
          f = result & 0xF;
          cout = result >= 0;
        }
        break;
      case 3: // A plus B
        f = a + b + cn;
        cout = f > 15;
        f = f & 0xF;
        break;
      case 4: // A XOR B
        f = a ^ b;
        break;
      case 5: // A OR B
        f = a | b;
        break;
      case 6: // A AND B
        f = a & b;
        break;
      case 7: // Preset
        f = 0xF;
        break;
      default:
        f = 0;
    }

    // P and G for carry look-ahead: low when asserted, and for the two words
    // the function adds. G was held low, which is a carry generated always,
    // and P was high for propagate and came from A OR B whatever was added.
    // Where nothing is added (clear, preset, the logic functions) neither is
    // asserted here: what the chip drives then is not modelled.
    const group = aluGroupCarry(s, a, b);
    const p = !(group?.propagate ?? false);
    const g = !(group?.generate ?? false);

    return [{
      ticks: 0,
      output: {
        F0: (f & 1) !== 0,
        F1: (f & 2) !== 0,
        F2: (f & 4) !== 0,
        F3: (f & 8) !== 0,
        P: p,
        G: g,
        CN4: cout,
      },
    }];
  },

  testCases: {
    truthTable: [
      // P and G, for a look-ahead unit: low when asserted.
      { description: "S=011: 15 + 0 makes no carry of itself, and passes one on (P low, G high)", inputs: { S2: false, S1: true, S0: true, A0: true, A1: true, A2: true, A3: true, B0: false, B1: false, B2: false, B3: false, CN: false }, expectedOutputs: { P: false, G: true, CN4: false } },
      { description: "S=011: 8 + 8 makes a carry of itself (G low)", inputs: { S2: false, S1: true, S0: true, A0: false, A1: false, A2: false, A3: true, B0: false, B1: false, B2: false, B3: true, CN: false }, expectedOutputs: { G: false, CN4: true } },
      { description: "S=010: 5 - 3 borrows nothing whatever comes in (G low)", inputs: { S2: false, S1: true, S0: false, A0: true, A1: false, A2: true, A3: false, B0: true, B1: true, B2: false, B3: false, CN: false }, expectedOutputs: { G: false, CN4: true } },
      { description: "S=000: clear adds nothing, and asserts neither", inputs: { S2: false, S1: false, S0: false, A0: true, A1: true, A2: true, A3: true, B0: true, B1: true, B2: true, B3: true, CN: true }, expectedOutputs: { P: true, G: true } },
      // S=0: Clear (F=0)
      { description: "S=000: Clear outputs 0", inputs: { S2: false, S1: false, S0: false, A0: true, A1: true, B0: true, B1: true, CN: false }, expectedOutputs: { F0: false, F1: false, F2: false, F3: false } },
      // S=7: Preset (F=1111)
      { description: "S=111: Preset outputs 1111", inputs: { S2: true, S1: true, S0: true, A0: false, A1: false, B0: false, B1: false, CN: false }, expectedOutputs: { F0: true, F1: true, F2: true, F3: true } },
      // S=3: A plus B (0101 + 0011 + 0 = 1000)
      { description: "S=011: A+B (5+3=8)", inputs: { S2: false, S1: true, S0: true, A0: true, A1: false, A2: true, A3: false, B0: true, B1: true, B2: false, B3: false, CN: false }, expectedOutputs: { F0: false, F1: false, F2: false, F3: true, CN4: false } },
      // S=3: A plus B with carry out (1111 + 0001 + 0 = 10000)
      { description: "S=011: A+B with carry out (15+1=16)", inputs: { S2: false, S1: true, S0: true, A0: true, A1: true, A2: true, A3: true, B0: true, B1: false, B2: false, B3: false, CN: false }, expectedOutputs: { F0: false, F1: false, F2: false, F3: false, CN4: true } },
      // S=2: A minus B. CN4 is the carry of the subtraction: HIGH when nothing was borrowed.
      { description: "S=010: A-B without a borrow (5-3=2): CN4 high", inputs: { S2: false, S1: true, S0: false, A0: true, A1: false, A2: true, A3: false, B0: true, B1: true, B2: false, B3: false, CN: true }, expectedOutputs: { F0: false, F1: true, F2: false, F3: false, CN4: true } },
      { description: "S=010: A-B with a borrow (3-5=-2): CN4 low", inputs: { S2: false, S1: true, S0: false, A0: true, A1: true, A2: false, A3: false, B0: true, B1: false, B2: true, B3: false, CN: true }, expectedOutputs: { F0: false, F1: true, F2: true, F3: true, CN4: false } },
      { description: "S=010: A-B-1 with equal words and CN low (5-5-1=-1): CN4 low", inputs: { S2: false, S1: true, S0: false, A0: true, A1: false, A2: true, A3: false, B0: true, B1: false, B2: true, B3: false, CN: false }, expectedOutputs: { F0: true, F1: true, F2: true, F3: true, CN4: false } },
      // S=1: B minus A
      { description: "S=001: B-A with a borrow (3-5=-2): CN4 low", inputs: { S2: false, S1: false, S0: true, A0: true, A1: false, A2: true, A3: false, B0: true, B1: true, B2: false, B3: false, CN: true }, expectedOutputs: { F0: false, F1: true, F2: true, F3: true, CN4: false } },
      { description: "S=001: B-A without a borrow (5-3=2): CN4 high", inputs: { S2: false, S1: false, S0: true, A0: true, A1: true, A2: false, A3: false, B0: true, B1: false, B2: true, B3: false, CN: true }, expectedOutputs: { F0: false, F1: true, F2: false, F3: false, CN4: true } },
      // S=6: A AND B (1010 AND 1100 = 1000)
      { description: "S=110: A AND B (10&12=8)", inputs: { S2: true, S1: true, S0: false, A0: false, A1: true, A2: false, A3: true, B0: false, B1: false, B2: true, B3: true, CN: false }, expectedOutputs: { F0: false, F1: false, F2: false, F3: true } },
      // S=5: A OR B (1010 OR 0101 = 1111)
      { description: "S=101: A OR B (10|5=15)", inputs: { S2: true, S1: false, S0: true, A0: false, A1: true, A2: false, A3: true, B0: true, B1: false, B2: true, B3: false, CN: false }, expectedOutputs: { F0: true, F1: true, F2: true, F3: true } },
      // S=4: A XOR B (1010 XOR 1100 = 0110)
      { description: "S=100: A XOR B (10^12=6)", inputs: { S2: true, S1: false, S0: false, A0: false, A1: true, A2: false, A3: true, B0: false, B1: false, B2: true, B3: true, CN: false }, expectedOutputs: { F0: false, F1: true, F2: true, F3: false } },
    ],
  },

  showcaseSchematic: {
    title: "74LS381 Demo",
    description: "4-bit ALU with 8 functions.",
    width: 400,
    height: 400,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 100 },
        { id: "D1", type: "GND", x: 300, y: 260 },
        { id: "D2", type: "74LS381", x: 180, y: 180 },
        { id: "D3", type: "LED", x: 100, y: 240 },
        { id: "D4", type: "LED", x: 100, y: 270 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "A0" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "B0" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "S0" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "S1" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "S2" } },
        { from: { deviceId: "D2", pinName: "F0" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "F1" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
});
