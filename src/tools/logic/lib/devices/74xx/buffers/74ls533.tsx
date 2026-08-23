"use client";

/**
 * 74LS533 - Octal Transparent Latch with Inverted Tri-State Outputs
 * 20-pin DIP package
 *
 * Pinout:
 * 1: OE     20: VCC (not simulated)
 * 2: D0     19: Q7
 * 3: D1     18: Q6
 * 4: D2     17: Q5
 * 5: D3     16: Q4
 * 6: D4     15: Q3
 * 7: D5     14: Q2
 * 8: D6     13: Q1
 * 9: D7     12: Q0
 * 10: GND   11: LE
 *
 * OE = Output Enable (active-low)
 * LE = Latch Enable (high = transparent, low = latched)
 * Inverted outputs (Q = NOT D when transparent)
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
    { name: "OE", slot: -4.5 },
    { name: "D0", slot: -3.5 },
    { name: "D1", slot: -2.5 },
    { name: "D2", slot: -1.5 },
    { name: "D3", slot: -0.5 },
    { name: "D4", slot: 0.5 },
    { name: "D5", slot: 1.5 },
    { name: "D6", slot: 2.5 },
    { name: "D7", slot: 3.5 },
  ],
  right: [
    { name: "Q7", slot: -4.5, kind: "output" },
    { name: "Q6", slot: -3.5, kind: "output" },
    { name: "Q5", slot: -2.5, kind: "output" },
    { name: "Q4", slot: -1.5, kind: "output" },
    { name: "Q3", slot: -0.5, kind: "output" },
    { name: "Q2", slot: 0.5, kind: "output" },
    { name: "Q1", slot: 1.5, kind: "output" },
    { name: "Q0", slot: 2.5, kind: "output" },
    { name: "LE", slot: 3.5 },
  ],
};

function Component74LS533({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS533" sublabel="Oct Ltch Inv" />
  );
}

export const IC_74LS533_DEFINITION: DeviceDefinition = {
  displayName: "74LS533",
  description: "Octal Transparent Latch Inverted Tri-State (20-pin DIP)",
  isBasic: false,
  category: "74xx-buffers",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  getInitialState: () => ({
    latch: 0,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let latch = (context.state.get("latch") as number) ?? 0;

    const oe = getSingleInput(context.input, "OE");
    const le = getSingleInput(context.input, "LE");

    // When LE is high, latch is transparent
    if (le === true) {
      latch = 0;
      for (let i = 0; i < 8; i++) {
        if (getSingleInput(context.input, `D${i}`) === true) {
          latch |= (1 << i);
        }
      }
    }

    // Output only when OE is low
    const enabled = oe === false;
    const output: Record<string, LogicValue> = {};
    for (let i = 0; i < 8; i++) {
      const bitSet = (latch & (1 << i)) !== 0;
      // Inverted output
      output[`Q${i}`] = enabled ? !bitSet : null;
    }

    return [{
      ticks: 0,
      output,
      state: { latch },
    }];
  },

  Component: Component74LS533,

  testCases: {
    sequences: [
      {
        description: "LE=H (transparent), OE=L: Q0=NOT(D0)",
        steps: [
          { tick: 0, inputs: { OE: false, LE: true, D0: true }, expectedOutputs: { Q0: false } },
          { tick: 1, inputs: { OE: false, LE: true, D0: false }, expectedOutputs: { Q0: true } },
        ],
      },
      {
        description: "LE=L (latched): holds previous value",
        initialState: { latch: 1 },
        steps: [
          { tick: 0, inputs: { OE: false, LE: false, D0: false }, expectedOutputs: { Q0: false } },
        ],
      },
      {
        description: "OE=H: outputs high-Z",
        steps: [
          { tick: 0, inputs: { OE: true, LE: true, D0: true }, expectedOutputs: { Q0: null } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS533 Demo",
    description: "Octal transparent latch with inverted tri-state outputs.",
    width: 400,
    height: 400,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "GND", x: 60, y: 100 },
        { id: "D1", type: "VCC", x: 320, y: 280 },
        { id: "D2", type: "DIP_SWITCH", x: 50, y: 200, config: { switchCount: 4 } },
        { id: "D3", type: "74LS533", x: 180, y: 200 },
        { id: "D4", type: "LED", x: 320, y: 180 },
        { id: "D5", type: "LED", x: 320, y: 210 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "OE" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "LE" } },
        { from: { deviceId: "D2", pinName: "Q0" }, to: { deviceId: "D3", pinName: "D0" } },
        { from: { deviceId: "D2", pinName: "Q1" }, to: { deviceId: "D3", pinName: "D1" } },
        { from: { deviceId: "D2", pinName: "Q2" }, to: { deviceId: "D3", pinName: "D2" } },
        { from: { deviceId: "D2", pinName: "Q3" }, to: { deviceId: "D3", pinName: "D3" } },
        { from: { deviceId: "D3", pinName: "Q0" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "Q1" }, to: { deviceId: "D5", pinName: "IN" } },
      ],
    },
  },
};
