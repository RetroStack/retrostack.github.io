"use client";

/**
 * 74LS154 - 4-to-16 Line Decoder/Demultiplexer
 * 24-pin DIP package (real IC pinout)
 * Decodes 4-bit binary input to one of 16 outputs
 *
 * Pinout:
 * 1: Y0      24: VCC (not simulated)
 * 2: Y1      23: A
 * 3: Y2      22: B
 * 4: Y3      21: C
 * 5: Y4      20: D
 * 6: Y5      19: G2
 * 7: Y6      18: G1
 * 8: Y7      17: Y15
 * 9: Y8      16: Y14
 * 10: Y9     15: Y13
 * 11: Y10    14: Y12
 * 12: GND    13: Y11
 *
 * G1, G2 are active-low enables (both must be low for outputs to be active)
 * Outputs are active-low (selected output is LOW, others are HIGH)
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
  pinCount: 24,
  bodyWidth: 70,
  left: [
    { name: "Y0", slot: -5.5, kind: "output" },
    { name: "Y1", slot: -4.5, kind: "output" },
    { name: "Y2", slot: -3.5, kind: "output" },
    { name: "Y3", slot: -2.5, kind: "output" },
    { name: "Y4", slot: -1.5, kind: "output" },
    { name: "Y5", slot: -0.5, kind: "output" },
    { name: "Y6", slot: 0.5, kind: "output" },
    { name: "Y7", slot: 1.5, kind: "output" },
    { name: "Y8", slot: 2.5, kind: "output" },
    { name: "Y9", slot: 3.5, kind: "output" },
    { name: "Y10", slot: 4.5, kind: "output" },
  ],
  right: [
    { name: "A", slot: -5.5 },
    { name: "B", slot: -4.5 },
    { name: "C", slot: -3.5 },
    { name: "D", slot: -2.5 },
    { name: "G2", slot: -1.5 },
    { name: "G1", slot: -0.5 },
    { name: "Y15", slot: 0.5, kind: "output" },
    { name: "Y14", slot: 1.5, kind: "output" },
    { name: "Y13", slot: 2.5, kind: "output" },
    { name: "Y12", slot: 3.5, kind: "output" },
    { name: "Y11", slot: 4.5, kind: "output" },
  ],
};

function Component74LS154({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS154" sublabel="4-to-16 Dec" />
  );
}

export const IC_74LS154_DEFINITION: DeviceDefinition = {
  displayName: "74LS154",
  description: "4-to-16 Line Decoder/Demultiplexer (24-pin DIP)",
  isBasic: false,
  category: "74xx-encoders",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const g1 = getSingleInput(context.input, "G1");
    const g2 = getSingleInput(context.input, "G2");
    const a = getSingleInput(context.input, "A");
    const b = getSingleInput(context.input, "B");
    const c = getSingleInput(context.input, "C");
    const d = getSingleInput(context.input, "D");

    const output: Record<string, LogicValue> = {};

    // Check enable (both G1 and G2 must be low)
    const enabled = g1 === false && g2 === false;

    if (!enabled) {
      // All outputs high when disabled
      for (let i = 0; i < 16; i++) {
        output[`Y${i}`] = true;
      }
    } else if (a === undefined || b === undefined || c === undefined || d === undefined ||
               a === null || b === null || c === null || d === null) {
      // Undefined inputs
      for (let i = 0; i < 16; i++) {
        output[`Y${i}`] = undefined;
      }
    } else {
      // Decode address
      const addr = (d === true ? 8 : 0) | (c === true ? 4 : 0) | (b === true ? 2 : 0) | (a === true ? 1 : 0);

      // Set all outputs high except selected (active-low)
      for (let i = 0; i < 16; i++) {
        output[`Y${i}`] = i !== addr;
      }
    }

    return [{
      ticks: 0,
      output,
    }];
  },

  Component: Component74LS154,

  testCases: {
    truthTable: [
      { description: "Enabled, addr=0: Y0=L", inputs: { G1: false, G2: false, A: false, B: false, C: false, D: false }, expectedOutputs: { Y0: false, Y1: true, Y15: true } },
      { description: "Enabled, addr=10: Y10=L", inputs: { G1: false, G2: false, A: false, B: true, C: false, D: true }, expectedOutputs: { Y10: false, Y0: true, Y15: true } },
      { description: "Enabled, addr=15: Y15=L", inputs: { G1: false, G2: false, A: true, B: true, C: true, D: true }, expectedOutputs: { Y15: false, Y0: true, Y10: true } },
      { description: "Disabled (G1=H): all outputs HIGH", inputs: { G1: true, G2: false, A: false, B: false, C: false, D: false }, expectedOutputs: { Y0: true, Y1: true, Y15: true } },
    ],
  },

  showcaseSchematic: {
    title: "74LS154 Demo",
    description: "4-to-16 decoder. Both enables low, selected output goes LOW.",
    width: 450,
    height: 500,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "GND", x: 340, y: 160 },
        { id: "D1", type: "DIP_SWITCH", x: 340, y: 70, config: { switchCount: 4 } },
        { id: "D2", type: "74LS154", x: 200, y: 200 },
        { id: "D3", type: "LED", x: 100, y: 80 },
        { id: "D4", type: "LED", x: 100, y: 120 },
        { id: "D5", type: "LED", x: 100, y: 160 },
        { id: "D6", type: "LED", x: 100, y: 200 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "G1" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "G2" } },
        { from: { deviceId: "D1", pinName: "Q0" }, to: { deviceId: "D2", pinName: "A" } },
        { from: { deviceId: "D1", pinName: "Q1" }, to: { deviceId: "D2", pinName: "B" } },
        { from: { deviceId: "D1", pinName: "Q2" }, to: { deviceId: "D2", pinName: "C" } },
        { from: { deviceId: "D1", pinName: "Q3" }, to: { deviceId: "D2", pinName: "D" } },
        { from: { deviceId: "D2", pinName: "Y0" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "Y1" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "Y2" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "Y3" }, to: { deviceId: "D6", pinName: "IN" } },
      ],
    },
  },
};
