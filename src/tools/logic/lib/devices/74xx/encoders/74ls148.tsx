"use client";

/**
 * 74LS148 - 8-to-3 Priority Encoder
 * 16-pin DIP package (real IC pinout)
 * Encodes highest-priority active input to 3-bit binary
 *
 * Pinout:
 * 1: I4      16: VCC (not simulated)
 * 2: I5      15: EO
 * 3: I6      14: GS
 * 4: I7      13: I3
 * 5: EI      12: I2
 * 6: A2      11: I1
 * 7: A1      10: I0
 * 8: GND      9: A0
 *
 * EI = Enable input (active-low)
 * I0-I7 = Data inputs (active-low, I7 has highest priority)
 * A0-A2 = Binary address outputs (active-low)
 * GS = Group signal output (active-low when any input active)
 * EO = Enable output (active-low for cascading)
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
    { name: "EI", slot: 0.5 },
    { name: "A2", slot: 1.5, kind: "output" },
    { name: "A1", slot: 2.5, kind: "output" },
  ],
  right: [
    { name: "EO", slot: -3.5, kind: "output" },
    { name: "GS", slot: -2.5, kind: "output" },
    { name: "I3", slot: -1.5 },
    { name: "I2", slot: -0.5 },
    { name: "I1", slot: 0.5 },
    { name: "I0", slot: 1.5 },
    { name: "A0", slot: 2.5, kind: "output" },
  ],
};

function Component74LS148({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS148" sublabel="8-to-3 Enc" />
  );
}

export const IC_74LS148_DEFINITION: DeviceDefinition = {
  displayName: "74LS148",
  description: "8-to-3 Priority Encoder (16-pin DIP)",
  isBasic: false,
  category: "74xx-encoders",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const ei = getSingleInput(context.input, "EI");

    // Default outputs (all high when disabled)
    let a0: LogicValue = true;
    let a1: LogicValue = true;
    let a2: LogicValue = true;
    let gs: LogicValue = true;
    let eo: LogicValue = true;

    // EI must be low for the encoder to operate
    if (ei === false) {
      // Read all inputs (active-low)
      const inputs: boolean[] = [];
      for (let i = 0; i < 8; i++) {
        inputs[i] = getSingleInput(context.input, `I${i}`) === false;
      }

      // Find highest priority active input
      let highestActive = -1;
      for (let i = 7; i >= 0; i--) {
        if (inputs[i]) {
          highestActive = i;
          break;
        }
      }

      if (highestActive >= 0) {
        // At least one input is active
        gs = false; // Group signal active
        eo = true;  // Enable output inactive

        // Output inverted binary code of highest priority input
        a0 = (highestActive & 0x01) === 0;
        a1 = (highestActive & 0x02) === 0;
        a2 = (highestActive & 0x04) === 0;
      } else {
        // No inputs active
        gs = true;  // Group signal inactive
        eo = false; // Enable output active (for cascading)
        a0 = true;
        a1 = true;
        a2 = true;
      }
    }

    return [{
      ticks: 0,
      output: {
        A0: a0,
        A1: a1,
        A2: a2,
        GS: gs,
        EO: eo,
      },
    }];
  },

  Component: Component74LS148,

  testCases: {
    truthTable: [
      { description: "I7 active (highest priority): outputs 000 (inverted)", inputs: { EI: false, I0: true, I1: true, I2: true, I3: true, I4: true, I5: true, I6: true, I7: false }, expectedOutputs: { A0: true, A1: true, A2: true, GS: false } },
      { description: "I3 active: outputs 100 (inverted=011)", inputs: { EI: false, I0: true, I1: true, I2: true, I3: false, I4: true, I5: true, I6: true, I7: true }, expectedOutputs: { A0: false, A1: false, A2: true, GS: false } },
      { description: "No inputs active: all outputs high, EO low", inputs: { EI: false, I0: true, I1: true, I2: true, I3: true, I4: true, I5: true, I6: true, I7: true }, expectedOutputs: { A0: true, A1: true, A2: true, GS: true, EO: false } },
      { description: "EI high: device disabled", inputs: { EI: true, I0: false, I1: false, I2: false, I3: false, I4: false, I5: false, I6: false, I7: false }, expectedOutputs: { A0: true, A1: true, A2: true, GS: true, EO: true } },
    ],
  },

  showcaseSchematic: {
    title: "74LS148 Demo",
    description: "8-to-3 priority encoder. Highest active input encoded to binary.",
    width: 400,
    height: 380,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "GND", x: 60, y: 200 },
        { id: "D1", type: "DIP_SWITCH", x: 320, y: 170, config: { switchCount: 4 } },
        { id: "D2", type: "74LS148", x: 180, y: 180 },
        { id: "D3", type: "LED", x: 80, y: 250 },
        { id: "D4", type: "LED", x: 80, y: 290 },
        { id: "D5", type: "LED", x: 340, y: 120 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "EI" } },
        { from: { deviceId: "D1", pinName: "Q0" }, to: { deviceId: "D2", pinName: "I0" } },
        { from: { deviceId: "D1", pinName: "Q1" }, to: { deviceId: "D2", pinName: "I1" } },
        { from: { deviceId: "D1", pinName: "Q2" }, to: { deviceId: "D2", pinName: "I2" } },
        { from: { deviceId: "D1", pinName: "Q3" }, to: { deviceId: "D2", pinName: "I3" } },
        { from: { deviceId: "D2", pinName: "A1" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "A2" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "GS" }, to: { deviceId: "D5", pinName: "IN" } },
      ],
    },
  },
};
