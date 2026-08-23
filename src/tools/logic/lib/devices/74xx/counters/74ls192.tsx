"use client";

/**
 * 74LS192 - Up/Down BCD Decade Counter with Clear
 * 16-pin DIP package (real IC pinout)
 * Separate up and down clock inputs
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
 * UP = Count up clock (positive-edge)
 * DOWN = Count down clock (positive-edge)
 * LOAD = Async parallel load (active-low)
 * CLR = Async clear (active-high)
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

function Component74LS192({ x, y, mode, context }: DeviceComponentProps) {
  const count = context.state.get("count") as number ?? 0;

  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS192">
      {mode === "run" && (
        <text x={BODY_WIDTH / 2} y={8} fill="#22c55e" fontSize={10} fontFamily="monospace" textAnchor="middle" fontWeight="bold">
          {count}
        </text>
      )}
    </DipPackage>
  );
}

export const IC_74LS192_DEFINITION: DeviceDefinition = {
  displayName: "74LS192",
  description: "Up/Down BCD Decade Counter (16-pin DIP)",
  isBasic: false,
  category: "74xx-counters",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  getInitialState: () => ({ count: 0, prevUp: false, prevDown: false }),

  compute: (context: DeviceContext): ComputeResults => {
    let count = (context.state.get("count") as number) ?? 0;
    const prevUp = context.state.get("prevUp") as LogicValue;
    const prevDown = context.state.get("prevDown") as LogicValue;

    const clr = getSingleInput(context.input, "CLR");
    const load = getSingleInput(context.input, "LOAD");
    const up = getSingleInput(context.input, "UP");
    const down = getSingleInput(context.input, "DOWN");

    const a = getSingleInput(context.input, "A") === true ? 1 : 0;
    const b = getSingleInput(context.input, "B") === true ? 2 : 0;
    const c = getSingleInput(context.input, "C") === true ? 4 : 0;
    const d = getSingleInput(context.input, "D") === true ? 8 : 0;
    const loadData = Math.min(a | b | c | d, 9);

    // Async clear
    if (clr === true) {
      count = 0;
    }
    // Async load
    else if (load === false) {
      count = loadData;
    }
    // Count up
    else if (isRisingEdge(prevUp, up) && down === true) {
      count = count >= 9 ? 0 : count + 1;
    }
    // Count down
    else if (isRisingEdge(prevDown, down) && up === true) {
      count = count <= 0 ? 9 : count - 1;
    }

    // CO goes low when count=9 and UP is high
    const co = !(count === 9 && up === true);
    // BO goes low when count=0 and DOWN is high
    const bo = !(count === 0 && down === true);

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
      state: { count, prevUp: up, prevDown: down },
    }];
  },

  Component: Component74LS192,

  testCases: {
    sequences: [
      {
        description: "Counts up on UP rising edge (BCD: 0-9)",
        steps: [
          { tick: 0, inputs: { CLR: false, LOAD: true, UP: false, DOWN: true } },
          { tick: 1, inputs: { CLR: false, LOAD: true, UP: true, DOWN: true }, expectedOutputs: { QA: true, QB: false, QC: false, QD: false } },
        ],
      },
      {
        description: "CLR (active-high) clears counter",
        initialState: { count: 5, prevUp: true, prevDown: true },
        steps: [
          { tick: 0, inputs: { CLR: true, LOAD: true, UP: true, DOWN: true }, expectedOutputs: { QA: false, QB: false, QC: false, QD: false } },
        ],
      },
      {
        description: "Async load when LOAD=L",
        steps: [
          { tick: 0, inputs: { CLR: false, LOAD: false, UP: true, DOWN: true, A: false, B: true, C: true, D: false }, expectedOutputs: { QA: false, QB: true, QC: true, QD: false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS192 Demo",
    description: "BCD up/down counter with separate UP and DOWN clocks.",
    width: 400,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "GND", x: 320, y: 100 },
        { id: "D1", type: "VCC", x: 60, y: 140 },
        { id: "D2", type: "FREE_CLOCK", x: 60, y: 190, config: { period: 10 } },
        { id: "D3", type: "74LS192", x: 180, y: 180 },
        { id: "D4", type: "LED", x: 80, y: 100 },
        { id: "D5", type: "LED", x: 80, y: 220 },
        { id: "D6", type: "LED", x: 80, y: 260 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "CLR" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "LOAD" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "DOWN" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D3", pinName: "UP" } },
        { from: { deviceId: "D3", pinName: "QA" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "QC" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "QD" }, to: { deviceId: "D6", pinName: "IN" } },
      ],
    },
  },
};
