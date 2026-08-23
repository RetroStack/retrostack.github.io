"use client";

/**
 * 74LS166 - 8-Bit Parallel-Load Shift Register
 * 16-pin DIP package (real IC pinout)
 * Parallel-in, serial-out shift register with async clear
 *
 * Pinout:
 * 1: SER    16: VCC (not simulated)
 * 2: A      15: SH/LD
 * 3: B      14: H
 * 4: C      13: QH
 * 5: D      12: G
 * 6: CLK    11: F
 * 7: INH    10: E
 * 8: GND     9: CLR
 *
 * SER = Serial input
 * A-H = Parallel data inputs
 * QH = Serial output
 * SH/LD = Shift/Load control (H=shift, L=load)
 * CLK = Clock (positive-edge)
 * INH = Clock inhibit (active-high)
 * CLR = Clear (active-low, asynchronous)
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
    { name: "SER", slot: -3.5 },
    { name: "A", slot: -2.5 },
    { name: "B", slot: -1.5 },
    { name: "C", slot: -0.5 },
    { name: "D", slot: 0.5 },
    { name: "CLK", slot: 1.5 },
    { name: "INH", slot: 2.5 },
  ],
  right: [
    { name: "SH/LD", slot: -3.5 },
    { name: "H", slot: -2.5 },
    { name: "QH", slot: -1.5, kind: "output" },
    { name: "G", slot: -0.5 },
    { name: "F", slot: 0.5 },
    { name: "E", slot: 1.5 },
    { name: "CLR", slot: 2.5 },
  ],
};

function Component74LS166({ x, y, mode, context }: DeviceComponentProps) {
  // Get register value for display
  const register = context.state.get("register") as number ?? 0;

  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS166">
      {mode === "run" && (
        <text x={BODY_WIDTH / 2} y={8} fill="#22c55e" fontSize={10} fontFamily="monospace" textAnchor="middle" fontWeight="bold">
          {register.toString(16).toUpperCase().padStart(2, '0')}
        </text>
      )}
    </DipPackage>
  );
}

export const IC_74LS166_DEFINITION: DeviceDefinition = {
  displayName: "74LS166",
  description: "8-Bit Parallel-Load Shift Register (16-pin DIP)",
  isBasic: false,
  category: "74xx-registers",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  getInitialState: () => ({
    register: 0,
    prevClk: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let register = (context.state.get("register") as number) ?? 0;
    const prevClk = context.state.get("prevClk") as LogicValue;

    const clr = getSingleInput(context.input, "CLR");
    const clk = getSingleInput(context.input, "CLK");
    const inh = getSingleInput(context.input, "INH");
    const shld = getSingleInput(context.input, "SH/LD");
    const ser = getSingleInput(context.input, "SER");

    // Get parallel data
    const a = getSingleInput(context.input, "A") === true ? 0x01 : 0;
    const b = getSingleInput(context.input, "B") === true ? 0x02 : 0;
    const c = getSingleInput(context.input, "C") === true ? 0x04 : 0;
    const d = getSingleInput(context.input, "D") === true ? 0x08 : 0;
    const e = getSingleInput(context.input, "E") === true ? 0x10 : 0;
    const f = getSingleInput(context.input, "F") === true ? 0x20 : 0;
    const g = getSingleInput(context.input, "G") === true ? 0x40 : 0;
    const h = getSingleInput(context.input, "H") === true ? 0x80 : 0;
    const parallelData = a | b | c | d | e | f | g | h;

    // Asynchronous clear (active-low)
    if (clr === false) {
      register = 0;
    }
    // Clock operations (when not inhibited)
    else if (inh !== true && isRisingEdge(prevClk, clk)) {
      if (shld === false) {
        // Load mode
        register = parallelData;
      } else {
        // Shift mode - shift left, SER enters at bit 0
        register = ((register << 1) | (ser === true ? 1 : 0)) & 0xFF;
      }
    }

    // QH is bit 7 (MSB)
    const qh = (register & 0x80) !== 0;

    return [{
      ticks: 0,
      output: { QH: qh },
      state: {
        register,
        prevClk: clk,
      },
    }];
  },

  Component: Component74LS166,

  testCases: {
    sequences: [
      {
        description: "Parallel load when SH/LD=L",
        steps: [
          { tick: 0, inputs: { CLR: true, "SH/LD": false, INH: false, CLK: false, A: true, B: false, C: true, D: false, E: false, F: false, G: false, H: true, SER: false } },
          { tick: 1, inputs: { CLR: true, "SH/LD": false, INH: false, CLK: true, A: true, B: false, C: true, D: false, E: false, F: false, G: false, H: true, SER: false }, expectedOutputs: { QH: true } },
        ],
      },
      {
        description: "Shift mode when SH/LD=H",
        initialState: { register: 0x80, prevClk: false },
        steps: [
          { tick: 0, inputs: { CLR: true, "SH/LD": true, INH: false, CLK: true, SER: false }, expectedOutputs: { QH: false } },
        ],
      },
      {
        description: "CLR (active-low) clears register",
        initialState: { register: 0xFF, prevClk: false },
        steps: [
          { tick: 0, inputs: { CLR: false, "SH/LD": true, INH: false, CLK: false, SER: false }, expectedOutputs: { QH: false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS166 Demo",
    description: "8-bit parallel-load shift register. SH/LD selects shift or load.",
    width: 450,
    height: 380,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "VCC", x: 350, y: 230 },
        { id: "D1", type: "GND", x: 60, y: 250 },
        { id: "D2", type: "DIP_SWITCH", x: 50, y: 90, config: { switchCount: 4 } },
        { id: "D3", type: "FREE_CLOCK", x: 60, y: 200, config: { period: 10 } },
        { id: "D4", type: "74LS166", x: 200, y: 180 },
        { id: "D5", type: "LED", x: 340, y: 120 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D4", pinName: "CLR" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D4", pinName: "SH/LD" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D4", pinName: "INH" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D4", pinName: "SER" } },
        { from: { deviceId: "D2", pinName: "Q0" }, to: { deviceId: "D4", pinName: "A" } },
        { from: { deviceId: "D2", pinName: "Q1" }, to: { deviceId: "D4", pinName: "B" } },
        { from: { deviceId: "D2", pinName: "Q2" }, to: { deviceId: "D4", pinName: "C" } },
        { from: { deviceId: "D2", pinName: "Q3" }, to: { deviceId: "D4", pinName: "D" } },
        { from: { deviceId: "D3", pinName: "OUT" }, to: { deviceId: "D4", pinName: "CLK" } },
        { from: { deviceId: "D4", pinName: "QH" }, to: { deviceId: "D5", pinName: "IN" } },
      ],
    },
  },
};
