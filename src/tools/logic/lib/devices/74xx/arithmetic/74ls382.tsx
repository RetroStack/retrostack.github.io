"use client";

/**
 * 74LS382 - 4-Bit ALU with Overflow
 * 20-pin DIP package
 *
 * Same as 74LS381 but with overflow detection instead of P output
 *
 * Pinout:
 * 1: A0     20: VCC (not simulated)
 * 2: B0     19: A3
 * 3: A1     18: B3
 * 4: B1     17: F3
 * 5: A2     16: F2
 * 6: B2     15: OVR (overflow)
 * 7: CN     14: G
 * 8: F0     13: CN+4
 * 9: F1     12: S2
 * 10: GND   11: S1
 *
 * Functions (same as 381):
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
    { name: "OVR", slot: -0.5, kind: "output" },
    { name: "G", slot: 0.5, kind: "output" },
    { name: "CN4", slot: 1.5, kind: "output" },
    { name: "S2", slot: 2.5 },
    { name: "S1", slot: 3.5 },
    { name: "S0", slot: 4.5 },
  ],
};

export const IC_74LS382_DEFINITION = defineDipDevice({
  displayName: "74LS382",
  description: "4-Bit ALU with Overflow (20-pin DIP)",
  category: "74xx-arithmetic",
  table: PIN_TABLE,
  passInvalidOn: { except: [] },
  sublabel: "4-bit ALU OVR",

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

    // Signed interpretation for overflow detection
    const aSigned = a > 7 ? a - 16 : a;
    const bSigned = b > 7 ? b - 16 : b;

    let f: number;
    let cout = false;
    let overflow = false;

    switch (s) {
      case 0: // Clear
        f = 0;
        break;
      case 1: // B minus A
        {
          const result = b - a - (1 - cn);
          f = result & 0xF;
          cout = result >= 0;
          const resultSigned = bSigned - aSigned - (1 - cn);
          overflow = resultSigned < -8 || resultSigned > 7;
        }
        break;
      case 2: // A minus B
        {
          const result = a - b - (1 - cn);
          f = result & 0xF;
          cout = result >= 0;
          const resultSigned = aSigned - bSigned - (1 - cn);
          overflow = resultSigned < -8 || resultSigned > 7;
        }
        break;
      case 3: // A plus B
        {
          const result = a + b + cn;
          f = result & 0xF;
          cout = result > 15;
          const resultSigned = aSigned + bSigned + cn;
          overflow = resultSigned < -8 || resultSigned > 7;
        }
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

    // Generate for carry look-ahead: low when the two words the function
    // adds make a carry of themselves, and high where nothing is added. It
    // was held low, which is a carry generated always.
    const g = !(aluGroupCarry(s, a, b)?.generate ?? false);

    return [{
      ticks: 0,
      output: {
        F0: (f & 1) !== 0,
        F1: (f & 2) !== 0,
        F2: (f & 4) !== 0,
        F3: (f & 8) !== 0,
        OVR: overflow,
        G: g,
        CN4: cout,
      },
    }];
  },

  testCases: {
    truthTable: [
      // G, for a look-ahead unit: low when asserted.
      { description: "S=011: 15 + 0 makes no carry of itself (G high)", inputs: { S2: false, S1: true, S0: true, A0: true, A1: true, A2: true, A3: true, B0: false, B1: false, B2: false, B3: false, CN: false }, expectedOutputs: { G: true, CN4: false } },
      { description: "S=011: 8 + 8 makes a carry of itself (G low)", inputs: { S2: false, S1: true, S0: true, A0: false, A1: false, A2: false, A3: true, B0: false, B1: false, B2: false, B3: true, CN: false }, expectedOutputs: { G: false, CN4: true } },
      { description: "S=010: 5 - 3 borrows nothing whatever comes in (G low)", inputs: { S2: false, S1: true, S0: false, A0: true, A1: false, A2: true, A3: false, B0: true, B1: true, B2: false, B3: false, CN: false }, expectedOutputs: { G: false, CN4: true } },
      { description: "S=000: clear adds nothing, and asserts nothing", inputs: { S2: false, S1: false, S0: false, A0: true, A1: true, A2: true, A3: true, B0: true, B1: true, B2: true, B3: true, CN: true }, expectedOutputs: { G: true } },
      // S=0: Clear (F=0)
      { description: "S=000: Clear outputs 0", inputs: { S2: false, S1: false, S0: false, A0: true, A1: true, B0: true, B1: true, CN: false }, expectedOutputs: { F0: false, F1: false, F2: false, F3: false, OVR: false } },
      // S=7: Preset (F=1111)
      { description: "S=111: Preset outputs 1111", inputs: { S2: true, S1: true, S0: true, A0: false, A1: false, B0: false, B1: false, CN: false }, expectedOutputs: { F0: true, F1: true, F2: true, F3: true, OVR: false } },
      // S=3: A plus B (0101 + 0011 + 0 = 1000)
      { description: "S=011: A+B (5+3=8)", inputs: { S2: false, S1: true, S0: true, A0: true, A1: false, A2: true, A3: false, B0: true, B1: true, B2: false, B3: false, CN: false }, expectedOutputs: { F0: false, F1: false, F2: false, F3: true, CN4: false, OVR: true } },
      // S=3: A plus B with carry out (1111 + 0001 + 0 = 10000)
      { description: "S=011: A+B with carry (15+1=16)", inputs: { S2: false, S1: true, S0: true, A0: true, A1: true, A2: true, A3: true, B0: true, B1: false, B2: false, B3: false, CN: false }, expectedOutputs: { F0: false, F1: false, F2: false, F3: false, CN4: true } },
      // S=6: A AND B (1010 AND 1100 = 1000)
      { description: "S=110: A AND B (10&12=8)", inputs: { S2: true, S1: true, S0: false, A0: false, A1: true, A2: false, A3: true, B0: false, B1: false, B2: true, B3: true, CN: false }, expectedOutputs: { F0: false, F1: false, F2: false, F3: true, OVR: false } },
      // S=5: A OR B (1010 OR 0101 = 1111)
      { description: "S=101: A OR B (10|5=15)", inputs: { S2: true, S1: false, S0: true, A0: false, A1: true, A2: false, A3: true, B0: true, B1: false, B2: true, B3: false, CN: false }, expectedOutputs: { F0: true, F1: true, F2: true, F3: true, OVR: false } },
      // S=4: A XOR B (1010 XOR 1100 = 0110)
      { description: "S=100: A XOR B (10^12=6)", inputs: { S2: true, S1: false, S0: false, A0: false, A1: true, A2: false, A3: true, B0: false, B1: false, B2: true, B3: true, CN: false }, expectedOutputs: { F0: false, F1: true, F2: true, F3: false, OVR: false } },
    ],
  },

  showcaseSchematic: {
    title: "74LS382 Demo",
    description: "4-bit ALU with overflow detection.",
    width: 400,
    height: 400,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 100 },
        { id: "D1", type: "GND", x: 300, y: 260 },
        { id: "D2", type: "74LS382", x: 180, y: 180 },
        { id: "D3", type: "LED", x: 100, y: 240 },
        { id: "D4", type: "LED", x: 300, y: 160 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "A0" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "B0" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "S0" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "S1" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "S2" } },
        { from: { deviceId: "D2", pinName: "F0" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "OVR" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
});
