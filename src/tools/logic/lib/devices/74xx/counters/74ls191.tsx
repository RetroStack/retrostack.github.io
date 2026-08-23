"use client";

/**
 * 74LS191 - Up/Down 4-Bit Binary Counter with Preset
 * 16-pin DIP package (real IC pinout)
 * Synchronous up/down counter with async load
 *
 * Pinout:
 * 1: B      16: VCC (not simulated)
 * 2: QB     15: A
 * 3: QA     14: CLK
 * 4: E      13: RCO
 * 5: D/U    12: MAX/MIN
 * 6: QC     11: LOAD
 * 7: QD     10: C
 * 8: GND     9: D
 *
 * D/U = Down/Up (H=down, L=up)
 * E = Enable (active-low)
 * LOAD = Async load (active-low)
 * RCO = Ripple clock output (pulse at terminal count)
 * MAX/MIN = Terminal count output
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
    { name: "E", slot: -0.5 },
    { name: "D/U", slot: 0.5 },
    { name: "QC", slot: 1.5, kind: "output" },
    { name: "QD", slot: 2.5, kind: "output" },
  ],
  right: [
    { name: "A", slot: -3.5 },
    { name: "CLK", slot: -2.5 },
    { name: "RCO", slot: -1.5, kind: "output" },
    { name: "MAX/MIN", slot: -0.5, kind: "output" },
    { name: "LOAD", slot: 0.5 },
    { name: "C", slot: 1.5 },
    { name: "D", slot: 2.5 },
  ],
};

function Component74LS191({ x, y, mode, context }: DeviceComponentProps) {
  const count = context.state.get("count") as number ?? 0;

  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS191">
      {mode === "run" && (
        <text x={BODY_WIDTH / 2} y={8} fill="#22c55e" fontSize={10} fontFamily="monospace" textAnchor="middle" fontWeight="bold">
          {count.toString(16).toUpperCase()}
        </text>
      )}
    </DipPackage>
  );
}

export const IC_74LS191_DEFINITION: DeviceDefinition = {
  displayName: "74LS191",
  description: "Up/Down 4-Bit Binary Counter (16-pin DIP)",
  isBasic: false,
  category: "74xx-counters",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  getInitialState: () => ({ count: 0, prevClk: false }),

  compute: (context: DeviceContext): ComputeResults => {
    let count = (context.state.get("count") as number) ?? 0;
    const prevClk = context.state.get("prevClk") as LogicValue;

    const load = getSingleInput(context.input, "LOAD");
    const clk = getSingleInput(context.input, "CLK");
    const e = getSingleInput(context.input, "E");
    const du = getSingleInput(context.input, "D/U");

    const a = getSingleInput(context.input, "A") === true ? 1 : 0;
    const b = getSingleInput(context.input, "B") === true ? 2 : 0;
    const c = getSingleInput(context.input, "C") === true ? 4 : 0;
    const d = getSingleInput(context.input, "D") === true ? 8 : 0;
    const loadData = a | b | c | d;

    // Async load
    if (load === false) {
      count = loadData;
    }
    // Count on rising edge when enabled
    else if (e === false && isRisingEdge(prevClk, clk)) {
      if (du === true) {
        count = (count - 1 + 16) & 0xF; // Count down
      } else {
        count = (count + 1) & 0xF; // Count up
      }
    }

    // MAX/MIN is high at terminal count
    const terminalCount = du === true ? count === 0 : count === 15;
    const maxMin = terminalCount && e === false;
    // RCO pulses low at terminal count when CLK is high
    const rco = !(terminalCount && e === false && clk === true);

    return [{
      ticks: 0,
      output: {
        QA: (count & 1) === 1,
        QB: (count & 2) === 2,
        QC: (count & 4) === 4,
        QD: (count & 8) === 8,
        "MAX/MIN": maxMin,
        RCO: rco,
      },
      state: { count, prevClk: clk },
    }];
  },

  Component: Component74LS191,

  testCases: {
    sequences: [
      {
        description: "Counts up when D/U=L and E=L",
        steps: [
          { tick: 0, inputs: { LOAD: true, E: false, "D/U": false, CLK: false } },
          { tick: 1, inputs: { LOAD: true, E: false, "D/U": false, CLK: true }, expectedOutputs: { QA: true, QB: false, QC: false, QD: false } },
        ],
      },
      {
        description: "Counts down when D/U=H and E=L",
        initialState: { count: 5, prevClk: false },
        steps: [
          { tick: 0, inputs: { LOAD: true, E: false, "D/U": true, CLK: true }, expectedOutputs: { QA: false, QB: false, QC: true, QD: false } },
        ],
      },
      {
        description: "Async load when LOAD=L",
        steps: [
          { tick: 0, inputs: { LOAD: false, E: false, "D/U": false, CLK: false, A: true, B: false, C: true, D: false }, expectedOutputs: { QA: true, QB: false, QC: true, QD: false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS191 Demo",
    description: "Up/down 4-bit counter. D/U high=down, low=up.",
    width: 400,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "VCC", x: 320, y: 200 },
        { id: "D1", type: "GND", x: 60, y: 150 },
        { id: "D2", type: "FREE_CLOCK", x: 320, y: 100, config: { period: 10 } },
        { id: "D3", type: "74LS191", x: 180, y: 180 },
        { id: "D4", type: "LED", x: 80, y: 100 },
        { id: "D5", type: "LED", x: 80, y: 210 },
        { id: "D6", type: "LED", x: 80, y: 250 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "LOAD" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "E" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "D/U" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D3", pinName: "CLK" } },
        { from: { deviceId: "D3", pinName: "QA" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "QC" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "QD" }, to: { deviceId: "D6", pinName: "IN" } },
      ],
    },
  },
};
