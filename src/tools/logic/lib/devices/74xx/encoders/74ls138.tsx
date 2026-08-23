"use client";

/**
 * 74LS138 - 3-to-8 Line Decoder/Demultiplexer
 * 16-pin DIP package (real IC pinout)
 * Active-low outputs with enable inputs
 *
 * Pinout:
 * 1: A      16: VCC (not simulated)
 * 2: B      15: Y0 (active low)
 * 3: C      14: Y1
 * 4: G2A    13: Y2
 * 5: G2B    12: Y3
 * 6: G1     11: Y4
 * 7: Y7     10: Y5
 * 8: GND     9: Y6
 *
 * Enable: G1=H, G2A=L, G2B=L -> outputs active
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
    { name: "A", slot: -3.5 },
    { name: "B", slot: -2.5 },
    { name: "C", slot: -1.5 },
    { name: "G2A", slot: -0.5 },
    { name: "G2B", slot: 0.5 },
    { name: "G1", slot: 1.5 },
    { name: "Y7", slot: 2.5, kind: "output" },
  ],
  right: [
    { name: "Y0", slot: -3.5, kind: "output" },
    { name: "Y1", slot: -2.5, kind: "output" },
    { name: "Y2", slot: -1.5, kind: "output" },
    { name: "Y3", slot: -0.5, kind: "output" },
    { name: "Y4", slot: 0.5, kind: "output" },
    { name: "Y5", slot: 1.5, kind: "output" },
    { name: "Y6", slot: 2.5, kind: "output" },
  ],
};

function Component74LS138({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS138" sublabel="3-to-8 DEC" />
  );
}

export const IC_74LS138_DEFINITION: DeviceDefinition = {
  displayName: "74LS138",
  description: "3-to-8 Decoder/Demultiplexer (16-pin DIP)",
  isBasic: false,
  category: "74xx-encoders",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const a = getSingleInput(context.input, "A");
    const b = getSingleInput(context.input, "B");
    const c = getSingleInput(context.input, "C");
    const g1 = getSingleInput(context.input, "G1");
    const g2a = getSingleInput(context.input, "G2A");
    const g2b = getSingleInput(context.input, "G2B");

    // Check enable: G1=H, G2A=L, G2B=L
    const enabled = g1 === true && g2a === false && g2b === false;

    // Calculate address
    const addr = ((c === true ? 1 : 0) << 2) | ((b === true ? 1 : 0) << 1) | (a === true ? 1 : 0);

    // Output: active-low, so selected output is LOW, others HIGH
    const output: Record<string, LogicValue> = {};
    for (let i = 0; i < 8; i++) {
      if (!enabled) {
        output[`Y${i}`] = true; // All high when disabled
      } else if (a === undefined || b === undefined || c === undefined) {
        output[`Y${i}`] = undefined; // Conflict if address undefined
      } else {
        output[`Y${i}`] = i !== addr; // Active low: selected = false, others = true
      }
    }

    return [{ ticks: 0, output }];
  },

  Component: Component74LS138,

  testCases: {
    truthTable: [
      {
        description: "Select Y0 (addr=0, enabled)",
        inputs: { A: false, B: false, C: false, G1: true, G2A: false, G2B: false },
        expectedOutputs: { Y0: false, Y1: true, Y2: true, Y3: true, Y4: true, Y5: true, Y6: true, Y7: true },
      },
      {
        description: "Select Y5 (addr=5, enabled)",
        inputs: { A: true, B: false, C: true, G1: true, G2A: false, G2B: false },
        expectedOutputs: { Y0: true, Y1: true, Y2: true, Y3: true, Y4: true, Y5: false, Y6: true, Y7: true },
      },
      {
        description: "Disabled (G1=L): all outputs high",
        inputs: { A: false, B: false, C: false, G1: false, G2A: false, G2B: false },
        expectedOutputs: { Y0: true, Y1: true, Y2: true, Y3: true, Y4: true, Y5: true, Y6: true, Y7: true },
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS138 Demo",
    description: "3-to-8 decoder with active-low outputs. Enable with G1=H, G2A=G2B=L.",
    width: 450,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 7,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 50, y: 120, config: { switchCount: 3 } },
        { id: "D1", type: "VCC", x: 80, y: 180 },
        { id: "D2", type: "GND", x: 80, y: 220 },
        { id: "D3", type: "74LS138", x: 180, y: 180 },
        { id: "D4", type: "LED", x: 320, y: 120 },
        { id: "D5", type: "LED", x: 320, y: 160 },
        { id: "D6", type: "LED", x: 320, y: 200 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "Q0" }, to: { deviceId: "D3", pinName: "A" } },
        { from: { deviceId: "D0", pinName: "Q1" }, to: { deviceId: "D3", pinName: "B" } },
        { from: { deviceId: "D0", pinName: "Q2" }, to: { deviceId: "D3", pinName: "C" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "G1" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D3", pinName: "G2A" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D3", pinName: "G2B" } },
        { from: { deviceId: "D3", pinName: "Y0" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "Y1" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "Y2" }, to: { deviceId: "D6", pinName: "IN" } },
      ],
    },
  },
};
