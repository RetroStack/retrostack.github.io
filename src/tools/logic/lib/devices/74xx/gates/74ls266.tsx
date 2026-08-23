"use client";

/**
 * 74LS266 - Quad 2-Input XNOR Gates with Open Collector Outputs
 * 14-pin DIP package (real IC pinout)
 *
 * Pinout:
 * 1: 1A     14: VCC (not simulated)
 * 2: 1B     13: 4B
 * 3: 1Y     12: 4A
 * 4: 2A     11: 4Y
 * 5: 2B     10: 3B
 * 6: 2Y      9: 3A
 * 7: GND     8: 3Y
 *
 * Each gate: Y = NOT(A XOR B) = A XNOR B (open collector)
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
  pinCount: 14,
  left: [
    { name: "1A", slot: -3 },
    { name: "1B", slot: -2 },
    { name: "1Y", slot: -1, kind: "output", openCollector: true },
    { name: "2A", slot: 0 },
    { name: "2B", slot: 1 },
    { name: "2Y", slot: 2, kind: "output", openCollector: true },
  ],
  right: [
    { name: "4B", slot: -3 },
    { name: "4A", slot: -2 },
    { name: "4Y", slot: -1, kind: "output", openCollector: true },
    { name: "3B", slot: 0 },
    { name: "3A", slot: 1 },
    { name: "3Y", slot: 2, kind: "output", openCollector: true },
  ],
};

function Component74LS266({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS266" sublabel="Quad XNOR OC" />
  );
}

export const IC_74LS266_DEFINITION: DeviceDefinition = {
  displayName: "74LS266",
  description: "Quad 2-Input XNOR Gates with Open Collector (14-pin DIP)",
  isBasic: false,
  category: "74xx-gates",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const output: Record<string, LogicValue> = {};

    for (let i = 1; i <= 4; i++) {
      const a = getSingleInput(context.input, `${i}A`);
      const b = getSingleInput(context.input, `${i}B`);
      // XNOR: true when both inputs are the same
      // Open collector: can only pull low (false) or be high-Z (null)
      const xnorResult = (a === true) === (b === true);
      output[`${i}Y`] = xnorResult ? null : false;
    }

    return [{ ticks: 0, output }];
  },

  Component: Component74LS266,

  testCases: {
    truthTable: [
      { description: "Gate 1: A=L, B=L → Y=Z (OC floats when XNOR=1)", inputs: { "1A": false, "1B": false }, expectedOutputs: { "1Y": null } },
      { description: "Gate 1: A=L, B=H → Y=L (OC pulls low when XNOR=0)", inputs: { "1A": false, "1B": true }, expectedOutputs: { "1Y": false } },
      { description: "Gate 1: A=H, B=L → Y=L (OC pulls low when XNOR=0)", inputs: { "1A": true, "1B": false }, expectedOutputs: { "1Y": false } },
      { description: "Gate 1: A=H, B=H → Y=Z (OC floats when XNOR=1)", inputs: { "1A": true, "1B": true }, expectedOutputs: { "1Y": null } },
      { description: "Gate 2: A=L, B=H → Y=L", inputs: { "2A": false, "2B": true }, expectedOutputs: { "2Y": false } },
      { description: "Gate 3: A=H, B=H → Y=Z", inputs: { "3A": true, "3B": true }, expectedOutputs: { "3Y": null } },
      { description: "Gate 4: A=L, B=L → Y=Z", inputs: { "4A": false, "4B": false }, expectedOutputs: { "4Y": null } },
    ],
  },

  showcaseSchematic: {
    title: "74LS266 Demo",
    description: "Quad XNOR gates with open collector outputs.",
    width: 400,
    height: 300,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 50, y: 100, config: { switchCount: 2 } },
        { id: "D1", type: "74LS266", x: 180, y: 140 },
        { id: "D2", type: "PULL_UP_RESISTOR", x: 80, y: 100 },
        { id: "D3", type: "LED", x: 80, y: 150 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "Q0" }, to: { deviceId: "D1", pinName: "1A" } },
        { from: { deviceId: "D0", pinName: "Q1" }, to: { deviceId: "D1", pinName: "1B" } },
        { from: { deviceId: "D1", pinName: "1Y" }, to: { deviceId: "D2", pinName: "IN" } },
        { from: { deviceId: "D1", pinName: "1Y" }, to: { deviceId: "D3", pinName: "IN" } },
      ],
    },
  },
};
