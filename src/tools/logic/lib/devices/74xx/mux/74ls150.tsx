"use client";

/**
 * 74LS150 - 16-to-1 Data Selector/Multiplexer
 * 24-pin DIP package (real IC pinout)
 *
 * Pinout:
 * 1: E7      24: VCC (not simulated)
 * 2: E6      23: E8
 * 3: E5      22: E9
 * 4: E4      21: E10
 * 5: E3      20: E11
 * 6: E2      19: E12
 * 7: E1      18: E13
 * 8: E0      17: E14
 * 9: G       16: E15
 * 10: W      15: A
 * 11: D      14: B
 * 12: GND    13: C
 *
 * A,B,C,D = Select inputs (A=LSB, D=MSB)
 * G = Strobe/Enable (active-low)
 * W = Output (active-low, inverted)
 * E0-E15 = Data inputs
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
    { name: "E7", slot: -5.5 },
    { name: "E6", slot: -4.5 },
    { name: "E5", slot: -3.5 },
    { name: "E4", slot: -2.5 },
    { name: "E3", slot: -1.5 },
    { name: "E2", slot: -0.5 },
    { name: "E1", slot: 0.5 },
    { name: "E0", slot: 1.5 },
    { name: "G", slot: 2.5 },
    { name: "W", slot: 3.5, kind: "output" },
    { name: "D", slot: 4.5 },
  ],
  right: [
    { name: "E8", slot: -5.5 },
    { name: "E9", slot: -4.5 },
    { name: "E10", slot: -3.5 },
    { name: "E11", slot: -2.5 },
    { name: "E12", slot: -1.5 },
    { name: "E13", slot: -0.5 },
    { name: "E14", slot: 0.5 },
    { name: "E15", slot: 1.5 },
    { name: "A", slot: 2.5 },
    { name: "B", slot: 3.5 },
    { name: "C", slot: 4.5 },
  ],
};

function Component74LS150({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS150" sublabel="16-to-1 Mux" />
  );
}

export const IC_74LS150_DEFINITION: DeviceDefinition = {
  displayName: "74LS150",
  description: "16-to-1 Data Selector/Multiplexer (24-pin DIP)",
  isBasic: false,
  category: "74xx-mux",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const g = getSingleInput(context.input, "G");

    if (g === true) {
      // Disabled - output is HIGH (W is inverted)
      return [{ ticks: 0, output: { W: true } }];
    }

    // Calculate address
    const a = getSingleInput(context.input, "A");
    const b = getSingleInput(context.input, "B");
    const c = getSingleInput(context.input, "C");
    const d = getSingleInput(context.input, "D");

    const addr = (d === true ? 8 : 0) | (c === true ? 4 : 0) | (b === true ? 2 : 0) | (a === true ? 1 : 0);

    // Select input and invert for output
    const selected = getSingleInput(context.input, `E${addr}`);
    const w = selected !== true; // Inverted output

    return [{ ticks: 0, output: { W: w } }];
  },

  Component: Component74LS150,

  testCases: {
    truthTable: [
      { description: "Select E0 (addr=0), E0=H: W=L (inverted)", inputs: { G: false, A: false, B: false, C: false, D: false, E0: true }, expectedOutputs: { W: false } },
      { description: "Select E0 (addr=0), E0=L: W=H (inverted)", inputs: { G: false, A: false, B: false, C: false, D: false, E0: false }, expectedOutputs: { W: true } },
      { description: "Select E10 (addr=10)", inputs: { G: false, A: false, B: true, C: false, D: true, E10: true }, expectedOutputs: { W: false } },
      { description: "Disabled (G=H): W=H", inputs: { G: true, A: false, B: false, C: false, D: false, E0: true }, expectedOutputs: { W: true } },
    ],
  },

  showcaseSchematic: {
    title: "74LS150 Demo",
    description: "16-to-1 mux. ABCD select E0-E15, W is inverted output.",
    width: 500,
    height: 450,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "GND", x: 60, y: 220 },
        { id: "D1", type: "DIP_SWITCH", x: 50, y: 100, config: { switchCount: 4 } },
        { id: "D2", type: "DIP_SWITCH", x: 380, y: 300, config: { switchCount: 4 } },
        { id: "D3", type: "74LS150", x: 220, y: 200 },
        { id: "D4", type: "LED", x: 100, y: 280 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "G" } },
        { from: { deviceId: "D1", pinName: "Q0" }, to: { deviceId: "D3", pinName: "E0" } },
        { from: { deviceId: "D1", pinName: "Q1" }, to: { deviceId: "D3", pinName: "E1" } },
        { from: { deviceId: "D1", pinName: "Q2" }, to: { deviceId: "D3", pinName: "E2" } },
        { from: { deviceId: "D1", pinName: "Q3" }, to: { deviceId: "D3", pinName: "E3" } },
        { from: { deviceId: "D2", pinName: "Q0" }, to: { deviceId: "D3", pinName: "A" } },
        { from: { deviceId: "D2", pinName: "Q1" }, to: { deviceId: "D3", pinName: "B" } },
        { from: { deviceId: "D2", pinName: "Q2" }, to: { deviceId: "D3", pinName: "C" } },
        { from: { deviceId: "D2", pinName: "Q3" }, to: { deviceId: "D3", pinName: "D" } },
        { from: { deviceId: "D3", pinName: "W" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
};
