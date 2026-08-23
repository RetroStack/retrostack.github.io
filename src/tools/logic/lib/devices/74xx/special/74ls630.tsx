"use client";

/**
 * 74LS630 - 16-Bit Error Detection and Correction
 * 20-pin DIP package (simplified - actual chip is larger)
 *
 * Pinout (simplified):
 * 1: D0       20: VCC (not simulated)
 * 2: D1       19: D15
 * 3: D2       18: D14
 * 4: D3       17: D13
 * 5: D4       16: D12
 * 6: D5       15: D11
 * 7: D6       14: D10
 * 8: D7       13: D9
 * 9: D8       12: SER/DBE
 * 10: GND     11: S
 *
 * S = Syndrome output (error detected)
 * SER = Single Error / DBE = Double Bit Error
 *
 * Simplified implementation: Computes parity for error detection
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
  bodyWidth: 70,
  left: [
    { name: "D0", slot: -4.5 },
    { name: "D1", slot: -3.5 },
    { name: "D2", slot: -2.5 },
    { name: "D3", slot: -1.5 },
    { name: "D4", slot: -0.5 },
    { name: "D5", slot: 0.5 },
    { name: "D6", slot: 1.5 },
    { name: "D7", slot: 2.5 },
    { name: "D8", slot: 3.5 },
  ],
  right: [
    { name: "D15", slot: -4.5 },
    { name: "D14", slot: -3.5 },
    { name: "D13", slot: -2.5 },
    { name: "D12", slot: -1.5 },
    { name: "D11", slot: -0.5 },
    { name: "D10", slot: 0.5 },
    { name: "D9", slot: 1.5 },
    { name: "SER", slot: 2.5, kind: "output" },
    { name: "S", slot: 3.5, kind: "output" },
  ],
};

function Component74LS630({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS630" sublabel="16-bit ECC" />
  );
}

export const IC_74LS630_DEFINITION: DeviceDefinition = {
  displayName: "74LS630",
  description: "16-Bit Error Detection and Correction (20-pin DIP)",
  isBasic: false,
  category: "74xx-special",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    // Read all 16 data bits
    const bits = [];
    for (let i = 0; i < 16; i++) {
      bits.push(getSingleInput(context.input, `D${i}`) === true ? 1 : 0);
    }

    // Simplified ECC: count 1s for parity-based detection
    let ones = 0;
    for (const bit of bits) {
      ones += bit;
    }

    // S = syndrome (any error detected) - simplified as odd parity
    const s = ones % 2 === 1;

    // SER = single error (simplified: S indicates single bit error for now)
    // In real ECC, this would distinguish single from double errors
    const ser = s;

    return [{
      ticks: 0,
      output: {
        S: s,
        SER: ser,
      },
    }];
  },

  Component: Component74LS630,

  testCases: {
    truthTable: [
      { description: "Even number of 1s: S=L (no error)", inputs: { D0: true, D1: true, D2: false, D3: false }, expectedOutputs: { S: false, SER: false } },
      { description: "Odd number of 1s: S=H (error detected)", inputs: { D0: true, D1: false, D2: false, D3: false }, expectedOutputs: { S: true, SER: true } },
      { description: "All inputs low: S=L (no error)", inputs: { D0: false, D1: false, D2: false, D3: false }, expectedOutputs: { S: false, SER: false } },
    ],
  },

  showcaseSchematic: {
    title: "74LS630 Demo",
    description: "16-bit error detection and correction circuit.",
    width: 400,
    height: 380,
    schematic: {
      version: 1,
      nextDeviceId: 5,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 80 },
        { id: "D1", type: "GND", x: 60, y: 180 },
        { id: "D2", type: "74LS630", x: 180, y: 180 },
        { id: "D3", type: "LED", x: 320, y: 240 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "D0" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "D1" } },
        { from: { deviceId: "D2", pinName: "S" }, to: { deviceId: "D3", pinName: "IN" } },
      ],
    },
  },
};
