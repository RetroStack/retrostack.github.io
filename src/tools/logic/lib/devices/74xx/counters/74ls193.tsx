"use client";

/**
 * 74LS193 - Synchronous 4-Bit Up/Down Binary Counter with Clear
 * 16-pin DIP package (real IC pinout)
 * Presettable up/down counter with separate count-up and count-down clocks
 *
 * Pinout:
 * 1: B      16: VCC (not simulated)
 * 2: QB     15: A
 * 3: QA     14: CLR
 * 4: DOWN   13: BO (Borrow Out)
 * 5: UP     12: CO (Carry Out)
 * 6: QC     11: LOAD
 * 7: QD     10: C
 * 8: GND     9: D
 *
 * UP/DOWN are clock inputs (positive-edge triggered)
 * LOAD is active-low parallel load
 * CLR is active-high asynchronous clear
 * CO active-low when count=15 and UP clocks
 * BO active-low when count=0 and DOWN clocks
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
    { name: "B", slot: -3.5 },
    { name: "QB", slot: -2.5, kind: "output" },
    { name: "QA", slot: -1.5, kind: "output" },
    { name: "DOWN", slot: -0.5 },
    { name: "UP", slot: 0.5 },
    { name: "QC", slot: 1.5, kind: "output" },
    { name: "QD", slot: 2.5, kind: "output" },
  ],
  right: [
    { name: "A", slot: -3.5 },
    { name: "CLR", slot: -2.5 },
    { name: "BO", slot: -1.5, kind: "output" },
    { name: "CO", slot: -0.5, kind: "output" },
    { name: "LOAD", slot: 0.5 },
    { name: "C", slot: 1.5 },
    { name: "D", slot: 2.5 },
  ],
};

function Component74LS193({ x, y, mode, context }: DeviceComponentProps) {
  // Show counter value
  const count = context.state.get("count") as number ?? 0;

  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS193">
      {mode === "run" && (
        <text x={BODY_WIDTH / 2} y={8} fill="#22c55e" fontSize={10} fontFamily="monospace" textAnchor="middle" fontWeight="bold">
          {count.toString(16).toUpperCase()}
        </text>
      )}
    </DipPackage>
  );
}

export const IC_74LS193_DEFINITION: DeviceDefinition = {
  displayName: "74LS193",
  description: "4-Bit Up/Down Binary Counter with Clear (16-pin DIP)",
  isBasic: false,
  category: "74xx-counters",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  getInitialState: () => ({
    count: 0,
    prevUp: true,
    prevDown: true,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let count = (context.state.get("count") as number) ?? 0;
    const prevUp = context.state.get("prevUp") as LogicValue;
    const prevDown = context.state.get("prevDown") as LogicValue;

    const up = getSingleInput(context.input, "UP");
    const down = getSingleInput(context.input, "DOWN");
    const clr = getSingleInput(context.input, "CLR");
    const load = getSingleInput(context.input, "LOAD");

    // Asynchronous clear (active-high)
    if (clr === true) {
      count = 0;
    }
    // Parallel load (active-low) - takes priority over counting
    else if (load === false) {
      const a = getSingleInput(context.input, "A") === true ? 1 : 0;
      const b = getSingleInput(context.input, "B") === true ? 2 : 0;
      const c = getSingleInput(context.input, "C") === true ? 4 : 0;
      const d = getSingleInput(context.input, "D") === true ? 8 : 0;
      count = a | b | c | d;
    }
    // Count up (positive-edge triggered)
    else if (isRisingEdge(prevUp, up)) {
      count = (count + 1) & 0xF;
    }
    // Count down (positive-edge triggered)
    else if (isRisingEdge(prevDown, down)) {
      count = (count - 1) & 0xF;
    }

    // Carry out: active-low when count=15 and UP is low
    const co = !(count === 15 && up === false);
    // Borrow out: active-low when count=0 and DOWN is low
    const bo = !(count === 0 && down === false);

    return [{
      ticks: 0,
      output: {
        QA: (count & 1) === 1,
        QB: (count & 2) === 2,
        QC: (count & 4) === 4,
        QD: (count & 8) === 8,
        CO: co,
        BO: bo,
      },
      state: {
        count,
        prevUp: up,
        prevDown: down,
      },
    }];
  },

  Component: Component74LS193,

  testCases: {
    sequences: [
      {
        description: "Counts up on UP rising edge",
        steps: [
          { tick: 0, inputs: { CLR: false, LOAD: true, UP: false, DOWN: true } },
          { tick: 1, inputs: { CLR: false, LOAD: true, UP: true, DOWN: true }, expectedOutputs: { QA: true, QB: false, QC: false, QD: false } },
          { tick: 2, inputs: { CLR: false, LOAD: true, UP: false, DOWN: true } },
          { tick: 3, inputs: { CLR: false, LOAD: true, UP: true, DOWN: true }, expectedOutputs: { QA: false, QB: true, QC: false, QD: false } },
        ],
      },
      {
        description: "CLR (active-high) clears counter",
        initialState: { count: 15, prevUp: true, prevDown: true },
        steps: [
          { tick: 0, inputs: { CLR: true, LOAD: true, UP: true, DOWN: true }, expectedOutputs: { QA: false, QB: false, QC: false, QD: false } },
        ],
      },
      {
        description: "Parallel load when LOAD=L",
        steps: [
          { tick: 0, inputs: { CLR: false, LOAD: false, UP: true, DOWN: true, A: true, B: false, C: true, D: false }, expectedOutputs: { QA: true, QB: false, QC: true, QD: false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS193 Demo",
    description: "4-bit up/down counter. UP and DOWN are separate clock inputs.",
    width: 450,
    height: 400,
    schematic: {
      version: 1,
      nextDeviceId: 10,
      devices: [
        { id: "D0", type: "GND", x: 310, y: 120 },
        { id: "D1", type: "VCC", x: 310, y: 200 },
        { id: "D2", type: "FREE_CLOCK", x: 60, y: 180, config: { period: 10 } },
        { id: "D3", type: "VCC", x: 60, y: 160 },
        { id: "D4", type: "74LS193", x: 200, y: 200 },
        { id: "D5", type: "LED", x: 80, y: 135 },
        { id: "D6", type: "LED", x: 80, y: 250 },
        { id: "D7", type: "LED", x: 80, y: 285 },
        { id: "D8", type: "LED", x: 80, y: 165 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D4", pinName: "CLR" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D4", pinName: "LOAD" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D4", pinName: "UP" } },
        { from: { deviceId: "D3", pinName: "OUT" }, to: { deviceId: "D4", pinName: "DOWN" } },
        { from: { deviceId: "D4", pinName: "QA" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D4", pinName: "QB" }, to: { deviceId: "D8", pinName: "IN" } },
        { from: { deviceId: "D4", pinName: "QC" }, to: { deviceId: "D6", pinName: "IN" } },
        { from: { deviceId: "D4", pinName: "QD" }, to: { deviceId: "D7", pinName: "IN" } },
      ],
    },
  },
};
