"use client";

/**
 * 74LS182 - Look-Ahead Carry Generator
 * 16-pin DIP package (real IC pinout)
 * Generates carry for 4-bit groups for fast addition
 *
 * Pinout:
 * 1: G1     16: VCC (not simulated)
 * 2: P1     15: P
 * 3: G0     14: G
 * 4: P0     13: CY+Z (Cn+z)
 * 5: G3     12: CY+Y (Cn+y)
 * 6: P3     11: CY+X (Cn+x)
 * 7: G2     10: P2
 * 8: GND     9: CN
 *
 * P0-P3 = Propagate inputs from ALU/adder groups
 * G0-G3 = Generate inputs from ALU/adder groups
 * CN = Carry input
 * CY+X, CY+Y, CY+Z = Carry outputs for groups
 * P = Group propagate output
 * G = Group generate output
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
    { name: "G1", slot: -3.5 },
    { name: "P1", slot: -2.5 },
    { name: "G0", slot: -1.5 },
    { name: "P0", slot: -0.5 },
    { name: "G3", slot: 0.5 },
    { name: "P3", slot: 1.5 },
    { name: "G2", slot: 2.5 },
  ],
  right: [
    { name: "P", slot: -3.5, kind: "output" },
    { name: "G", slot: -2.5, kind: "output" },
    { name: "CZ", slot: -1.5, kind: "output" },
    { name: "CY", slot: -0.5, kind: "output" },
    { name: "CX", slot: 0.5, kind: "output" },
    { name: "P2", slot: 1.5 },
    { name: "CN", slot: 2.5 },
  ],
};

function Component74LS182({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS182" sublabel="CLA Gen" />
  );
}

export const IC_74LS182_DEFINITION: DeviceDefinition = {
  displayName: "74LS182",
  description: "Look-Ahead Carry Generator (16-pin DIP)",
  isBasic: false,
  category: "74xx-arithmetic",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    // Get inputs (active-low in 74LS182)
    const p0 = getSingleInput(context.input, "P0") === false;
    const p1 = getSingleInput(context.input, "P1") === false;
    const p2 = getSingleInput(context.input, "P2") === false;
    const p3 = getSingleInput(context.input, "P3") === false;
    const g0 = getSingleInput(context.input, "G0") === false;
    const g1 = getSingleInput(context.input, "G1") === false;
    const g2 = getSingleInput(context.input, "G2") === false;
    const g3 = getSingleInput(context.input, "G3") === false;
    const cn = getSingleInput(context.input, "CN") === false;

    // Carry look-ahead equations (active-low outputs)
    // CX = G0 + P0*CN
    const cx = g0 || (p0 && cn);

    // CY = G1 + P1*G0 + P1*P0*CN
    const cy = g1 || (p1 && g0) || (p1 && p0 && cn);

    // CZ = G2 + P2*G1 + P2*P1*G0 + P2*P1*P0*CN
    const cz = g2 || (p2 && g1) || (p2 && p1 && g0) || (p2 && p1 && p0 && cn);

    // Group propagate: P = P0*P1*P2*P3
    const groupP = p0 && p1 && p2 && p3;

    // Group generate: G = G3 + P3*G2 + P3*P2*G1 + P3*P2*P1*G0
    const groupG = g3 || (p3 && g2) || (p3 && p2 && g1) || (p3 && p2 && p1 && g0);

    // Outputs are active-low
    return [{
      ticks: 0,
      output: {
        CX: !cx,
        CY: !cy,
        CZ: !cz,
        P: !groupP,
        G: !groupG,
      },
    }];
  },

  Component: Component74LS182,

  testCases: {
    truthTable: [
      { description: "CX carry when G0=L (generate)", inputs: { G0: false, P0: true, CN: true }, expectedOutputs: { CX: false } },
      { description: "CX carry when P0*CN (propagate)", inputs: { G0: true, P0: false, CN: false }, expectedOutputs: { CX: false } },
      { description: "No CX when no generate/propagate", inputs: { G0: true, P0: true, CN: true }, expectedOutputs: { CX: true } },
      { description: "Group P when all propagate", inputs: { P0: false, P1: false, P2: false, P3: false, G0: true, G1: true, G2: true, G3: true }, expectedOutputs: { P: false } },
    ],
  },

  showcaseSchematic: {
    title: "74LS182 Demo",
    description: "Look-ahead carry generator for fast 16-bit addition with 74LS181.",
    width: 400,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 80 },
        { id: "D1", type: "GND", x: 320, y: 260 },
        { id: "D2", type: "74LS182", x: 180, y: 180 },
        { id: "D3", type: "LED", x: 340, y: 100 },
        { id: "D4", type: "LED", x: 340, y: 140 },
        { id: "D5", type: "LED", x: 340, y: 180 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "P0" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "G0" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "CN" } },
        { from: { deviceId: "D2", pinName: "CX" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "CY" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "CZ" }, to: { deviceId: "D5", pinName: "IN" } },
      ],
    },
  },
};
