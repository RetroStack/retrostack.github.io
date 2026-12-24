"use client";

/**
 * 74LS124 - Dual Voltage-Controlled Oscillator
 * 16-pin DIP package
 *
 * Pinout:
 * 1: 1CX    16: VCC (not simulated)
 * 2: 1RNG   15: 2CX
 * 3: 1FC    14: 2RNG
 * 4: 1OE    13: 2FC
 * 5: 1Z     12: 2OE
 * 6: 1ZB    11: 2Z
 * 7: 2ZB    10: NC
 * 8: GND     9: NC
 *
 * In simulation: simplified model
 * - OE (active-low): Output enable
 * - FC (Frequency Control): When low, oscillator runs
 * - RNG: Range control (not simulated - use config for period)
 * - Z/ZB: Complementary outputs
 */

import type { DeviceContext, LogicValue, ComputeResults } from "@/tools/logic/lib/types";
import type { ConfigMetadata } from "@/tools/logic/lib/devices/device-definition";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput } from "@/tools/logic/lib/utils";
import { TICK_DRIVEN_CONFIG, TICK_DRIVEN_METADATA, TICK_INPUT } from "@/tools/logic/lib/devices/shared/tick-driven";

const PIN_TABLE: DipPinTable = {
  pinCount: 16,
  left: [
    { name: "1CX", slot: -3.5 },
    { name: "1RNG", slot: -2.5 },
    { name: "1FC", slot: -1.5 },
    { name: "1OE", slot: -0.5 },
    { name: "1Z", slot: 0.5, kind: "output", initiator: true },
    { name: "1ZB", slot: 1.5, kind: "output", initiator: true },
    { name: "2ZB", slot: 2.5, kind: "output", initiator: true },
  ],
  right: [
    { name: "2CX", slot: -3.5 },
    { name: "2RNG", slot: -2.5 },
    { name: "2FC", slot: -1.5 },
    { name: "2OE", slot: -0.5 },
    { name: "2Z", slot: 0.5, kind: "output", initiator: true },
  ],
};

export const IC_74LS124_DEFINITION = defineDipDevice({
  displayName: "74LS124",
  description: "Dual Voltage-Controlled Oscillator (16-pin DIP)",
  category: "74xx-special",
  table: PIN_TABLE,
  sublabel: "Dual VCO",

  getInitialState: () => ({
    counter1: 0,
    counter2: 0,
    out1: false,
    out2: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let counter1 = (context.state.get("counter1") as number) ?? 0;
    let counter2 = (context.state.get("counter2") as number) ?? 0;
    let out1 = (context.state.get("out1") as boolean) ?? false;
    let out2 = (context.state.get("out2") as boolean) ?? false;

    const fc1 = getSingleInput(context.input, "1FC");
    const fc2 = getSingleInput(context.input, "2FC");
    const oe1 = getSingleInput(context.input, "1OE");
    const oe2 = getSingleInput(context.input, "2OE");

    const period1 = (context.config.get("period1") as number) ?? 10;
    const period2 = (context.config.get("period2") as number) ?? 10;
    const halfPeriod1 = Math.floor(period1 / 2);
    const halfPeriod2 = Math.floor(period2 / 2);

    // The oscillators advance on the tick, and their state is handed back
    // only by the compute that advanced it (see tick-driven.ts). They
    // advanced on every compute, and a result a tick later is not a compute:
    // with the inputs held nothing ran, and the outputs stood still.
    const tick = context.input.has(TICK_INPUT);
    const state: Record<string, unknown> = {};

    // VCO1: FC=L enables oscillation
    if (tick && fc1 === false) {
      counter1 = (counter1 + 1) % period1;
      out1 = counter1 < halfPeriod1;
      Object.assign(state, { counter1, out1 });
    }

    // VCO2: FC=L enables oscillation
    if (tick && fc2 === false) {
      counter2 = (counter2 + 1) % period2;
      out2 = counter2 < halfPeriod2;
      Object.assign(state, { counter2, out2 });
    }

    // Output enable (active-low)
    const z1: LogicValue = oe1 === false ? out1 : null;
    const z1b: LogicValue = oe1 === false ? !out1 : null;
    const z2: LogicValue = oe2 === false ? out2 : null;
    const z2b: LogicValue = oe2 === false ? !out2 : null;

    return [{
      ticks: 0,
      output: {
        "1Z": z1,
        "1ZB": z1b,
        "2Z": z2,
        "2ZB": z2b,
      },
      state,
    }];
  },

  testCases: {
    sequences: [
      {
        description: "OE=H disables outputs (high-Z)",
        initialState: { counter1: 0, counter2: 0, out1: true, out2: true },
        steps: [
          { tick: 0, inputs: { "1OE": true, "1FC": false, "2OE": true, "2FC": false }, expectedOutputs: { "1Z": null, "2Z": null } },
        ],
      },
      {
        description: "Oscillates by itself with the inputs held: two ticks high and two low at a period of four",
        config: { period1: 4, period2: 10 },
        initialState: { counter1: 0, counter2: 0, out1: false, out2: false },
        steps: [
          { tick: 0, inputs: { "1OE": false, "1FC": false, "2OE": true, "2FC": true }, expectedOutputs: { "1Z": false, "1ZB": true } },
          { tick: 3, expectedOutputs: { "1Z": false } },
          { tick: 4, expectedOutputs: { "1Z": true, "1ZB": false } },
          { tick: 5, expectedOutputs: { "1Z": true } },
          { tick: 6, expectedOutputs: { "1Z": false } },
          { tick: 7, expectedOutputs: { "1Z": false } },
          { tick: 8, expectedOutputs: { "1Z": true } },
        ],
      },
      {
        description: "FC=H holds the oscillator where it is",
        config: { period1: 4, period2: 10 },
        initialState: { counter1: 0, counter2: 0, out1: true, out2: false },
        steps: [
          { tick: 0, inputs: { "1OE": false, "1FC": true, "2OE": true, "2FC": true }, expectedOutputs: { "1Z": true } },
          { tick: 5, expectedOutputs: { "1Z": true } },
        ],
      },
      {
        description: "OE=L, FC=L enables oscillation output",
        initialState: { counter1: 0, counter2: 0, out1: true, out2: false },
        steps: [
          { tick: 0, inputs: { "1OE": false, "1FC": false, "2OE": false, "2FC": false }, expectedOutputs: { "1Z": true, "1ZB": false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS124 Demo",
    description: "Dual VCO. OE=L enables output, FC=L enables oscillation.",
    width: 400,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "GND", x: 60, y: 100 },
        { id: "D1", type: "74LS124", x: 180, y: 180, config: { period1: 8, period2: 12 } },
        { id: "D2", type: "LED", x: 80, y: 200 },
        { id: "D3", type: "LED", x: 80, y: 250 },
        { id: "D4", type: "LED", x: 320, y: 200 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName: "1OE" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName: "1FC" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName: "2OE" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName: "2FC" } },
        { from: { deviceId: "D1", pinName: "1Z" }, to: { deviceId: "D2", pinName: "IN" } },
        { from: { deviceId: "D1", pinName: "1ZB" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D1", pinName: "2Z" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },

  extra: {
    getInitialConfig: () => ({
      period1: 10,
      period2: 10,
      ...TICK_DRIVEN_CONFIG,
    }),
    getConfigMetadata: (): ConfigMetadata => ({
      ...TICK_DRIVEN_METADATA,
      period1: { type: "integer", min: 2, max: 1000, label: "VCO1 Period", description: "Oscillation period for VCO1 in ticks" },
      period2: { type: "integer", min: 2, max: 1000, label: "VCO2 Period", description: "Oscillation period for VCO2 in ticks" },
    }),
  },
});
