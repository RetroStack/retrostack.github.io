"use client";

/**
 * 74LS137 - 3-to-8 Line Decoder/Demultiplexer with Address Latches
 * 16-pin DIP package
 *
 * Pinout:
 * 1: A0     16: VCC (not simulated)
 * 2: A1     15: Y0
 * 3: A2     14: Y1
 * 4: LE     13: Y2
 * 5: E1     12: Y3
 * 6: E2     11: Y4
 * 7: Y7     10: Y5
 * 8: GND     9: Y6
 *
 * LE (Latch Enable): When HIGH, address inputs pass through
 *                    When LOW, address is latched
 * E1 (active-low), E2 (active-high) enable outputs
 * Outputs are active-low (selected output is LOW)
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
    { name: "A1", slot: -2.5 },
    { name: "A2", slot: -1.5 },
    { name: "LE", slot: -0.5 },
    { name: "E1", slot: 0.5 },
    { name: "E2", slot: 1.5 },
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

function Component74LS137({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS137" sublabel="3-8 DEC Latch" />
  );
}

export const IC_74LS137_DEFINITION: DeviceDefinition = {
  displayName: "74LS137",
  description: "3-to-8 Decoder with Address Latches (16-pin DIP)",
  isBasic: false,
  category: "74xx-encoders",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  getInitialState: () => ({
    latchedA0: false,
    latchedA1: false,
    latchedA2: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    const a0 = getSingleInput(context.input, "A0");
    const a1 = getSingleInput(context.input, "A1");
    const a2 = getSingleInput(context.input, "A2");
    const le = getSingleInput(context.input, "LE");
    const e1 = getSingleInput(context.input, "E1");
    const e2 = getSingleInput(context.input, "E2");

    let latchedA0 = context.state.get("latchedA0") as boolean;
    let latchedA1 = context.state.get("latchedA1") as boolean;
    let latchedA2 = context.state.get("latchedA2") as boolean;

    // When LE is HIGH, address passes through (transparent mode)
    // When LE is LOW, address is latched
    if (le === true) {
      latchedA0 = a0 === true;
      latchedA1 = a1 === true;
      latchedA2 = a2 === true;
    }

    // Check enable: E1=L, E2=H
    const enabled = e1 === false && e2 === true;

    // Calculate address from latched values
    const addr = (latchedA2 ? 4 : 0) | (latchedA1 ? 2 : 0) | (latchedA0 ? 1 : 0);

    // Output: active-low, so selected output is LOW, others HIGH
    const output: Record<string, LogicValue> = {};
    for (let i = 0; i < 8; i++) {
      if (!enabled) {
        output[`Y${i}`] = true; // All high when disabled
      } else {
        output[`Y${i}`] = i !== addr; // Active low: selected = false, others = true
      }
    }

    return [{
      ticks: 0,
      output,
      state: {
        latchedA0,
        latchedA1,
        latchedA2,
      },
    }];
  },

  Component: Component74LS137,

  testCases: {
    sequences: [
      {
        description: "Enabled (E1=L, E2=H) with LE=H: decodes address 0 (Y0=L)",
        steps: [
          { tick: 0, inputs: { E1: false, E2: true, LE: true, A0: false, A1: false, A2: false }, expectedOutputs: { Y0: false, Y1: true, Y7: true } },
        ],
      },
      {
        description: "Enabled: decodes address 3 (Y3=L)",
        steps: [
          { tick: 0, inputs: { E1: false, E2: true, LE: true, A0: true, A1: true, A2: false }, expectedOutputs: { Y3: false, Y0: true, Y7: true } },
        ],
      },
      {
        description: "Disabled (E1=H): all outputs HIGH",
        steps: [
          { tick: 0, inputs: { E1: true, E2: true, LE: true, A0: false, A1: false, A2: false }, expectedOutputs: { Y0: true, Y1: true, Y7: true } },
        ],
      },
      {
        description: "LE=L latches address",
        initialState: { latchedA0: true, latchedA1: false, latchedA2: false },
        steps: [
          { tick: 0, inputs: { E1: false, E2: true, LE: false, A0: false, A1: false, A2: false }, expectedOutputs: { Y1: false, Y0: true } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS137 Demo",
    description: "3-to-8 decoder with address latches. LE controls latch, E1=L E2=H enables.",
    width: 450,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 50, y: 100, config: { switchCount: 3 } },
        { id: "D1", type: "VCC", x: 80, y: 160 },
        { id: "D2", type: "GND", x: 80, y: 200 },
        { id: "D3", type: "74LS137", x: 180, y: 180 },
        { id: "D4", type: "LED", x: 320, y: 120 },
        { id: "D5", type: "LED", x: 320, y: 160 },
        { id: "D6", type: "LED", x: 320, y: 200 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "Q0" }, to: { deviceId: "D3", pinName: "A0" } },
        { from: { deviceId: "D0", pinName: "Q1" }, to: { deviceId: "D3", pinName: "A1" } },
        { from: { deviceId: "D0", pinName: "Q2" }, to: { deviceId: "D3", pinName: "A2" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "LE" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "E2" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D3", pinName: "E1" } },
        { from: { deviceId: "D3", pinName: "Y0" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "Y1" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "Y2" }, to: { deviceId: "D6", pinName: "IN" } },
      ],
    },
  },
};
