"use client";

/**
 * 74LS167 - Synchronous Decade Rate Multiplier
 * 16-pin DIP package
 *
 * Pinout:
 * 1: B      16: VCC (not simulated)
 * 2: C      15: A
 * 3: D      14: CLR
 * 4: SET9   13: STRB
 * 5: Z      12: EN
 * 6: Y      11: CLK
 * 7: NC     10: UNITY
 * 8: GND     9: CAS
 *
 * Rate multiplier: outputs pulses at rate = input/10 of clock
 * - A,B,C,D: 4-bit rate input (0-9 for decade)
 * - CLK: Clock input
 * - CLR: Active-low clear
 * - EN: Enable input
 * - STRB: Strobe (enables Y output)
 * - Z: Rate output
 * - Y: Gated output (Z AND STRB)
 * - UNITY: High when count = 9
 * - CAS: Cascade output for chaining
 * - SET9: Sets counter to 9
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
    { name: "SET9", slot: -0.5 },
    { name: "Z", slot: 0.5, kind: "output" },
    { name: "Y", slot: 1.5, kind: "output" },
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

export const IC_74LS167_DEFINITION = defineDipDevice({
  displayName: "74LS167",
  description: "Synchronous Decade Rate Multiplier (16-pin DIP)",
  category: "74xx-special",
  table: PIN_TABLE,
  sublabel: "Rate Mult",

  getInitialState: () => ({
    count: 0,
    prevClk: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let count = (context.state.get("count") as number) ?? 0;
    const prevClk = context.state.get("prevClk") as LogicValue;

    const clr = getSingleInput(context.input, "CLR");
    const set9 = getSingleInput(context.input, "SET9");
    const clk = getSingleInput(context.input, "CLK");
    const en = getSingleInput(context.input, "EN");
    const strb = getSingleInput(context.input, "STRB");

    // Rate input (BCD decade: 0-9)
    const a = getSingleInput(context.input, "A") === true ? 1 : 0;
    const b = getSingleInput(context.input, "B") === true ? 2 : 0;
    const c = getSingleInput(context.input, "C") === true ? 4 : 0;
    const d = getSingleInput(context.input, "D") === true ? 8 : 0;
    const rate = Math.min(a + b + c + d, 9); // Clamp to 0-9 for decade

    // CLR is active-low
    if (clr === false) {
      count = 0;
    } else if (set9 === true) {
      count = 9;
    } else if (isRisingEdge(prevClk, clk) && en === true) {
      count = (count + 1) % 10;
    }

    // Rate multiplier logic:
    // Z output is high when count < rate
    // This produces 'rate' pulses per 10 clock cycles
    const z = count < rate;
    const unity = count === 9;
    const cas = count === 9 && en === true;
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
        description: "CLR=L clears counter to 0",
        initialState: { count: 5, prevClk: false },
        steps: [
          { tick: 0, inputs: { CLR: false, EN: true, CLK: false, A: true }, expectedOutputs: { Z: true, UNITY: false } },
        ],
      },
      {
        // SET9 is driven: left open it floats HIGH, as a TTL input does, and
        // holds the count at 9. This case left it open and so could not see
        // count 0. The clock pin floats HIGH until driven, so the last clock
        // level seen is HIGH.
        description: "Rate=1: Z high only when count=0",
        initialState: { count: 0, prevClk: true },
        steps: [
          { tick: 0, inputs: { SET9: false, CLR: true, EN: true, CLK: false, A: true, B: false, C: false, D: false }, expectedOutputs: { Z: true } },
          { tick: 1, inputs: { SET9: false, CLR: true, EN: true, CLK: true, A: true, B: false, C: false, D: false }, expectedOutputs: { Z: false } },
        ],
      },
      {
        // Counted to, with SET9 held low. This case too left SET9 open, and
        // passed because the open input had set the count to 9 by itself.
        description: "UNITY high when count=9",
        initialState: { count: 8, prevClk: true },
        steps: [
          { tick: 0, inputs: { SET9: false, CLR: true, EN: true, CLK: false, A: false, B: false }, expectedOutputs: { UNITY: false } },
          { tick: 1, inputs: { CLK: true }, expectedOutputs: { UNITY: true } },
        ],
      },
      {
        description: "SET9 high sets the count to 9, whatever the clock does",
        initialState: { count: 3, prevClk: true },
        steps: [
          { tick: 0, inputs: { SET9: true, CLR: true, EN: true, CLK: false }, expectedOutputs: { UNITY: true } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS167 Demo",
    description: "Decade rate multiplier. Rate input sets pulses per 10 clocks.",
    width: 400,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        // SET9 is tied low: left open it floats HIGH and the count never leaves 9.
        { id: "D6", type: "GND", x: 110, y: 300 },
        { id: "D0", type: "VCC", x: 300, y: 80 },
        { id: "D1", type: "FREE_CLOCK", x: 280, y: 180, config: { period: 4 } },
        { id: "D2", type: "DIP_SWITCH", x: 50, y: 120, config: { switchCount: 4 } },
        { id: "D3", type: "74LS167", x: 180, y: 180 },
        { id: "D4", type: "LED", x: 80, y: 200 },
        { id: "D5", type: "LED", x: 80, y: 250 },
      ],
      connections: [
        { from: { deviceId: "D6", pinName: "OUT" }, to: { deviceId: "D3", pinName: "SET9" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "CLR" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "EN" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "STRB" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "CLK" } },
        { from: { deviceId: "D2", pinName: "Q0" }, to: { deviceId: "D3", pinName: "A" } },
        { from: { deviceId: "D2", pinName: "Q1" }, to: { deviceId: "D3", pinName: "B" } },
        { from: { deviceId: "D2", pinName: "Q2" }, to: { deviceId: "D3", pinName: "C" } },
        { from: { deviceId: "D2", pinName: "Q3" }, to: { deviceId: "D3", pinName: "D" } },
        { from: { deviceId: "D3", pinName: "Z" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "Y" }, to: { deviceId: "D5", pinName: "IN" } },
      ],
    },
  },
});
