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

import type {
  DeviceContext,
  LogicValue,
  ComputeResults,
} from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps } from "@/tools/logic/lib/devices/index";
import { DipPackage } from "@/tools/logic/lib/devices/shared/DipPackage";
import { dipLayout, type DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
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

function Component74LS180({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS180" sublabel="Parity" />
  );
}

export const IC_74LS180_DEFINITION: DeviceDefinition = {
  displayName: "74LS180",
  description: "9-Bit Parity Generator/Checker (14-pin DIP)",
  isBasic: false,
  category: "74xx-arithmetic",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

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

    // Truth table based on EVEN and ODD control inputs
    // EVEN=L, ODD=L: SOUT=L, EOUT=L
    // EVEN=H, ODD=L: SOUT=sum mod 2, EOUT=complement
    // EVEN=L, ODD=H: SOUT=complement, EOUT=sum mod 2
    // EVEN=H, ODD=H: SOUT=H, EOUT=H

    const sumOdd = (count % 2) === 1;

    if (even === false && odd === false) {
      sout = false;
      eout = false;
    } else if (even === true && odd === false) {
      sout = sumOdd;
      eout = !sumOdd;
    } else if (even === false && odd === true) {
      sout = !sumOdd;
      eout = sumOdd;
    } else {
      sout = true;
      eout = true;
    }

    return [{ ticks: 0, output: { SOUT: sout, EOUT: eout } }];
  },

  Component: Component74LS180,

  testCases: {
    truthTable: [
      { description: "EVEN=L, ODD=L: Both outputs low", inputs: { EVEN: false, ODD: false, A: true, B: false }, expectedOutputs: { SOUT: false, EOUT: false } },
      { description: "EVEN=H, ODD=H: Both outputs high", inputs: { EVEN: true, ODD: true, A: true, B: false }, expectedOutputs: { SOUT: true, EOUT: true } },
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
};
