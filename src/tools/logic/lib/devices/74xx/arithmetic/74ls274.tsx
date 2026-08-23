"use client";

/**
 * 74LS274 - 4x4 Register File with Tri-State
 * 20-pin DIP package
 *
 * Pinout:
 * 1: D0      20: VCC (not simulated)
 * 2: D1      19: Q0
 * 3: D2      18: Q1
 * 4: D3      17: Q2
 * 5: WA0     16: Q3
 * 6: WA1     15: RA0
 * 7: WE      14: RA1
 * 8: OE      13: NC
 * 9: NC      12: NC
 * 10: GND    11: NC
 *
 * 4 registers of 4 bits each
 * WA = Write address (2 bits)
 * RA = Read address (2 bits)
 * WE = Write Enable (active-low)
 * OE = Output Enable (active-low)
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
    { name: "D0", slot: -4.5 },
    { name: "D1", slot: -3.5 },
    { name: "D2", slot: -2.5 },
    { name: "D3", slot: -1.5 },
    { name: "WA0", slot: -0.5 },
    { name: "WA1", slot: 0.5 },
    { name: "WE", slot: 1.5 },
    { name: "OE", slot: 2.5 },
  ],
  right: [
    { name: "Q0", slot: -4.5, kind: "output" },
    { name: "Q1", slot: -3.5, kind: "output" },
    { name: "Q2", slot: -2.5, kind: "output" },
    { name: "Q3", slot: -1.5, kind: "output" },
    { name: "RA0", slot: -0.5 },
    { name: "RA1", slot: 0.5 },
  ],
};

function Component74LS274({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS274" sublabel="4x4 Reg File" />
  );
}

export const IC_74LS274_DEFINITION: DeviceDefinition = {
  displayName: "74LS274",
  description: "4x4 Register File with Tri-State (20-pin DIP)",
  isBasic: false,
  category: "74xx-arithmetic",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  getInitialState: () => ({
    reg0: 0,
    reg1: 0,
    reg2: 0,
    reg3: 0,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let reg0 = (context.state.get("reg0") as number) ?? 0;
    let reg1 = (context.state.get("reg1") as number) ?? 0;
    let reg2 = (context.state.get("reg2") as number) ?? 0;
    let reg3 = (context.state.get("reg3") as number) ?? 0;

    const we = getSingleInput(context.input, "WE");
    const oe = getSingleInput(context.input, "OE");

    // Write address
    const wa = (getSingleInput(context.input, "WA0") === true ? 1 : 0) |
               (getSingleInput(context.input, "WA1") === true ? 2 : 0);

    // Read address
    const ra = (getSingleInput(context.input, "RA0") === true ? 1 : 0) |
               (getSingleInput(context.input, "RA1") === true ? 2 : 0);

    // Write operation (active-low WE)
    if (we !== true) {
      const data = (getSingleInput(context.input, "D0") === true ? 1 : 0) |
                   (getSingleInput(context.input, "D1") === true ? 2 : 0) |
                   (getSingleInput(context.input, "D2") === true ? 4 : 0) |
                   (getSingleInput(context.input, "D3") === true ? 8 : 0);
      switch (wa) {
        case 0: reg0 = data; break;
        case 1: reg1 = data; break;
        case 2: reg2 = data; break;
        case 3: reg3 = data; break;
      }
    }

    // Read operation
    let readData = 0;
    switch (ra) {
      case 0: readData = reg0; break;
      case 1: readData = reg1; break;
      case 2: readData = reg2; break;
      case 3: readData = reg3; break;
    }

    // Tri-state output (active-low OE)
    const outputEnabled = oe !== true;

    const q0: LogicValue = outputEnabled ? (readData & 1) !== 0 : null;
    const q1: LogicValue = outputEnabled ? (readData & 2) !== 0 : null;
    const q2: LogicValue = outputEnabled ? (readData & 4) !== 0 : null;
    const q3: LogicValue = outputEnabled ? (readData & 8) !== 0 : null;

    return [{
      ticks: 0,
      output: { Q0: q0, Q1: q1, Q2: q2, Q3: q3 },
      state: { reg0, reg1, reg2, reg3 },
    }];
  },

  Component: Component74LS274,

  testCases: {
    sequences: [
      {
        description: "Write and read back from register 0",
        steps: [
          { tick: 0, inputs: { WE: false, OE: false, WA0: false, WA1: false, RA0: false, RA1: false, D0: true, D1: false, D2: true, D3: false } },
          { tick: 1, inputs: { WE: true, OE: false, WA0: false, WA1: false, RA0: false, RA1: false }, expectedOutputs: { Q0: true, Q1: false, Q2: true, Q3: false } },
        ],
      },
      {
        description: "OE=H (disabled): outputs high-Z",
        initialState: { reg0: 0xF, reg1: 0, reg2: 0, reg3: 0 },
        steps: [
          { tick: 0, inputs: { WE: true, OE: true, RA0: false, RA1: false }, expectedOutputs: { Q0: null, Q1: null, Q2: null, Q3: null } },
        ],
      },
      {
        description: "Read from different register (reg1)",
        initialState: { reg0: 0x5, reg1: 0xA, reg2: 0, reg3: 0 },
        steps: [
          { tick: 0, inputs: { WE: true, OE: false, RA0: true, RA1: false }, expectedOutputs: { Q0: false, Q1: true, Q2: false, Q3: true } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS274 Demo",
    description: "4x4 register file with tri-state outputs.",
    width: 400,
    height: 380,
    schematic: {
      version: 1,
      nextDeviceId: 5,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 80 },
        { id: "D1", type: "GND", x: 60, y: 240 },
        { id: "D2", type: "74LS274", x: 180, y: 180 },
        { id: "D3", type: "LED", x: 320, y: 110 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "D0" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "WE" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "OE" } },
        { from: { deviceId: "D2", pinName: "Q0" }, to: { deviceId: "D3", pinName: "IN" } },
      ],
    },
  },
};
