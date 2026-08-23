"use client";

/**
 * 74LS189 - 64-Bit RAM (16x4, Open Collector)
 * 16-pin DIP package
 *
 * Pinout:
 * 1: A0      16: VCC (not simulated)
 * 2: CS      15: A3
 * 3: WE      14: D4
 * 4: D1      13: O4
 * 5: O1      12: D3
 * 6: D2      11: O3
 * 7: O2      10: A2
 * 8: GND      9: A1
 *
 * 16 words x 4 bits = 64-bit RAM
 * Outputs are inverted and open-collector
 * CS = Chip Select (active-low)
 * WE = Write Enable (active-low)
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
    { name: "A0", slot: -3.5 },
    { name: "CS", slot: -2.5 },
    { name: "WE", slot: -1.5 },
    { name: "D1", slot: -0.5 },
    { name: "O1", slot: 0.5, kind: "output" },
    { name: "D2", slot: 1.5 },
    { name: "O2", slot: 2.5, kind: "output" },
  ],
  right: [
    { name: "A3", slot: -3.5 },
    { name: "D4", slot: -2.5 },
    { name: "O4", slot: -1.5, kind: "output" },
    { name: "D3", slot: -0.5 },
    { name: "O3", slot: 0.5, kind: "output" },
    { name: "A2", slot: 1.5 },
    { name: "A1", slot: 2.5 },
  ],
};

function Component74LS189({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS189" sublabel="16x4 RAM OC" />
  );
}

export const IC_74LS189_DEFINITION: DeviceDefinition = {
  displayName: "74LS189",
  description: "64-Bit RAM (16x4, Open Collector) (16-pin DIP)",
  isBasic: false,
  category: "74xx-memory",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  getInitialState: () => {
    // Initialize 16 words of memory
    const state: Record<string, number> = {};
    for (let i = 0; i < 16; i++) {
      state[`mem${i}`] = 0;
    }
    return state;
  },

  compute: (context: DeviceContext): ComputeResults => {
    // Copy memory state
    const memory: number[] = [];
    for (let i = 0; i < 16; i++) {
      memory[i] = (context.state.get(`mem${i}`) as number) ?? 0;
    }

    const cs = getSingleInput(context.input, "CS");
    const we = getSingleInput(context.input, "WE");

    // Address
    const addr = (getSingleInput(context.input, "A0") === true ? 1 : 0) |
                 (getSingleInput(context.input, "A1") === true ? 2 : 0) |
                 (getSingleInput(context.input, "A2") === true ? 4 : 0) |
                 (getSingleInput(context.input, "A3") === true ? 8 : 0);

    // Write operation (both CS and WE must be low)
    if (cs !== true && we !== true) {
      const data = (getSingleInput(context.input, "D1") === true ? 1 : 0) |
                   (getSingleInput(context.input, "D2") === true ? 2 : 0) |
                   (getSingleInput(context.input, "D3") === true ? 4 : 0) |
                   (getSingleInput(context.input, "D4") === true ? 8 : 0);
      memory[addr] = data;
    }

    // Read operation (CS must be low)
    // Outputs are inverted and open-collector
    let o1: LogicValue, o2: LogicValue, o3: LogicValue, o4: LogicValue;

    if (cs !== true) {
      const data = memory[addr];
      // Open-collector inverted outputs
      o1 = (data & 1) !== 0 ? null : false;
      o2 = (data & 2) !== 0 ? null : false;
      o3 = (data & 4) !== 0 ? null : false;
      o4 = (data & 8) !== 0 ? null : false;
    } else {
      // High-Z when not selected
      o1 = null;
      o2 = null;
      o3 = null;
      o4 = null;
    }

    // Build new state
    const newState: Record<string, number> = {};
    for (let i = 0; i < 16; i++) {
      newState[`mem${i}`] = memory[i];
    }

    return [{
      ticks: 0,
      output: { O1: o1, O2: o2, O3: o3, O4: o4 },
      state: newState,
    }];
  },

  Component: Component74LS189,

  testCases: {
    sequences: [
      {
        description: "CS=H disables outputs (high-Z)",
        steps: [
          { tick: 0, inputs: { CS: true, WE: true, A0: false, A1: false, A2: false, A3: false }, expectedOutputs: { O1: null, O2: null, O3: null, O4: null } },
        ],
      },
      {
        description: "Write then read (inverted open-collector output)",
        steps: [
          { tick: 0, inputs: { CS: false, WE: false, A0: false, A1: false, A2: false, A3: false, D1: true, D2: false, D3: true, D4: false } },
          { tick: 1, inputs: { CS: false, WE: true, A0: false, A1: false, A2: false, A3: false }, expectedOutputs: { O1: null, O2: false, O3: null, O4: false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS189 Demo",
    description: "16x4 bit RAM with open-collector inverted outputs.",
    width: 400,
    height: 340,
    schematic: {
      version: 1,
      nextDeviceId: 5,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 100 },
        { id: "D1", type: "GND", x: 60, y: 180 },
        { id: "D2", type: "74LS189", x: 180, y: 160 },
        { id: "D3", type: "LED", x: 100, y: 190 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "D1" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "CS" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "WE" } },
        { from: { deviceId: "D2", pinName: "O1" }, to: { deviceId: "D3", pinName: "IN" } },
      ],
    },
  },
};
