"use client";

/**
 * 74LS147 - 10-to-4 Line Priority Encoder
 * 16-pin DIP package (real IC pinout)
 * Encodes decimal (1-9) to BCD with priority
 *
 * Pinout:
 * 1: I4     16: VCC (not simulated)
 * 2: I5     15: NC
 * 3: I6     14: D (output)
 * 4: I7     13: I3
 * 5: I8     12: I2
 * 6: A      11: I1
 * 7: B      10: I9
 * 8: GND     9: C
 *
 * I1-I9 = Decimal inputs (active-low)
 * A, B, C, D = BCD outputs (active-low)
 * I9 has highest priority, I1 has lowest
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
  pinCount: 16,
  left: [
    { name: "I4", slot: -3.5 },
    { name: "I5", slot: -2.5 },
    { name: "I6", slot: -1.5 },
    { name: "I7", slot: -0.5 },
    { name: "I8", slot: 0.5 },
    { name: "A", slot: 1.5, kind: "output" },
    { name: "B", slot: 2.5, kind: "output" },
  ],
  right: [
    { name: "D", slot: -2.5, kind: "output" },
    { name: "I3", slot: -1.5 },
    { name: "I2", slot: -0.5 },
    { name: "I1", slot: 0.5 },
    { name: "I9", slot: 1.5 },
    { name: "C", slot: 2.5, kind: "output" },
  ],
};

function Component74LS147({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS147" sublabel="10-to-4 Enc" />
  );
}

export const IC_74LS147_DEFINITION: DeviceDefinition = {
  displayName: "74LS147",
  description: "10-to-4 Line Priority Encoder (16-pin DIP)",
  isBasic: false,
  category: "74xx-encoders",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    // Read all inputs (active-low)
    const inputs: boolean[] = [];
    for (let i = 1; i <= 9; i++) {
      inputs[i] = getSingleInput(context.input, `I${i}`) === false;
    }

    // Find highest priority active input (9 is highest)
    let highestActive = 0; // 0 means no input active
    for (let i = 9; i >= 1; i--) {
      if (inputs[i]) {
        highestActive = i;
        break;
      }
    }

    // Output is inverted BCD (active-low)
    // When no input is active, output is 1111 (all high)
    let a: LogicValue = true;
    let b: LogicValue = true;
    let c: LogicValue = true;
    let d: LogicValue = true;

    if (highestActive > 0) {
      // Invert the BCD value for active-low output
      a = (highestActive & 0x01) === 0;
      b = (highestActive & 0x02) === 0;
      c = (highestActive & 0x04) === 0;
      d = (highestActive & 0x08) === 0;
    }

    return [{
      ticks: 0,
      output: { A: a, B: b, C: c, D: d },
    }];
  },

  Component: Component74LS147,

  testCases: {
    truthTable: [
      { description: "No input active: all outputs HIGH", inputs: { I1: true, I2: true, I3: true, I4: true, I5: true, I6: true, I7: true, I8: true, I9: true }, expectedOutputs: { A: true, B: true, C: true, D: true } },
      { description: "I1 active (L): BCD 1 inverted output", inputs: { I1: false, I2: true, I3: true, I4: true, I5: true, I6: true, I7: true, I8: true, I9: true }, expectedOutputs: { A: false, B: true, C: true, D: true } },
      { description: "I9 active (L): BCD 9 inverted output (highest priority)", inputs: { I1: false, I2: false, I3: false, I4: false, I5: false, I6: false, I7: false, I8: false, I9: false }, expectedOutputs: { A: false, B: true, C: true, D: false } },
      { description: "I5 active (L): BCD 5 inverted output", inputs: { I1: true, I2: true, I3: true, I4: true, I5: false, I6: true, I7: true, I8: true, I9: true }, expectedOutputs: { A: false, B: true, C: false, D: true } },
    ],
  },

  showcaseSchematic: {
    title: "74LS147 Demo",
    description: "10-to-4 priority encoder. Encodes decimal (1-9) to BCD.",
    width: 400,
    height: 380,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 50, y: 120, config: { switchCount: 4 } },
        { id: "D1", type: "74LS147", x: 180, y: 180 },
        { id: "D2", type: "LED", x: 80, y: 230 },
        { id: "D3", type: "LED", x: 80, y: 270 },
        { id: "D4", type: "LED", x: 340, y: 110 },
        { id: "D5", type: "LED", x: 340, y: 280 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "Q0" }, to: { deviceId: "D1", pinName: "I1" } },
        { from: { deviceId: "D0", pinName: "Q1" }, to: { deviceId: "D1", pinName: "I2" } },
        { from: { deviceId: "D0", pinName: "Q2" }, to: { deviceId: "D1", pinName: "I3" } },
        { from: { deviceId: "D0", pinName: "Q3" }, to: { deviceId: "D1", pinName: "I4" } },
        { from: { deviceId: "D1", pinName: "A" }, to: { deviceId: "D2", pinName: "IN" } },
        { from: { deviceId: "D1", pinName: "B" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D1", pinName: "C" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D1", pinName: "D" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
};
