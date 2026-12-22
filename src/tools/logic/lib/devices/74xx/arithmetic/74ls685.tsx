"use client";

/**
 * 74LS685 - 8-Bit Magnitude Comparator (Open Collector)
 * 20-pin DIP package
 *
 * Same pinout as 74LS684 but with open collector outputs
 * P=Q output is open collector (pulls low when P equals Q)
 * P>Q output is open collector (pulls low when P is greater than Q)
 */

import type { DeviceContext, ComputeResults } from "@/tools/logic/lib/types";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput } from "@/tools/logic/lib/utils";

const PIN_TABLE: DipPinTable = {
  pinCount: 20,
  left: [
    { name: "P0", slot: -4.5 },
    { name: "Q0", slot: -3.5 },
    { name: "P1", slot: -2.5 },
    { name: "Q1", slot: -1.5 },
    { name: "P2", slot: -0.5 },
    { name: "Q2", slot: 0.5 },
    { name: "P3", slot: 1.5 },
    { name: "Q3", slot: 2.5 },
    { name: "P4", slot: 3.5 },
  ],
  right: [
    { name: "P7", slot: -4.5 },
    { name: "Q7", slot: -3.5 },
    { name: "PEQ", slot: -2.5, kind: "output", openCollector: true },
    { name: "PGT", slot: -1.5, kind: "output", openCollector: true },
    { name: "P6", slot: -0.5 },
    { name: "Q6", slot: 0.5 },
    { name: "P5", slot: 1.5 },
    { name: "Q5", slot: 2.5 },
    { name: "Q4", slot: 3.5 },
  ],
};

export const IC_74LS685_DEFINITION = defineDipDevice({
  displayName: "74LS685",
  description: "8-Bit Magnitude Comparator Open Collector (20-pin DIP)",
  category: "74xx-arithmetic",
  table: PIN_TABLE,
  passInvalidOn: { except: [] },
  sublabel: "8-bit Comp OC",

  compute: (context: DeviceContext): ComputeResults => {
    let pValue = 0;
    let qValue = 0;

    for (let i = 0; i < 8; i++) {
      if (getSingleInput(context.input, `P${i}`) === true) {
        pValue |= (1 << i);
      }
      if (getSingleInput(context.input, `Q${i}`) === true) {
        qValue |= (1 << i);
      }
    }

    // Open collector outputs: pull low when condition met, high-Z otherwise
    const peq = pValue === qValue ? false : null;  // Pull low when equal
    const pgt = pValue > qValue ? false : null;    // Pull low when P > Q

    return [{
      ticks: 0,
      output: { PEQ: peq, PGT: pgt },
    }];
  },

  testCases: {
    truthTable: [
      { description: "P=Q: PEQ pulls low (OC)", inputs: { P0: true, Q0: true, P1: false, Q1: false }, expectedOutputs: { PEQ: false, PGT: null } },
      { description: "P>Q: PGT pulls low (OC)", inputs: { P0: true, Q0: false, P1: false, Q1: false }, expectedOutputs: { PEQ: null, PGT: false } },
      { description: "P<Q: both float (OC high-Z)", inputs: { P0: false, Q0: true, P1: false, Q1: false }, expectedOutputs: { PEQ: null, PGT: null } },
    ],
  },

  showcaseSchematic: {
    title: "74LS685 Demo",
    description: "8-bit magnitude comparator with open collector outputs.",
    width: 400,
    height: 400,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 50, y: 140, config: { switchCount: 4 } },
        { id: "D1", type: "DIP_SWITCH", x: 50, y: 280, config: { switchCount: 4 } },
        { id: "D2", type: "74LS685", x: 180, y: 200 },
        { id: "D3", type: "LED", x: 320, y: 160 },
        { id: "D4", type: "LED", x: 320, y: 220 },
        // An open-collector output pulls LOW or lets go. The pull-up on the LED's
        // input is what makes "let go" a HIGH the LED can show.
        { id: "D6", type: "PULL_UP_RESISTOR", x: 305, y: 100 },
        { id: "D7", type: "PULL_UP_RESISTOR", x: 275, y: 180 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "Q0" }, to: { deviceId: "D2", pinName: "P0" } },
        { from: { deviceId: "D0", pinName: "Q1" }, to: { deviceId: "D2", pinName: "P1" } },
        { from: { deviceId: "D0", pinName: "Q2" }, to: { deviceId: "D2", pinName: "P2" } },
        { from: { deviceId: "D0", pinName: "Q3" }, to: { deviceId: "D2", pinName: "P3" } },
        { from: { deviceId: "D1", pinName: "Q0" }, to: { deviceId: "D2", pinName: "Q0" } },
        { from: { deviceId: "D1", pinName: "Q1" }, to: { deviceId: "D2", pinName: "Q1" } },
        { from: { deviceId: "D1", pinName: "Q2" }, to: { deviceId: "D2", pinName: "Q2" } },
        { from: { deviceId: "D1", pinName: "Q3" }, to: { deviceId: "D2", pinName: "Q3" } },
        { from: { deviceId: "D2", pinName: "PEQ" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "PGT" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D6", pinName: "IO" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D7", pinName: "IO" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
});
