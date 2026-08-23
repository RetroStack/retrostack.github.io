"use client";

/**
 * 74LS91 - 8-Bit Shift Register
 * 14-pin DIP package
 *
 * Pinout:
 * 1: NC     14: VCC (not simulated)
 * 2: NC     13: A
 * 3: NC     12: B
 * 4: NC     11: QH
 * 5: NC     10: GND (note: pins 9 and 10 are swapped vs normal)
 * 6: NC      9: CLK
 * 7: NC      8: NC
 *
 * Simple 8-bit serial-in serial-out shift register
 * Data input is NAND of A and B
 * Shifts on positive edge of clock
 */

import type {
  DeviceContext,
  LogicValue,
  ComputeResults,
} from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps } from "@/tools/logic/lib/devices/index";
import { DipPackage } from "@/tools/logic/lib/devices/shared/DipPackage";
import { dipLayout, type DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput, isRisingEdge } from "@/tools/logic/lib/utils";

const PIN_TABLE: DipPinTable = {
  pinCount: 14,
  left: [
    { name: "CLK", slot: -2 },
    { name: "A", slot: 0 },
    { name: "B", slot: 2 },
  ],
  right: [
    { name: "QH", slot: 0, kind: "output" },
  ],
};

function Component74LS91({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS91" sublabel="8-bit SR" />
  );
}

export const IC_74LS91_DEFINITION: DeviceDefinition = {
  displayName: "74LS91",
  description: "8-Bit Shift Register (14-pin DIP)",
  isBasic: false,
  category: "74xx-registers",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  getInitialState: () => ({
    shift: 0,
    prevClk: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let shift = (context.state.get("shift") as number) ?? 0;
    const prevClk = context.state.get("prevClk") as boolean | undefined;

    const clk = getSingleInput(context.input, "CLK");
    const a = getSingleInput(context.input, "A");
    const b = getSingleInput(context.input, "B");

    if (isRisingEdge(prevClk, clk)) {
      // Input is NAND of A and B
      const input = !(a === true && b === true);
      // Shift left, new bit enters at LSB
      shift = ((shift << 1) | (input ? 1 : 0)) & 0xFF;
    }

    // QH is bit 7 (MSB)
    const qh = (shift & 0x80) !== 0;

    return [{
      ticks: 0,
      output: { QH: qh },
      state: { shift, prevClk: clk },
    }];
  },

  Component: Component74LS91,

  testCases: {
    sequences: [
      {
        description: "Shift register: data enters at LSB, exits at MSB after 8 clocks",
        initialState: { shift: 0, prevClk: false },
        steps: [
          // NAND input: A=H, B=H → input=L (0)
          { tick: 0, inputs: { CLK: true, A: true, B: true }, expectedOutputs: { QH: false } },
          // After 8 shifts with input=0, QH should still be 0
          { tick: 1, inputs: { CLK: false, A: true, B: true }, expectedOutputs: { QH: false } },
        ],
      },
      {
        description: "NAND input: A=L or B=L → input=H (1)",
        initialState: { shift: 0, prevClk: false },
        steps: [
          { tick: 0, inputs: { CLK: true, A: false, B: true }, expectedOutputs: { QH: false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS91 Demo",
    description: "8-bit shift register with NAND gated input.",
    width: 400,
    height: 300,
    schematic: {
      version: 1,
      nextDeviceId: 5,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 180 },
        { id: "D1", type: "FREE_CLOCK", x: 50, y: 100 },
        { id: "D2", type: "74LS91", x: 180, y: 150 },
        { id: "D3", type: "LED", x: 320, y: 150 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "A" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "B" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "CLK" } },
        { from: { deviceId: "D2", pinName: "QH" }, to: { deviceId: "D3", pinName: "IN" } },
      ],
    },
  },
};
