"use client";

/**
 * 74LS170 - 4x4 Register File with Open Collector Outputs
 * 16-pin DIP package
 *
 * Pinout:
 * 1: D2     16: VCC (not simulated)
 * 2: D3     15: D1
 * 3: D4     14: GW
 * 4: RA1    13: GR
 * 5: RA0    12: Q4
 * 6: Q3     11: Q1
 * 7: Q2     10: WA1
 * 8: GND     9: WA0
 *
 * 4 words x 4 bits register file
 * RA0,RA1 = Read address select
 * WA0,WA1 = Write address select
 * GR = Read enable (active-low)
 * GW = Write enable (active-low)
 * Open collector outputs
 */

import type { DeviceContext, LogicValue, ComputeResults } from "@/tools/logic/lib/types";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput } from "@/tools/logic/lib/utils";

const PIN_TABLE: DipPinTable = {
  pinCount: 16,
  left: [
    { name: "D2", slot: -3.5 },
    { name: "D3", slot: -2.5 },
    { name: "D4", slot: -1.5 },
    { name: "RA1", slot: -0.5 },
    { name: "RA0", slot: 0.5 },
    { name: "Q3", slot: 1.5, kind: "output", openCollector: true },
    { name: "Q2", slot: 2.5, kind: "output", openCollector: true },
  ],
  right: [
    { name: "D1", slot: -3.5 },
    { name: "GW", slot: -2.5 },
    { name: "GR", slot: -1.5 },
    { name: "Q4", slot: -0.5, kind: "output", openCollector: true },
    { name: "Q1", slot: 0.5, kind: "output", openCollector: true },
    { name: "WA1", slot: 1.5 },
    { name: "WA0", slot: 2.5 },
  ],
};

export const IC_74LS170_DEFINITION = defineDipDevice({
  displayName: "74LS170",
  description: "4x4 Register File Open Collector (16-pin DIP)",
  category: "74xx-memory",
  table: PIN_TABLE,
  sublabel: "4x4 Reg OC",

  getInitialState: () => ({
    reg0: 0,
    reg1: 0,
    reg2: 0,
    reg3: 0,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    const reg0 = (context.state.get("reg0") as number) ?? 0;
    const reg1 = (context.state.get("reg1") as number) ?? 0;
    const reg2 = (context.state.get("reg2") as number) ?? 0;
    const reg3 = (context.state.get("reg3") as number) ?? 0;
    const regs = [reg0, reg1, reg2, reg3];

    const gw = getSingleInput(context.input, "GW");
    const gr = getSingleInput(context.input, "GR");
    const wa0 = getSingleInput(context.input, "WA0") === true ? 1 : 0;
    const wa1 = getSingleInput(context.input, "WA1") === true ? 2 : 0;
    const ra0 = getSingleInput(context.input, "RA0") === true ? 1 : 0;
    const ra1 = getSingleInput(context.input, "RA1") === true ? 2 : 0;

    const writeAddr = wa1 + wa0;
    const readAddr = ra1 + ra0;

    // Write operation (active-low)
    if (gw === false) {
      let data = 0;
      if (getSingleInput(context.input, "D1") === true) data |= 1;
      if (getSingleInput(context.input, "D2") === true) data |= 2;
      if (getSingleInput(context.input, "D3") === true) data |= 4;
      if (getSingleInput(context.input, "D4") === true) data |= 8;
      regs[writeAddr] = data;
    }

    // Read operation (active-low, open collector)
    let q1: LogicValue = null;
    let q2: LogicValue = null;
    let q3: LogicValue = null;
    let q4: LogicValue = null;

    if (gr === false) {
      const data = regs[readAddr];
      // Open collector: false = pulling low, null = high-Z
      q1 = (data & 1) ? null : false;
      q2 = (data & 2) ? null : false;
      q3 = (data & 4) ? null : false;
      q4 = (data & 8) ? null : false;
    }

    return [{
      ticks: 0,
      output: { Q1: q1, Q2: q2, Q3: q3, Q4: q4 },
      state: { reg0: regs[0], reg1: regs[1], reg2: regs[2], reg3: regs[3] },
    }];
  },

  testCases: {
    sequences: [
      {
        description: "Read disabled (GR=H): all outputs floating",
        steps: [
          { tick: 0, inputs: { GR: true, GW: true, RA0: false, RA1: false }, expectedOutputs: { Q1: null, Q2: null, Q3: null, Q4: null } },
        ],
      },
      {
        description: "Write then read register 0",
        steps: [
          { tick: 0, inputs: { GW: false, GR: true, WA0: false, WA1: false, D1: true, D2: false, D3: true, D4: false } },
          { tick: 1, inputs: { GW: true, GR: false, RA0: false, RA1: false }, expectedOutputs: { Q1: null, Q2: false, Q3: null, Q4: false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS170 Demo",
    description: "4x4 register file with open collector outputs.",
    width: 400,
    height: 380,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "GND", x: 320, y: 150 },
        { id: "D1", type: "DIP_SWITCH", x: 50, y: 120, config: { switchCount: 4 } },
        { id: "D2", type: "74LS170", x: 180, y: 180 },
        { id: "D3", type: "LED", x: 100, y: 220 },
        { id: "D4", type: "LED", x: 100, y: 250 },
        // An open-collector output pulls LOW or lets go. The pull-up on the LED's
        // input is what makes "let go" a HIGH the LED can show.
        { id: "D6", type: "PULL_UP_RESISTOR", x: 70, y: 180 },
        { id: "D7", type: "PULL_UP_RESISTOR", x: 40, y: 210 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "GW" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "GR" } },
        { from: { deviceId: "D1", pinName: "Q0" }, to: { deviceId: "D2", pinName: "D1" } },
        { from: { deviceId: "D1", pinName: "Q1" }, to: { deviceId: "D2", pinName: "D2" } },
        { from: { deviceId: "D1", pinName: "Q2" }, to: { deviceId: "D2", pinName: "D3" } },
        { from: { deviceId: "D1", pinName: "Q3" }, to: { deviceId: "D2", pinName: "D4" } },
        { from: { deviceId: "D2", pinName: "Q2" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "Q3" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D6", pinName: "IO" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D7", pinName: "IO" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
});
