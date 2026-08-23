"use client";

/**
 * 74LS77 - Quad Bistable Latch
 * 14-pin DIP package (real IC pinout)
 *
 * Pinout:
 * 1: 1D     14: VCC (not simulated)
 * 2: 2D     13: 1G
 * 3: 3G     12: 1Q
 * 4: 4G     11: 2Q
 * 5: 4Q     10: 3Q
 * 6: 4D      9: 3D
 * 7: GND     8: NC
 *
 * Latches 1&2 share enable 1G (active high = transparent)
 * Latches 3&4 share enable 3G/4G (active high = transparent)
 * When G is high, Q follows D (transparent)
 * When G is low, Q holds its value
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
    { name: "1D", slot: -3 },
    { name: "2D", slot: -2 },
    { name: "3G", slot: -1 },
    { name: "4G", slot: 0 },
    { name: "4Q", slot: 1, kind: "output" },
    { name: "4D", slot: 2 },
  ],
  right: [
    { name: "1G", slot: -3 },
    { name: "1Q", slot: -2, kind: "output" },
    { name: "2Q", slot: -1, kind: "output" },
    { name: "3Q", slot: 0, kind: "output" },
    { name: "3D", slot: 1 },
  ],
};

function Component74LS77({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS77" sublabel="Quad Latch" />
  );
}

export const IC_74LS77_DEFINITION: DeviceDefinition = {
  displayName: "74LS77",
  description: "Quad Bistable Latch (14-pin DIP)",
  isBasic: false,
  category: "74xx-latches",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  getInitialState: () => ({
    q1: false,
    q2: false,
    q3: false,
    q4: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let q1 = (context.state.get("q1") as boolean) ?? false;
    let q2 = (context.state.get("q2") as boolean) ?? false;
    let q3 = (context.state.get("q3") as boolean) ?? false;
    let q4 = (context.state.get("q4") as boolean) ?? false;

    const g1 = getSingleInput(context.input, "1G"); // Controls 1 and 2
    const g3 = getSingleInput(context.input, "3G"); // Controls 3
    const g4 = getSingleInput(context.input, "4G"); // Controls 4

    // Latches 1 and 2: controlled by 1G
    if (g1 === true) {
      q1 = getSingleInput(context.input, "1D") === true;
      q2 = getSingleInput(context.input, "2D") === true;
    }

    // Latch 3: controlled by 3G
    if (g3 === true) {
      q3 = getSingleInput(context.input, "3D") === true;
    }

    // Latch 4: controlled by 4G
    if (g4 === true) {
      q4 = getSingleInput(context.input, "4D") === true;
    }

    return [{
      ticks: 0,
      output: {
        "1Q": q1,
        "2Q": q2,
        "3Q": q3,
        "4Q": q4,
      },
      state: { q1, q2, q3, q4 },
    }];
  },

  Component: Component74LS77,

  testCases: {
    sequences: [
      {
        description: "1G=H (transparent): 1Q follows 1D",
        steps: [
          { tick: 0, inputs: { "1G": true, "1D": true }, expectedOutputs: { "1Q": true } },
          { tick: 1, inputs: { "1G": true, "1D": false }, expectedOutputs: { "1Q": false } },
        ],
      },
      {
        description: "1G=L (latched): 1Q holds value",
        initialState: { q1: true, q2: false, q3: false, q4: false },
        steps: [
          { tick: 0, inputs: { "1G": false, "1D": false }, expectedOutputs: { "1Q": true } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS77 Demo",
    description: "Quad bistable latch. When G=H, Q follows D.",
    width: 400,
    height: 300,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 50, y: 80, config: { switchCount: 2 } },
        { id: "D1", type: "74LS77", x: 180, y: 130 },
        { id: "D2", type: "LED", x: 300, y: 100 },
        { id: "D3", type: "LED", x: 300, y: 140 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "Q0" }, to: { deviceId: "D1", pinName: "1D" } },
        { from: { deviceId: "D0", pinName: "Q1" }, to: { deviceId: "D1", pinName: "1G" } },
        { from: { deviceId: "D1", pinName: "1Q" }, to: { deviceId: "D2", pinName: "IN" } },
        { from: { deviceId: "D1", pinName: "2Q" }, to: { deviceId: "D3", pinName: "IN" } },
      ],
    },
  },
};
