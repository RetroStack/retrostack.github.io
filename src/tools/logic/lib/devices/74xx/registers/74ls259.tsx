"use client";

/**
 * 74LS259 - 8-Bit Addressable Latch
 * 16-pin DIP package (real IC pinout)
 * Addressable 8-bit latch with clear
 *
 * Pinout:
 * 1: A0     16: VCC (not simulated)
 * 2: A1     15: CLR
 * 3: A2     14: G
 * 4: Q0     13: D
 * 5: Q1     12: Q7
 * 6: Q2     11: Q6
 * 7: Q3     10: Q5
 * 8: GND     9: Q4
 *
 * A0-A2 select which output is addressed
 * D is the data input
 * G is enable (active-low for addressing mode)
 * CLR clears all outputs (active-low)
 * When G is low, addressed output follows D
 * When G goes high, addressed output is latched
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

const BODY_WIDTH = 60;

const PIN_TABLE: DipPinTable = {
  pinCount: 16,
  left: [
    { name: "A0", slot: -3.5 },
    { name: "A1", slot: -2.5 },
    { name: "A2", slot: -1.5 },
    { name: "Q0", slot: -0.5, kind: "output" },
    { name: "Q1", slot: 0.5, kind: "output" },
    { name: "Q2", slot: 1.5, kind: "output" },
    { name: "Q3", slot: 2.5, kind: "output" },
  ],
  right: [
    { name: "CLR", slot: -3.5 },
    { name: "G", slot: -2.5 },
    { name: "D", slot: -1.5 },
    { name: "Q7", slot: -0.5, kind: "output" },
    { name: "Q6", slot: 0.5, kind: "output" },
    { name: "Q5", slot: 1.5, kind: "output" },
    { name: "Q4", slot: 2.5, kind: "output" },
  ],
};

function Component74LS259({ x, y, mode, context }: DeviceComponentProps) {
  // Get latch value for display
  const latch = context.state.get("latch") as number ?? 0;

  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS259">
      {mode === "run" && (
        <text x={BODY_WIDTH / 2} y={8} fill="#22c55e" fontSize={10} fontFamily="monospace" textAnchor="middle" fontWeight="bold">
          {latch.toString(16).toUpperCase().padStart(2, '0')}
        </text>
      )}
    </DipPackage>
  );
}

export const IC_74LS259_DEFINITION: DeviceDefinition = {
  displayName: "74LS259",
  description: "8-Bit Addressable Latch (16-pin DIP)",
  isBasic: false,
  category: "74xx-registers",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  getInitialState: () => ({
    latch: 0,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let latch = (context.state.get("latch") as number) ?? 0;

    const clr = getSingleInput(context.input, "CLR");
    const g = getSingleInput(context.input, "G");
    const d = getSingleInput(context.input, "D");

    const a0 = getSingleInput(context.input, "A0");
    const a1 = getSingleInput(context.input, "A1");
    const a2 = getSingleInput(context.input, "A2");

    // Clear all outputs when CLR is low
    if (clr === false) {
      latch = 0;
    }
    // When G is low, addressed output follows D (transparent mode)
    else if (g === false) {
      const addr = (a2 === true ? 4 : 0) | (a1 === true ? 2 : 0) | (a0 === true ? 1 : 0);
      const bit = 1 << addr;
      if (d === true) {
        latch |= bit;
      } else {
        latch &= ~bit;
      }
    }
    // When G is high, outputs are latched

    const output: Record<string, LogicValue> = {};
    for (let i = 0; i < 8; i++) {
      output[`Q${i}`] = (latch & (1 << i)) !== 0;
    }

    return [{
      ticks: 0,
      output,
      state: { latch },
    }];
  },

  Component: Component74LS259,

  testCases: {
    sequences: [
      {
        description: "G=L (transparent): addressed output follows D",
        steps: [
          { tick: 0, inputs: { CLR: true, G: false, D: true, A0: false, A1: false, A2: false }, expectedOutputs: { Q0: true } },
          { tick: 1, inputs: { CLR: true, G: false, D: false, A0: false, A1: false, A2: false }, expectedOutputs: { Q0: false } },
        ],
      },
      {
        description: "CLR (active-low) clears all outputs",
        initialState: { latch: 0xFF },
        steps: [
          { tick: 0, inputs: { CLR: false, G: true, D: false, A0: false, A1: false, A2: false }, expectedOutputs: { Q0: false, Q1: false, Q2: false, Q7: false } },
        ],
      },
      {
        description: "Address Q5 (A=5=101): D sets Q5",
        steps: [
          { tick: 0, inputs: { CLR: true, G: false, D: true, A0: true, A1: false, A2: true }, expectedOutputs: { Q5: true } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS259 Demo",
    description: "8-bit addressable latch. Address selects which bit to write.",
    width: 450,
    height: 380,
    schematic: {
      version: 1,
      nextDeviceId: 10,
      devices: [
        { id: "D0", type: "VCC", x: 350, y: 60 },
        { id: "D1", type: "GND", x: 320, y: 120 },
        { id: "D2", type: "DIP_SWITCH", x: 50, y: 90, config: { switchCount: 3 } },
        { id: "D3", type: "PUSH_BUTTON", x: 320, y: 160 },
        { id: "D4", type: "74LS259", x: 200, y: 180 },
        { id: "D5", type: "LED", x: 80, y: 160 },
        { id: "D6", type: "LED", x: 80, y: 200 },
        { id: "D7", type: "LED", x: 80, y: 240 },
        { id: "D8", type: "LED", x: 80, y: 290 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D4", pinName: "CLR" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D4", pinName: "G" } },
        { from: { deviceId: "D2", pinName: "Q0" }, to: { deviceId: "D4", pinName: "A0" } },
        { from: { deviceId: "D2", pinName: "Q1" }, to: { deviceId: "D4", pinName: "A1" } },
        { from: { deviceId: "D2", pinName: "Q2" }, to: { deviceId: "D4", pinName: "A2" } },
        { from: { deviceId: "D3", pinName: "B" }, to: { deviceId: "D4", pinName: "D" } },
        { from: { deviceId: "D4", pinName: "Q0" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D4", pinName: "Q1" }, to: { deviceId: "D6", pinName: "IN" } },
        { from: { deviceId: "D4", pinName: "Q2" }, to: { deviceId: "D7", pinName: "IN" } },
        { from: { deviceId: "D4", pinName: "Q3" }, to: { deviceId: "D8", pinName: "IN" } },
      ],
    },
  },
};
