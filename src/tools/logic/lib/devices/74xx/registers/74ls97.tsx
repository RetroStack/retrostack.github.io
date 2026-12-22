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
 * Rate multiplier: of every 64 clocks, passes as many to Z as the rate
 * inputs say, spread through the cycle (a pulse is a clock's low half)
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

import type { DeviceContext, LogicValue, ComputeResults } from "@/tools/logic/lib/types";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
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

export const IC_74LS97_DEFINITION = defineDipDevice({
  displayName: "74LS97",
  description: "6-Bit Binary Rate Multiplier (16-pin DIP)",
  category: "74xx-registers",
  table: PIN_TABLE,
  sublabel: "6-bit Rate",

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

    // Of every 64 clocks, as many are passed to Z as the rate says, spread
    // through the cycle. Each rate input has a gate that the counter opens:
    // F's, of weight 32, at every count whose lowest bit is 0; E's where the
    // lowest 0 is bit 1; down to A's, at 31 alone. No two are open at once
    // and none at 63. A pulse is the low half of the clock in an open period
    // (National 5497/DM7497, Functional Description).
    //
    // Z was high while the count was below the rate: one long pulse a cycle,
    // whatever the rate, so what Z clocked advanced once in 64 clocks.
    const lowestZero = Math.log2((~count & (count + 1)) & 0x3f);
    const gateOpen = count < 63 && ((rate >> (5 - lowestZero)) & 1) === 1;
    const z = gateOpen && clk === false;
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

  testCases: {
    sequences: [
      {
        // The gate of F is open at every even count, so Z shows the count is back at zero.
        description: "CLR=L clears counter to 0",
        initialState: { count: 33, prevClk: false },
        steps: [
          { tick: 0, inputs: { CLR: false, EN: true, CLK: false, A: false, B: false, C: false, D: false, E: false, F: true }, expectedOutputs: { Z: true, UNITY: false } },
        ],
      },
      {
        description: "F, of weight 32, passes every other clock: the low half of each even count",
        initialState: { count: 0, prevClk: false },
        steps: [
          { tick: 0, inputs: { CLR: true, EN: true, CLK: false, A: false, B: false, C: false, D: false, E: false, F: true }, expectedOutputs: { Z: true } },
          { tick: 1, inputs: { CLK: true }, expectedOutputs: { Z: false } },
          { tick: 2, inputs: { CLK: false }, expectedOutputs: { Z: false } },
          { tick: 3, inputs: { CLK: true }, expectedOutputs: { Z: false } },
          { tick: 4, inputs: { CLK: false }, expectedOutputs: { Z: true } },
        ],
      },
      {
        description: "A, of weight 1, passes one clock in 64: the low half of count 31",
        initialState: { count: 30, prevClk: false },
        steps: [
          { tick: 0, inputs: { CLR: true, EN: true, CLK: false, A: true, B: false, C: false, D: false, E: false, F: false }, expectedOutputs: { Z: false } },
          { tick: 1, inputs: { CLK: true }, expectedOutputs: { Z: false } },
          { tick: 2, inputs: { CLK: false }, expectedOutputs: { Z: true } },
          { tick: 3, inputs: { CLK: true }, expectedOutputs: { Z: false } },
          { tick: 4, inputs: { CLK: false }, expectedOutputs: { Z: false } },
        ],
      },
      {
        description: "No pulse with the counter at all ones, whatever the rate",
        initialState: { count: 63, prevClk: false },
        steps: [
          { tick: 0, inputs: { CLR: true, EN: true, CLK: false, A: true, B: true, C: true, D: true, E: true, F: true }, expectedOutputs: { Z: false, UNITY: true } },
        ],
      },
      {
        description: "Y is Z gated by STRB",
        initialState: { count: 0, prevClk: false },
        steps: [
          { tick: 0, inputs: { CLR: true, EN: true, STRB: false, CLK: false, A: false, B: false, C: false, D: false, E: false, F: true }, expectedOutputs: { Z: true, Y: false } },
          { tick: 1, inputs: { STRB: true }, expectedOutputs: { Z: true, Y: true } },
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
    description: "6-bit binary rate multiplier. The switches set how many of every 64 clocks are passed to Z.",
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
});
