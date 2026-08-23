"use client";

/**
 * 74LS636 - 8-Bit Error Detection and Correction
 * 20-pin DIP package
 *
 * Pinout:
 * 1: DB0      20: VCC (not simulated)
 * 2: DB1      19: CB4
 * 3: DB2      18: CB3
 * 4: DB3      17: CB2
 * 5: DB4      16: CB1
 * 6: DB5      15: CB0
 * 7: DB6      14: SEF
 * 8: DB7      13: DEF
 * 9: S        12: OE
 * 10: GND     11: G/P
 *
 * DB[7:0] = Data bits
 * CB[4:0] = Check bits
 * SEF = Single Error Flag
 * DEF = Double Error Flag
 * S = Select (G=generate, P=check)
 * OE = Output Enable
 * G/P = Generate/Pass through mode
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
    { name: "DB0", slot: -4.5 },
    { name: "DB1", slot: -3.5 },
    { name: "DB2", slot: -2.5 },
    { name: "DB3", slot: -1.5 },
    { name: "DB4", slot: -0.5 },
    { name: "DB5", slot: 0.5 },
    { name: "DB6", slot: 1.5 },
    { name: "DB7", slot: 2.5 },
    { name: "S", slot: 3.5 },
  ],
  right: [
    { name: "CB4", slot: -4.5, kind: "output" },
    { name: "CB3", slot: -3.5, kind: "output" },
    { name: "CB2", slot: -2.5, kind: "output" },
    { name: "CB1", slot: -1.5, kind: "output" },
    { name: "CB0", slot: -0.5, kind: "output" },
    { name: "SEF", slot: 0.5, kind: "output" },
    { name: "DEF", slot: 1.5, kind: "output" },
    { name: "OE", slot: 2.5 },
    { name: "GP", slot: 3.5 },
  ],
};

function Component74LS636({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS636" sublabel="8-bit ECC" />
  );
}

export const IC_74LS636_DEFINITION: DeviceDefinition = {
  displayName: "74LS636",
  description: "8-Bit Error Detection and Correction (20-pin DIP)",
  isBasic: false,
  category: "74xx-special",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const oe = getSingleInput(context.input, "OE");
    const gp = getSingleInput(context.input, "GP");
    const s = getSingleInput(context.input, "S");

    // Read data bits
    const db: boolean[] = [];
    for (let i = 0; i < 8; i++) {
      db.push(getSingleInput(context.input, `DB${i}`) === true);
    }

    // Hamming code check bit generation (simplified SECDED)
    // CB0 covers bits 0,1,3,4,6
    // CB1 covers bits 0,2,3,5,6
    // CB2 covers bits 1,2,3,7
    // CB3 covers bits 4,5,6,7
    // CB4 covers all bits (overall parity)

    const cb0 = db[0] !== db[1] !== db[3] !== db[4] !== db[6];
    const cb1 = db[0] !== db[2] !== db[3] !== db[5] !== db[6];
    const cb2 = db[1] !== db[2] !== db[3] !== db[7];
    const cb3 = db[4] !== db[5] !== db[6] !== db[7];

    // Overall parity
    let parity = false;
    for (const bit of db) {
      parity = parity !== bit;
    }
    const cb4 = parity !== cb0 !== cb1 !== cb2 !== cb3;

    // Error flags (simplified)
    // In check mode, would compare with received check bits
    const sef = false; // Single error flag (would be set in check mode)
    const def = false; // Double error flag (would be set in check mode)

    // Output enable (active-low)
    const outputEnabled = oe !== true;

    return [{
      ticks: 0,
      output: {
        CB0: outputEnabled ? cb0 : null,
        CB1: outputEnabled ? cb1 : null,
        CB2: outputEnabled ? cb2 : null,
        CB3: outputEnabled ? cb3 : null,
        CB4: outputEnabled ? cb4 : null,
        SEF: outputEnabled ? sef : null,
        DEF: outputEnabled ? def : null,
      },
    }];
  },

  Component: Component74LS636,

  testCases: {
    truthTable: [
      { description: "OE=L: generates check bits for DB0=H", inputs: { OE: false, DB0: true, DB1: false }, expectedOutputs: { CB0: true, CB1: true } },
      { description: "OE=L: all zeros produces zero check bits", inputs: { OE: false, DB0: false, DB1: false }, expectedOutputs: { CB0: false, CB1: false } },
      { description: "OE=H: outputs high-Z", inputs: { OE: true, DB0: true }, expectedOutputs: { CB0: null, CB1: null } },
    ],
  },

  showcaseSchematic: {
    title: "74LS636 Demo",
    description: "8-bit error detection and correction circuit.",
    width: 400,
    height: 380,
    schematic: {
      version: 1,
      nextDeviceId: 5,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 80 },
        { id: "D1", type: "GND", x: 300, y: 200 },
        { id: "D2", type: "74LS636", x: 180, y: 180 },
        { id: "D3", type: "LED", x: 320, y: 120 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "DB0" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "OE" } },
        { from: { deviceId: "D2", pinName: "CB0" }, to: { deviceId: "D3", pinName: "IN" } },
      ],
    },
  },
};
