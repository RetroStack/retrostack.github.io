"use client";

/**
 * 74LS242 - Quad Bus Transceiver with Inverting Outputs
 * 14-pin DIP package
 *
 * Pinout:
 * 1: GAB   14: VCC (not simulated)
 * 2: A1    13: GBA
 * 3: A2    12: B1
 * 4: A3    11: B2
 * 5: A4    10: B3
 * 6: NC     9: B4
 * 7: GND    8: NC
 *
 * GAB (active-low): Enable A->B transfer (inverted)
 * GBA (active-low): Enable B->A transfer (inverted)
 * Only one direction should be enabled at a time
 * Outputs are inverted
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
    { name: "GAB", slot: -3 },
    { name: "A1", slot: -2, kind: "bidirectional" },
    { name: "A2", slot: -1, kind: "bidirectional" },
    { name: "A3", slot: 0, kind: "bidirectional" },
    { name: "A4", slot: 1, kind: "bidirectional" },
  ],
  right: [
    { name: "GBA", slot: -3 },
    { name: "B1", slot: -2, kind: "bidirectional" },
    { name: "B2", slot: -1, kind: "bidirectional" },
    { name: "B3", slot: 0, kind: "bidirectional" },
    { name: "B4", slot: 1, kind: "bidirectional" },
  ],
};

function Component74LS242({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS242" sublabel="Inv Xcvr" />
  );
}

export const IC_74LS242_DEFINITION: DeviceDefinition = {
  displayName: "74LS242",
  description: "Quad Bus Transceiver Inverting (14-pin DIP)",
  isBasic: false,
  category: "74xx-buffers",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const gab = getSingleInput(context.input, "GAB");
    const gba = getSingleInput(context.input, "GBA");

    const output: Record<string, LogicValue> = {};

    // If both disabled, all outputs are high-Z
    if (gab !== false && gba !== false) {
      for (let i = 1; i <= 4; i++) {
        output[`A${i}`] = null;
        output[`B${i}`] = null;
      }
    } else if (gab === false && gba === false) {
      // Both enabled: undefined/conflict state - outputs undefined
      for (let i = 1; i <= 4; i++) {
        output[`A${i}`] = undefined;
        output[`B${i}`] = undefined;
      }
    } else if (gab === false) {
      // A -> B direction (inverted)
      for (let i = 1; i <= 4; i++) {
        const aVal = getSingleInput(context.input, `A${i}`);
        output[`B${i}`] = aVal === undefined ? undefined : !aVal; // Invert
        output[`A${i}`] = null; // A side is input
      }
    } else {
      // B -> A direction (inverted)
      for (let i = 1; i <= 4; i++) {
        const bVal = getSingleInput(context.input, `B${i}`);
        output[`A${i}`] = bVal === undefined ? undefined : !bVal; // Invert
        output[`B${i}`] = null; // B side is input
      }
    }

    return [{ ticks: 0, output }];
  },

  Component: Component74LS242,

  testCases: {
    truthTable: [
      { description: "GAB=L (A->B enabled): A1 inverted to B1", inputs: { GAB: false, GBA: true, A1: true }, expectedOutputs: { B1: false } },
      { description: "GAB=L (A->B enabled): A1=L inverted to B1=H", inputs: { GAB: false, GBA: true, A1: false }, expectedOutputs: { B1: true } },
      { description: "GBA=L (B->A enabled): B1 inverted to A1", inputs: { GAB: true, GBA: false, B1: true }, expectedOutputs: { A1: false } },
      { description: "Both disabled: outputs high-Z", inputs: { GAB: true, GBA: true, A1: true, B1: true }, expectedOutputs: { A1: null, B1: null } },
    ],
  },

  showcaseSchematic: {
    title: "74LS242 Demo",
    description: "Quad bus transceiver with inverting outputs. GAB/GBA control direction.",
    width: 400,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 7,
      devices: [
        { id: "D0", type: "GND", x: 80, y: 80 },
        { id: "D1", type: "VCC", x: 280, y: 80 },
        { id: "D2", type: "DIP_SWITCH", x: 50, y: 150, config: { switchCount: 4 } },
        { id: "D3", type: "74LS242", x: 180, y: 180 },
        { id: "D4", type: "LED", x: 320, y: 130 },
        { id: "D5", type: "LED", x: 320, y: 180 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "GAB" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "GBA" } },
        { from: { deviceId: "D2", pinName: "Q0" }, to: { deviceId: "D3", pinName: "A1" } },
        { from: { deviceId: "D2", pinName: "Q1" }, to: { deviceId: "D3", pinName: "A2" } },
        { from: { deviceId: "D3", pinName: "B1" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "B2" }, to: { deviceId: "D5", pinName: "IN" } },
      ],
    },
  },
};
