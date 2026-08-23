"use client";

/**
 * 74LS195 - 4-Bit Parallel-Access Shift Register
 * 16-pin DIP package (real IC pinout)
 * Universal shift register with parallel load
 *
 * Pinout:
 * 1: CLR    16: VCC (not simulated)
 * 2: J      15: QA
 * 3: KB     14: QB
 * 4: A      13: QC
 * 5: B      12: QD
 * 6: C      11: QD'
 * 7: D      10: SH/LD
 * 8: GND     9: CLK
 *
 * J, KB = Serial inputs (like JK flip-flop)
 * SH/LD = Shift/Load (H=shift, L=load)
 * CLR = Clear (active-low, async)
 * QD' = Inverted QD output
 */

import type {
  DeviceContext,
  LogicValue,
  ComputeResults,
} from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps } from "@/tools/logic/lib/devices/index";
import { DipPackage } from "@/tools/logic/lib/devices/shared/DipPackage";
import { dipLayout, type DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { isRisingEdge, getSingleInput } from "@/tools/logic/lib/utils";

const BODY_WIDTH = 60;

const PIN_TABLE: DipPinTable = {
  pinCount: 16,
  left: [
    { name: "CLR", slot: -3.5 },
    { name: "J", slot: -2.5 },
    { name: "KB", slot: -1.5 },
    { name: "A", slot: -0.5 },
    { name: "B", slot: 0.5 },
    { name: "C", slot: 1.5 },
    { name: "D", slot: 2.5 },
  ],
  right: [
    { name: "QA", slot: -3.5, kind: "output" },
    { name: "QB", slot: -2.5, kind: "output" },
    { name: "QC", slot: -1.5, kind: "output" },
    { name: "QD", slot: -0.5, kind: "output" },
    { name: "QDB", slot: 0.5, kind: "output" },
    { name: "SH/LD", slot: 1.5 },
    { name: "CLK", slot: 2.5 },
  ],
};

function Component74LS195({ x, y, mode, context }: DeviceComponentProps) {
  const reg = context.state.get("reg") as number ?? 0;

  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS195">
      {mode === "run" && (
        <text x={BODY_WIDTH / 2} y={8} fill="#22c55e" fontSize={10} fontFamily="monospace" textAnchor="middle" fontWeight="bold">
          {reg.toString(16).toUpperCase()}
        </text>
      )}
    </DipPackage>
  );
}

export const IC_74LS195_DEFINITION: DeviceDefinition = {
  displayName: "74LS195",
  description: "4-Bit Parallel-Access Shift Register (16-pin DIP)",
  isBasic: false,
  category: "74xx-registers",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  getInitialState: () => ({ reg: 0, prevClk: false }),

  compute: (context: DeviceContext): ComputeResults => {
    let reg = (context.state.get("reg") as number) ?? 0;
    const prevClk = context.state.get("prevClk") as LogicValue;

    const clr = getSingleInput(context.input, "CLR");
    const clk = getSingleInput(context.input, "CLK");
    const shld = getSingleInput(context.input, "SH/LD");
    const j = getSingleInput(context.input, "J");
    const kb = getSingleInput(context.input, "KB");

    const inputA = getSingleInput(context.input, "A") === true ? 1 : 0;
    const inputB = getSingleInput(context.input, "B") === true ? 2 : 0;
    const inputC = getSingleInput(context.input, "C") === true ? 4 : 0;
    const inputD = getSingleInput(context.input, "D") === true ? 8 : 0;
    const parallelData = inputA | inputB | inputC | inputD;

    // Async clear
    if (clr === false) {
      reg = 0;
    }
    else if (isRisingEdge(prevClk, clk)) {
      if (shld === false) {
        // Load mode
        reg = parallelData;
      } else {
        // Shift mode - J/KB work like JK flip-flop for serial input
        let serialIn = 0;
        const jVal = j === true;
        const kVal = kb === false; // KB is inverted K
        const qa = (reg & 0x01) !== 0;

        if (jVal && kVal) {
          serialIn = qa ? 0 : 1; // Toggle
        } else if (jVal) {
          serialIn = 1; // Set
        } else if (kVal) {
          serialIn = 0; // Reset
        } else {
          serialIn = qa ? 1 : 0; // Hold
        }

        reg = ((reg << 1) | serialIn) & 0xF;
      }
    }

    return [{
      ticks: 0,
      output: {
        QA: (reg & 1) === 1,
        QB: (reg & 2) === 2,
        QC: (reg & 4) === 4,
        QD: (reg & 8) === 8,
        QDB: (reg & 8) === 0,
      },
      state: { reg, prevClk: clk },
    }];
  },

  Component: Component74LS195,

  testCases: {
    sequences: [
      {
        description: "Parallel load when SH/LD=L",
        steps: [
          { tick: 0, inputs: { CLR: true, "SH/LD": false, CLK: false, A: true, B: false, C: true, D: false } },
          { tick: 1, inputs: { CLR: true, "SH/LD": false, CLK: true, A: true, B: false, C: true, D: false }, expectedOutputs: { QA: true, QB: false, QC: true, QD: false } },
        ],
      },
      {
        description: "CLR (active-low) clears register",
        initialState: { reg: 0xF, prevClk: false },
        steps: [
          { tick: 0, inputs: { CLR: false, "SH/LD": true, CLK: false }, expectedOutputs: { QA: false, QB: false, QC: false, QD: false } },
        ],
      },
      {
        description: "Shift mode with J=H, KB=H (set mode)",
        initialState: { reg: 0, prevClk: false },
        steps: [
          { tick: 0, inputs: { CLR: true, "SH/LD": true, J: true, KB: true, CLK: true }, expectedOutputs: { QA: true, QB: false, QC: false, QD: false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS195 Demo",
    description: "4-bit shift register with parallel load. J/KB for serial input.",
    width: 400,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 80 },
        { id: "D1", type: "FREE_CLOCK", x: 320, y: 250, config: { period: 10 } },
        { id: "D2", type: "74LS195", x: 180, y: 180 },
        { id: "D3", type: "LED", x: 340, y: 100 },
        { id: "D4", type: "LED", x: 340, y: 140 },
        { id: "D5", type: "LED", x: 340, y: 180 },
        { id: "D6", type: "LED", x: 340, y: 220 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "CLR" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "SH/LD" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "J" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "KB" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "CLK" } },
        { from: { deviceId: "D2", pinName: "QA" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "QB" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "QC" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "QD" }, to: { deviceId: "D6", pinName: "IN" } },
      ],
    },
  },
};
