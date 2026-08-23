"use client";

/**
 * 74LS245 - Octal Bus Transceiver with Tri-State Outputs
 * 20-pin DIP package (real IC pinout)
 * Bidirectional buffer with direction control
 *
 * Pinout:
 * 1: DIR    20: VCC (not simulated)
 * 2: A1     19: OE
 * 3: A2     18: B1
 * 4: A3     17: B2
 * 5: A4     16: B3
 * 6: A5     15: B4
 * 7: A6     14: B5
 * 8: A7     13: B6
 * 9: A8     12: B7
 * 10: GND   11: B8
 *
 * DIR=H: A -> B direction
 * DIR=L: B -> A direction
 * OE is active-low enable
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
  pinCount: 20,
  left: [
    { name: "DIR", slot: -4.5 },
    { name: "A1", slot: -3.5, kind: "bidirectional" },
    { name: "A2", slot: -2.5, kind: "bidirectional" },
    { name: "A3", slot: -1.5, kind: "bidirectional" },
    { name: "A4", slot: -0.5, kind: "bidirectional" },
    { name: "A5", slot: 0.5, kind: "bidirectional" },
    { name: "A6", slot: 1.5, kind: "bidirectional" },
    { name: "A7", slot: 2.5, kind: "bidirectional" },
    { name: "A8", slot: 3.5, kind: "bidirectional" },
  ],
  right: [
    { name: "OE", slot: -4.5 },
    { name: "B1", slot: -3.5, kind: "bidirectional" },
    { name: "B2", slot: -2.5, kind: "bidirectional" },
    { name: "B3", slot: -1.5, kind: "bidirectional" },
    { name: "B4", slot: -0.5, kind: "bidirectional" },
    { name: "B5", slot: 0.5, kind: "bidirectional" },
    { name: "B6", slot: 1.5, kind: "bidirectional" },
    { name: "B7", slot: 2.5, kind: "bidirectional" },
    { name: "B8", slot: 3.5, kind: "bidirectional" },
  ],
};

function Component74LS245({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS245" sublabel="Bus Xcvr" />
  );
}

export const IC_74LS245_DEFINITION: DeviceDefinition = {
  displayName: "74LS245",
  description: "Octal Bus Transceiver with Tri-State (20-pin DIP)",
  isBasic: false,
  category: "74xx-buffers",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const dir = getSingleInput(context.input, "DIR");
    const oe = getSingleInput(context.input, "OE");

    const output: Record<string, LogicValue> = {};

    // If OE is high, all outputs are high-Z
    if (oe === true) {
      for (let i = 1; i <= 8; i++) {
        output[`A${i}`] = null;
        output[`B${i}`] = null;
      }
    } else if (dir === true) {
      // A -> B direction
      for (let i = 1; i <= 8; i++) {
        output[`B${i}`] = getSingleInput(context.input, `A${i}`);
        output[`A${i}`] = null; // A side is input, not driven
      }
    } else {
      // B -> A direction
      for (let i = 1; i <= 8; i++) {
        output[`A${i}`] = getSingleInput(context.input, `B${i}`);
        output[`B${i}`] = null; // B side is input, not driven
      }
    }

    return [{ ticks: 0, output }];
  },

  Component: Component74LS245,

  testCases: {
    truthTable: [
      { description: "DIR=H, OE=L: A->B direction", inputs: { DIR: true, OE: false, A1: true, A2: false }, expectedOutputs: { B1: true, B2: false, A1: null, A2: null } },
      { description: "DIR=L, OE=L: B->A direction", inputs: { DIR: false, OE: false, B1: false, B2: true }, expectedOutputs: { A1: false, A2: true, B1: null, B2: null } },
      { description: "OE=H: All outputs high-Z", inputs: { DIR: true, OE: true, A1: true, B1: true }, expectedOutputs: { A1: null, A2: null, B1: null, B2: null } },
    ],
  },

  showcaseSchematic: {
    title: "74LS245 Demo",
    description: "Bidirectional bus transceiver. DIR controls direction (H=A->B).",
    width: 450,
    height: 450,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "GND", x: 330, y: 60 },
        { id: "D1", type: "PUSH_BUTTON", x: 60, y: 60 },
        { id: "D2", type: "DIP_SWITCH", x: 50, y: 170, config: { switchCount: 4 } },
        { id: "D3", type: "74LS245", x: 200, y: 200 },
        { id: "D4", type: "LED", x: 340, y: 130 },
        { id: "D5", type: "LED", x: 340, y: 175 },
        { id: "D6", type: "LED", x: 340, y: 220 },
        { id: "D7", type: "LED", x: 340, y: 265 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "OE" } },
        { from: { deviceId: "D1", pinName: "B" }, to: { deviceId: "D3", pinName: "DIR" } },
        { from: { deviceId: "D2", pinName: "Q0" }, to: { deviceId: "D3", pinName: "A1" } },
        { from: { deviceId: "D2", pinName: "Q1" }, to: { deviceId: "D3", pinName: "A2" } },
        { from: { deviceId: "D2", pinName: "Q2" }, to: { deviceId: "D3", pinName: "A3" } },
        { from: { deviceId: "D2", pinName: "Q3" }, to: { deviceId: "D3", pinName: "A4" } },
        { from: { deviceId: "D3", pinName: "B1" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "B2" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "B3" }, to: { deviceId: "D6", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "B4" }, to: { deviceId: "D7", pinName: "IN" } },
      ],
    },
  },
};
