"use client";

/**
 * 74LS181 - 4-Bit Arithmetic Logic Unit (ALU)
 * 24-pin DIP package (real IC pinout)
 * Performs 16 arithmetic and 16 logic functions
 *
 * Pinout:
 * 1: B0      24: VCC (not simulated)
 * 2: A0      23: A1
 * 3: S3      22: B1
 * 4: S2      21: A2
 * 5: S1      20: B2
 * 6: S0      19: A3
 * 7: Cn      18: B3
 * 8: M       17: A=B
 * 9: F0      16: P
 * 10: F1     15: G
 * 11: F2     14: Cn+4
 * 12: GND    13: F3
 *
 * A0-A3, B0-B3 = 4-bit operand inputs
 * F0-F3 = 4-bit function outputs
 * S0-S3 = Function select
 * M = Mode (0=arithmetic, 1=logic)
 * Cn = Carry in (active-low)
 * Cn+4 = Carry out (active-low)
 * P, G = Carry propagate/generate for look-ahead carry (active-low), for the function chosen
 * A=B = Comparator output (high when A equals B in subtract mode)
 */

import type { DeviceContext, ComputeResults } from "@/tools/logic/lib/types";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput } from "@/tools/logic/lib/utils";
import { groupCarry } from "@/tools/logic/lib/devices/shared/group-carry";

const PIN_TABLE: DipPinTable = {
  pinCount: 24,
  bodyWidth: 70,
  left: [
    { name: "B0", slot: -5.5 },
    { name: "A0", slot: -4.5 },
    { name: "S3", slot: -3.5 },
    { name: "S2", slot: -2.5 },
    { name: "S1", slot: -1.5 },
    { name: "S0", slot: -0.5 },
    { name: "Cn", slot: 0.5 },
    { name: "M", slot: 1.5 },
    { name: "F0", slot: 2.5, kind: "output" },
    { name: "F1", slot: 3.5, kind: "output" },
    { name: "F2", slot: 4.5, kind: "output" },
  ],
  right: [
    { name: "A1", slot: -5.5 },
    { name: "B1", slot: -4.5 },
    { name: "A2", slot: -3.5 },
    { name: "B2", slot: -2.5 },
    { name: "A3", slot: -1.5 },
    { name: "B3", slot: -0.5 },
    { name: "AEB", slot: 0.5, kind: "output", openCollector: true },
    { name: "P", slot: 1.5, kind: "output" },
    { name: "G", slot: 2.5, kind: "output" },
    { name: "Cn4", slot: 3.5, kind: "output" },
    { name: "F3", slot: 4.5, kind: "output" },
  ],
};

export const IC_74LS181_DEFINITION = defineDipDevice({
  displayName: "74LS181",
  description: "4-Bit Arithmetic Logic Unit (ALU) (24-pin DIP)",
  category: "74xx-arithmetic",
  table: PIN_TABLE,
  passInvalidOn: { except: [] },
  sublabel: "4-Bit ALU",

  compute: (context: DeviceContext): ComputeResults => {
    // Read inputs
    const getInput = (name: string): number => getSingleInput(context.input, name) === true ? 1 : 0;

    const a = getInput("A3") << 3 | getInput("A2") << 2 | getInput("A1") << 1 | getInput("A0");
    const b = getInput("B3") << 3 | getInput("B2") << 2 | getInput("B1") << 1 | getInput("B0");
    const s = getInput("S3") << 3 | getInput("S2") << 2 | getInput("S1") << 1 | getInput("S0");
    const m = getSingleInput(context.input, "M") === true;
    const cn = getSingleInput(context.input, "Cn") === false ? 1 : 0; // Active-low

    let f: number;
    let cout: number;

    if (m) {
      // Logic mode (M = HIGH) - no carry
      switch (s) {
        case 0x0: f = ~a & 0xF; break;                    // NOT A
        case 0x1: f = ~(a | b) & 0xF; break;              // NOR
        case 0x2: f = (~a & b) & 0xF; break;              // NOT A AND B
        case 0x3: f = 0; break;                           // 0
        case 0x4: f = ~(a & b) & 0xF; break;              // NAND
        case 0x5: f = ~b & 0xF; break;                    // NOT B
        case 0x6: f = (a ^ b) & 0xF; break;               // XOR
        case 0x7: f = (a & ~b) & 0xF; break;              // A AND NOT B
        case 0x8: f = (~a | b) & 0xF; break;              // NOT A OR B
        case 0x9: f = ~(a ^ b) & 0xF; break;              // XNOR
        case 0xA: f = b; break;                           // B
        case 0xB: f = (a & b) & 0xF; break;               // AND
        case 0xC: f = 0xF; break;                         // 1
        case 0xD: f = (a | ~b) & 0xF; break;              // A OR NOT B
        case 0xE: f = (a | b) & 0xF; break;               // OR
        case 0xF: f = a; break;                           // A
        default: f = 0;
      }
      cout = 0; // No carry in logic mode
    } else {
      // Arithmetic mode (M = LOW) - with carry.
      // Every row is one 4-bit addition, X plus Y plus the carry in, and
      // Cn+4 is its carry. NOT B and "minus 1" are therefore 4-bit words
      // (nb, and 1111). They were JavaScript negatives, so no row that
      // subtracts could ever carry: A minus B with nothing borrowed reported
      // a borrow.
      const nb = ~b & 0xF;
      const minusOne = 0xF;
      let result: number;
      switch (s) {
        case 0x0: result = a + cn; break;                           // A
        case 0x1: result = (a | b) + cn; break;                     // A OR B
        case 0x2: result = (a | nb) + cn; break;                    // A OR NOT B
        case 0x3: result = minusOne + cn; break;                    // -1 (all 1s)
        case 0x4: result = a + (a & nb) + cn; break;                // A plus A AND NOT B
        case 0x5: result = (a | b) + (a & nb) + cn; break;          // (A OR B) plus (A AND NOT B)
        case 0x6: result = a + nb + cn; break;                      // A minus B minus 1
        case 0x7: result = (a & nb) + minusOne + cn; break;         // A AND NOT B minus 1
        case 0x8: result = a + (a & b) + cn; break;                 // A plus A AND B
        case 0x9: result = a + b + cn; break;                       // A plus B
        case 0xA: result = (a | nb) + (a & b) + cn; break;          // (A OR NOT B) plus (A AND B)
        case 0xB: result = (a & b) + minusOne + cn; break;          // A AND B minus 1
        case 0xC: result = a + a + cn; break;                       // A plus A (shift left)
        case 0xD: result = (a | b) + a + cn; break;                 // (A OR B) plus A
        case 0xE: result = (a | nb) + a + cn; break;                // (A OR NOT B) plus A
        case 0xF: result = a + minusOne + cn; break;                // A minus 1
        default: result = 0;
      }
      f = result & 0xF;
      cout = result > 0xF ? 1 : 0;
    }

    // P and G for look-ahead carry, from the two terms the chip makes of each
    // bit for the function chosen, which are what its adder adds:
    //   one bit generates where  NOT (A + B.S0 + NOT B.S1)
    //   and passes a carry where NOT (A.B.S3 + A.NOT B.S2)
    // as the pins see it: with data read as it is here those are a carry
    // that cannot happen and one that is not made, the carries being low for
    // true, and a 74LS182 works from the pins either way. The mode does not
    // come into them.
    // G was never driven low, and P came from A AND B whatever the function:
    // a look-ahead unit fed by them worked out wrong carries.
    const all = (on: number) => (on ? 0xF : 0);
    const nb = ~b & 0xF;
    const generates = ~(a | (b & all(s & 1)) | (nb & all(s & 2))) & 0xF;
    const propagates = ~((a & b & all(s & 8)) | (a & nb & all(s & 4))) & 0xF;
    const group = groupCarry(generates, propagates);
    const p = group.propagate;
    const g = group.generate;

    // A=B output is high when all F outputs are high (result is 0xF)
    const aeb = f === 0xF;

    return [{
      ticks: 0,
      output: {
        F0: (f & 0x1) !== 0,
        F1: (f & 0x2) !== 0,
        F2: (f & 0x4) !== 0,
        F3: (f & 0x8) !== 0,
        Cn4: cout === 0,  // Active-low
        P: !p,            // Active-low
        G: !g,            // Active-low
        // Open collector, so that several can be wired together: it lets go
        // when F is all ones and pulls LOW otherwise. It was driven HIGH.
        AEB: aeb ? null : false,
      },
    }];
  },

  testCases: {
    truthTable: [
      // P and G, for the look-ahead unit: low when asserted, and the carry out is high where G is low, or P is and the carry in is high.
      { description: "A plus B, 15 + 0: the carry out is the carry in (P low, G high)", inputs: { M: false, S0: true, S1: false, S2: false, S3: true, A0: true, A1: true, A2: true, A3: true, B0: false, B1: false, B2: false, B3: false, Cn: true }, expectedOutputs: { P: false, G: true, Cn4: true } },
      { description: "A plus B, 0 + 0: no carry whatever comes in (G low)", inputs: { M: false, S0: true, S1: false, S2: false, S3: true, A0: false, A1: false, A2: false, A3: false, B0: false, B1: false, B2: false, B3: false, Cn: false }, expectedOutputs: { G: false, Cn4: true } },
      { description: "A plus B, 15 + 15: a carry whatever comes in (P and G high)", inputs: { M: false, S0: true, S1: false, S2: false, S3: true, A0: true, A1: true, A2: true, A3: true, B0: true, B1: true, B2: true, B3: true, Cn: true }, expectedOutputs: { P: true, G: true, Cn4: false } },
      // A=B is an open-collector output: it lets go when F is all ones and pulls low otherwise.
      { description: "A=B lets go when F is 1111 (A minus B minus 1, with A = B)", inputs: { M: false, S0: false, S1: true, S2: true, S3: false, A0: true, A1: false, A2: true, A3: false, B0: true, B1: false, B2: true, B3: false, Cn: true }, expectedOutputs: { F0: true, F1: true, F2: true, F3: true, AEB: null } },
      { description: "A=B pulls low when F is not 1111 (A minus B minus 1, with A = 5 and B = 3)", inputs: { M: false, S0: false, S1: true, S2: true, S3: false, A0: true, A1: false, A2: true, A3: false, B0: true, B1: true, B2: false, B3: false, Cn: true }, expectedOutputs: { F0: true, F1: false, F2: false, F3: false, AEB: false } },
      { description: "Logic mode: S=0xF outputs A (A=5)", inputs: { M: true, S0: true, S1: true, S2: true, S3: true, A0: true, A1: false, A2: true, A3: false, B0: false, B1: false, B2: false, B3: false, Cn: true }, expectedOutputs: { F0: true, F1: false, F2: true, F3: false } },
      { description: "Logic mode: S=0x6 XOR (A=5, B=3)", inputs: { M: true, S0: false, S1: true, S2: true, S3: false, A0: true, A1: false, A2: true, A3: false, B0: true, B1: true, B2: false, B3: false, Cn: true }, expectedOutputs: { F0: false, F1: true, F2: true, F3: false } },
      { description: "Arithmetic mode: S=0x9 A+B (5+3=8, Cn active-low)", inputs: { M: false, S0: true, S1: false, S2: false, S3: true, A0: true, A1: false, A2: true, A3: false, B0: true, B1: true, B2: false, B3: false, Cn: true }, expectedOutputs: { F0: false, F1: false, F2: false, F3: true } },
      // Every arithmetic row is a 4-bit addition, and Cn+4 (active-low) is its carry:
      // B-bar and 'minus 1' are 4-bit words, so a subtraction that does not borrow carries.
      { description: "Arithmetic S=0x6, A minus B (5-3, Cn=L): 2, and a carry because nothing was borrowed", inputs: { M: false, S0: false, S1: true, S2: true, S3: false, A0: true, A1: false, A2: true, A3: false, B0: true, B1: true, B2: false, B3: false, Cn: false }, expectedOutputs: { F0: false, F1: true, F2: false, F3: false, Cn4: false } },
      { description: "Arithmetic S=0x6, A minus B (3-5, Cn=L): 14 (-2), and no carry: a borrow", inputs: { M: false, S0: false, S1: true, S2: true, S3: false, A0: true, A1: true, A2: false, A3: false, B0: true, B1: false, B2: true, B3: false, Cn: false }, expectedOutputs: { F0: false, F1: true, F2: true, F3: true, Cn4: true } },
      { description: "Arithmetic S=0x6, A minus B minus 1 (5-3-1, Cn=H): 1, with a carry", inputs: { M: false, S0: false, S1: true, S2: true, S3: false, A0: true, A1: false, A2: true, A3: false, B0: true, B1: true, B2: false, B3: false, Cn: true }, expectedOutputs: { F0: true, F1: false, F2: false, F3: false, Cn4: false } },
      { description: "Arithmetic S=0x3, minus 1 plus the carry in (Cn=L): 0, with a carry", inputs: { M: false, S0: true, S1: true, S2: false, S3: false, A0: true, A1: false, A2: true, A3: false, B0: true, B1: true, B2: false, B3: false, Cn: false }, expectedOutputs: { F0: false, F1: false, F2: false, F3: false, Cn4: false } },
      { description: "Arithmetic S=0x3, minus 1 (Cn=H): 15, without one", inputs: { M: false, S0: true, S1: true, S2: false, S3: false, A0: true, A1: false, A2: true, A3: false, B0: true, B1: true, B2: false, B3: false, Cn: true }, expectedOutputs: { F0: true, F1: true, F2: true, F3: true, Cn4: true } },
      { description: "Arithmetic S=0xF, A minus 1 (5-1, Cn=H): 4, with a carry", inputs: { M: false, S0: true, S1: true, S2: true, S3: true, A0: true, A1: false, A2: true, A3: false, B0: false, B1: false, B2: false, B3: false, Cn: true }, expectedOutputs: { F0: false, F1: false, F2: true, F3: false, Cn4: false } },
      { description: "Arithmetic S=0xF, A minus 1 (0-1, Cn=H): 15, without one", inputs: { M: false, S0: true, S1: true, S2: true, S3: true, A0: false, A1: false, A2: false, A3: false, B0: false, B1: false, B2: false, B3: false, Cn: true }, expectedOutputs: { F0: true, F1: true, F2: true, F3: true, Cn4: true } },
      { description: "Arithmetic S=0x2, A OR NOT B (A=1, B=3, Cn=H): 13, a 4-bit word", inputs: { M: false, S0: false, S1: true, S2: false, S3: false, A0: true, A1: false, A2: false, A3: false, B0: true, B1: true, B2: false, B3: false, Cn: true }, expectedOutputs: { F0: true, F1: false, F2: true, F3: true, Cn4: true } },
    ],
  },

  showcaseSchematic: {
    title: "74LS181 Demo",
    description: "4-bit ALU. S selects function, M selects mode (logic/arithmetic).",
    width: 500,
    height: 500,
    schematic: {
      version: 1,
      nextDeviceId: 12,
      devices: [
        { id: "D0", type: "GND", x: 60, y: 210 },
        { id: "D1", type: "VCC", x: 60, y: 250 },
        { id: "D2", type: "DIP_SWITCH", x: 50, y: 80, config: { switchCount: 4 } },
        { id: "D3", type: "DIP_SWITCH", x: 360, y: 80, config: { switchCount: 4 } },
        { id: "D4", type: "DIP_SWITCH", x: 50, y: 160, config: { switchCount: 4 } },
        { id: "D5", type: "74LS181", x: 200, y: 200 },
        { id: "D6", type: "LED", x: 100, y: 290 },
        { id: "D7", type: "LED", x: 100, y: 330 },
        { id: "D8", type: "LED", x: 100, y: 370 },
        { id: "D9", type: "LED", x: 340, y: 370 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D5", pinName: "M" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D5", pinName: "Cn" } },
        { from: { deviceId: "D2", pinName: "Q0" }, to: { deviceId: "D5", pinName: "A0" } },
        { from: { deviceId: "D2", pinName: "Q1" }, to: { deviceId: "D5", pinName: "A1" } },
        { from: { deviceId: "D2", pinName: "Q2" }, to: { deviceId: "D5", pinName: "A2" } },
        { from: { deviceId: "D2", pinName: "Q3" }, to: { deviceId: "D5", pinName: "A3" } },
        { from: { deviceId: "D3", pinName: "Q0" }, to: { deviceId: "D5", pinName: "B0" } },
        { from: { deviceId: "D3", pinName: "Q1" }, to: { deviceId: "D5", pinName: "B1" } },
        { from: { deviceId: "D3", pinName: "Q2" }, to: { deviceId: "D5", pinName: "B2" } },
        { from: { deviceId: "D3", pinName: "Q3" }, to: { deviceId: "D5", pinName: "B3" } },
        { from: { deviceId: "D4", pinName: "Q0" }, to: { deviceId: "D5", pinName: "S0" } },
        { from: { deviceId: "D4", pinName: "Q1" }, to: { deviceId: "D5", pinName: "S1" } },
        { from: { deviceId: "D4", pinName: "Q2" }, to: { deviceId: "D5", pinName: "S2" } },
        { from: { deviceId: "D4", pinName: "Q3" }, to: { deviceId: "D5", pinName: "S3" } },
        { from: { deviceId: "D5", pinName: "F0" }, to: { deviceId: "D6", pinName: "IN" } },
        { from: { deviceId: "D5", pinName: "F1" }, to: { deviceId: "D7", pinName: "IN" } },
        { from: { deviceId: "D5", pinName: "F2" }, to: { deviceId: "D8", pinName: "IN" } },
        { from: { deviceId: "D5", pinName: "F3" }, to: { deviceId: "D9", pinName: "IN" } },
      ],
    },
  },
});
