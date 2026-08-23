"use client";

/**
 * 74LS97 - 6-Bit Binary Rate Multiplier
 * 16-pin DIP package
 *
 * Pinout:
 * 1: B      16: VCC (not simulated)
 * 2: C      15: A
 * 3: D      14: CLR
 * 4: E      13: STRB
 * 5: F      12: EN
 * 6: Z      11: CLK
 * 7: Y      10: UNITY
 * 8: GND     9: CAS
 *
 * Rate multiplier: outputs pulses at rate = input/64 of clock
 * - A,B,C,D,E,F: 6-bit rate input (0-63)
 * - CLK: Clock input
 * - CLR: Active-low clear
 * - EN: Enable input
 * - STRB: Strobe (enables Y output)
 * - Z: Rate output
 * - Y: Gated output (Z AND STRB)
 * - UNITY: High when count = 63
 * - CAS: Cascade output for chaining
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

const PIN_TABLE: DipPinTable = {
  pinCount: 16,
  left: [
    { name: "B", slot: -3.5 },
    { name: "C", slot: -2.5 },
    { name: "D", slot: -1.5 },
    { name: "E", slot: -0.5 },
    { name: "F", slot: 0.5 },
    { name: "Z", slot: 1.5, kind: "output" },
    { name: "Y", slot: 2.5, kind: "output" },
  ],
  right: [
    { name: "A", slot: -3.5 },
    { name: "CLR", slot: -2.5 },
    { name: "STRB", slot: -1.5 },
    { name: "EN", slot: -0.5 },
    { name: "CLK", slot: 0.5 },
    { name: "UNITY", slot: 1.5, kind: "output" },
    { name: "CAS", slot: 2.5, kind: "output" },
  ],
};

function Component74LS97({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS97" sublabel="6-bit Rate" />
  );
}

export const IC_74LS97_DEFINITION: DeviceDefinition = {
  displayName: "74LS97",
  description: "6-Bit Binary Rate Multiplier (16-pin DIP)",
  isBasic: false,
  category: "74xx-registers",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  getInitialState: () => ({
    count: 0,
    prevClk: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let count = (context.state.get("count") as number) ?? 0;
    const prevClk = context.state.get("prevClk") as LogicValue;

    const clr = getSingleInput(context.input, "CLR");
    const clk = getSingleInput(context.input, "CLK");
    const en = getSingleInput(context.input, "EN");
    const strb = getSingleInput(context.input, "STRB");

    // 6-bit rate input
    const a = getSingleInput(context.input, "A") === true ? 1 : 0;
    const b = getSingleInput(context.input, "B") === true ? 2 : 0;
    const c = getSingleInput(context.input, "C") === true ? 4 : 0;
    const d = getSingleInput(context.input, "D") === true ? 8 : 0;
    const e = getSingleInput(context.input, "E") === true ? 16 : 0;
    const f = getSingleInput(context.input, "F") === true ? 32 : 0;
    const rate = a + b + c + d + e + f;

    // CLR is active-low
    if (clr === false) {
      count = 0;
    } else if (isRisingEdge(prevClk, clk) && en === true) {
      count = (count + 1) % 64;
    }

    // Rate multiplier logic:
    // Z output is high when count < rate
    // This produces 'rate' pulses per 64 clock cycles
    const z = count < rate;
    const unity = count === 63;
    const cas = count === 63 && en === true;
    const y = z && strb === true;

    return [{
      ticks: 0,
      output: {
        "Z": z,
        "Y": y,
        "UNITY": unity,
        "CAS": cas,
      },
      state: {
        count,
        prevClk: clk,
      },
    }];
  },

  Component: Component74LS97,

  testCases: {
    sequences: [
      {
        description: "CLR=L clears counter to 0",
        initialState: { count: 32, prevClk: false },
        steps: [
          { tick: 0, inputs: { CLR: false, EN: true, CLK: false, A: true }, expectedOutputs: { Z: true, UNITY: false } },
        ],
      },
      {
        description: "Rate=1: Z high only when count=0",
        initialState: { count: 0, prevClk: false },
        steps: [
          { tick: 0, inputs: { CLR: true, EN: true, CLK: false, A: true, B: false, C: false, D: false, E: false, F: false }, expectedOutputs: { Z: true } },
          { tick: 1, inputs: { CLR: true, EN: true, CLK: true, A: true, B: false, C: false, D: false, E: false, F: false }, expectedOutputs: { Z: false } },
        ],
      },
      {
        description: "UNITY high when count=63",
        initialState: { count: 62, prevClk: false },
        steps: [
          { tick: 0, inputs: { CLR: true, EN: true, CLK: true, A: false, B: false }, expectedOutputs: { UNITY: true } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS97 Demo",
    description: "6-bit binary rate multiplier. Rate input sets pulses per 64 clocks.",
    width: 400,
    height: 400,
    schematic: {
      version: 1,
      nextDeviceId: 7,
      devices: [
        { id: "D0", type: "VCC", x: 300, y: 80 },
        { id: "D1", type: "FREE_CLOCK", x: 280, y: 200, config: { period: 4 } },
        { id: "D2", type: "DIP_SWITCH", x: 50, y: 150, config: { switchCount: 6 } },
        { id: "D3", type: "74LS97", x: 180, y: 200 },
        { id: "D4", type: "LED", x: 80, y: 240 },
        { id: "D5", type: "LED", x: 80, y: 290 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "CLR" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "EN" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "STRB" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "CLK" } },
        { from: { deviceId: "D2", pinName: "Q0" }, to: { deviceId: "D3", pinName: "A" } },
        { from: { deviceId: "D2", pinName: "Q1" }, to: { deviceId: "D3", pinName: "B" } },
        { from: { deviceId: "D2", pinName: "Q2" }, to: { deviceId: "D3", pinName: "C" } },
        { from: { deviceId: "D2", pinName: "Q3" }, to: { deviceId: "D3", pinName: "D" } },
        { from: { deviceId: "D2", pinName: "Q4" }, to: { deviceId: "D3", pinName: "E" } },
        { from: { deviceId: "D2", pinName: "Q5" }, to: { deviceId: "D3", pinName: "F" } },
        { from: { deviceId: "D3", pinName: "Z" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "Y" }, to: { deviceId: "D5", pinName: "IN" } },
      ],
    },
  },
};
