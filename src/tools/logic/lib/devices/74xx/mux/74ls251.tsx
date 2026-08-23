"use client";

/**
 * 74LS251 - 8-to-1 Data Selector/Multiplexer with Tri-State Output
 * 16-pin DIP package (real IC pinout)
 * Same as 74LS151 but with tri-state outputs
 *
 * Pinout:
 * 1: D3     16: VCC (not simulated)
 * 2: D2     15: D4
 * 3: D1     14: D5
 * 4: D0     13: D6
 * 5: Y      12: D7
 * 6: W      11: A
 * 7: G      10: B
 * 8: GND     9: C
 *
 * A, B, C select input (A=LSB, C=MSB)
 * G is enable (active-low)
 * Y is output, W is inverted output
 * When G is high, outputs are high-Z
 */

import type {
  DeviceContext,
  LogicValue,
  ComputeResults,
} from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps } from "@/tools/logic/lib/devices/index";
import { DipPackage } from "@/tools/logic/lib/devices/shared/DipPackage";
import { dipLayout, type DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput } from "@/tools/logic/lib/utils";

const PIN_TABLE: DipPinTable = {
  pinCount: 16,
  left: [
    { name: "D3", slot: -3.5 },
    { name: "D2", slot: -2.5 },
    { name: "D1", slot: -1.5 },
    { name: "D0", slot: -0.5 },
    { name: "Y", slot: 0.5, kind: "output" },
    { name: "W", slot: 1.5, kind: "output" },
    { name: "G", slot: 2.5 },
  ],
  right: [
    { name: "D4", slot: -3.5 },
    { name: "D5", slot: -2.5 },
    { name: "D6", slot: -1.5 },
    { name: "D7", slot: -0.5 },
    { name: "A", slot: 0.5 },
    { name: "B", slot: 1.5 },
    { name: "C", slot: 2.5 },
  ],
};

function Component74LS251({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS251" sublabel="8-to-1 Mux 3S" />
  );
}

export const IC_74LS251_DEFINITION: DeviceDefinition = {
  displayName: "74LS251",
  description: "8-to-1 Data Selector with Tri-State (16-pin DIP)",
  isBasic: false,
  category: "74xx-mux",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const g = getSingleInput(context.input, "G");

    let y: LogicValue;
    let w: LogicValue;

    if (g === true) {
      // High-Z when disabled (tri-state)
      y = null;
      w = null;
    } else {
      const a = getSingleInput(context.input, "A");
      const b = getSingleInput(context.input, "B");
      const c = getSingleInput(context.input, "C");

      if (a === undefined || b === undefined || c === undefined ||
          a === null || b === null || c === null) {
        y = undefined;
        w = undefined;
      } else {
        const addr = (c === true ? 4 : 0) | (b === true ? 2 : 0) | (a === true ? 1 : 0);
        const selected = getSingleInput(context.input, `D${addr}`);
        y = selected;
        w = selected === undefined ? undefined : !selected;
      }
    }

    return [{
      ticks: 0,
      output: { Y: y, W: w },
    }];
  },

  Component: Component74LS251,

  testCases: {
    truthTable: [
      { description: "G=L, select D0 (A=0,B=0,C=0): Y=D0", inputs: { G: false, A: false, B: false, C: false, D0: true }, expectedOutputs: { Y: true, W: false } },
      { description: "G=L, select D5 (A=1,B=0,C=1): Y=D5", inputs: { G: false, A: true, B: false, C: true, D5: false }, expectedOutputs: { Y: false, W: true } },
      { description: "G=H (disabled): Y and W high-Z", inputs: { G: true, A: false, B: false, C: false, D0: true }, expectedOutputs: { Y: null, W: null } },
    ],
  },

  showcaseSchematic: {
    title: "74LS251 Demo",
    description: "8-to-1 multiplexer with tri-state. G high = high-Z output.",
    width: 450,
    height: 380,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "GND", x: 80, y: 240 },
        { id: "D1", type: "DIP_SWITCH", x: 50, y: 90, config: { switchCount: 8 } },
        { id: "D2", type: "DIP_SWITCH", x: 320, y: 200, config: { switchCount: 3 } },
        { id: "D3", type: "74LS251", x: 200, y: 200 },
        { id: "D4", type: "LED", x: 80, y: 210 },
        { id: "D5", type: "LED", x: 80, y: 240 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "G" } },
        { from: { deviceId: "D1", pinName: "Q0" }, to: { deviceId: "D3", pinName: "D0" } },
        { from: { deviceId: "D1", pinName: "Q1" }, to: { deviceId: "D3", pinName: "D1" } },
        { from: { deviceId: "D1", pinName: "Q2" }, to: { deviceId: "D3", pinName: "D2" } },
        { from: { deviceId: "D1", pinName: "Q3" }, to: { deviceId: "D3", pinName: "D3" } },
        { from: { deviceId: "D1", pinName: "Q4" }, to: { deviceId: "D3", pinName: "D4" } },
        { from: { deviceId: "D1", pinName: "Q5" }, to: { deviceId: "D3", pinName: "D5" } },
        { from: { deviceId: "D1", pinName: "Q6" }, to: { deviceId: "D3", pinName: "D6" } },
        { from: { deviceId: "D1", pinName: "Q7" }, to: { deviceId: "D3", pinName: "D7" } },
        { from: { deviceId: "D2", pinName: "Q0" }, to: { deviceId: "D3", pinName: "A" } },
        { from: { deviceId: "D2", pinName: "Q1" }, to: { deviceId: "D3", pinName: "B" } },
        { from: { deviceId: "D2", pinName: "Q2" }, to: { deviceId: "D3", pinName: "C" } },
        { from: { deviceId: "D3", pinName: "Y" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "W" }, to: { deviceId: "D5", pinName: "IN" } },
      ],
    },
  },
};
