"use client";

/**
 * 74LS07 - Hex Buffers (Open Collector, 30V)
 * 14-pin DIP package (real IC pinout)
 * Contains 6 independent buffer/drivers with open collector outputs
 *
 * Pinout:
 * 1: 1A    14: VCC (not simulated)
 * 2: 1Y    13: 6A
 * 3: 2A    12: 6Y
 * 4: 2Y    11: 5A
 * 5: 3A    10: 5Y
 * 6: 3Y     9: 4A
 * 7: GND    8: 4Y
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
    { name: "1Y", slot: -2, kind: "output", openCollector: true },
    { name: "2A", slot: -1 },
    { name: "2Y", slot: 0, kind: "output", openCollector: true },
    { name: "3A", slot: 1 },
    { name: "3Y", slot: 2, kind: "output", openCollector: true },
  ],
  right: [
    { name: "6A", slot: -3 },
    { name: "6Y", slot: -2, kind: "output", openCollector: true },
    { name: "5A", slot: -1 },
    { name: "5Y", slot: 0, kind: "output", openCollector: true },
    { name: "4A", slot: 1 },
    { name: "4Y", slot: 2, kind: "output", openCollector: true },
  ],
};

function Component74LS07({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS07" sublabel="OC Buffer" />
  );
}

export const IC_74LS07_DEFINITION: DeviceDefinition = {
  displayName: "74LS07",
  description: "Hex Buffers with Open Collector (14-pin DIP)",
  isBasic: false,
  category: "74xx-gates",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    // Buffer: output follows input (open collector, so can only sink current)
    // For simulation, we treat open collector as: true input = false output (sinking), false input = null (high-Z)
    const ocBuffer = (input: LogicValue): LogicValue => {
      if (input === true) return false; // Sinking to ground
      if (input === false) return null; // High impedance
      return undefined;
    };

    return [{
      ticks: 0,
      output: {
        "1Y": ocBuffer(getSingleInput(context.input, "1A")),
        "2Y": ocBuffer(getSingleInput(context.input, "2A")),
        "3Y": ocBuffer(getSingleInput(context.input, "3A")),
        "4Y": ocBuffer(getSingleInput(context.input, "4A")),
        "5Y": ocBuffer(getSingleInput(context.input, "5A")),
        "6Y": ocBuffer(getSingleInput(context.input, "6A")),
      },
    }];
  },

  Component: Component74LS07,

  testCases: {
    truthTable: [
      { description: "OC Buffer: 0 -> high-Z", inputs: { "1A": false }, expectedOutputs: { "1Y": null } },
      { description: "OC Buffer: 1 -> 0 (sinking)", inputs: { "1A": true }, expectedOutputs: { "1Y": false } },
    ],
  },

  showcaseSchematic: {
    title: "74LS07 Demo",
    description: "Hex buffer with open collector outputs. Requires pull-up resistor.",
    width: 400,
    height: 300,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 50, y: 140, config: { switchCount: 3 } },
        { id: "D1", type: "74LS07", x: 180, y: 150 },
        { id: "D2", type: "LED", x: 60, y: 130 },
        { id: "D3", type: "PULL_UP_RESISTOR", x: 75, y: 105 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "Q0" }, to: { deviceId: "D1", pinName: "1A" } },
        { from: { deviceId: "D1", pinName: "1Y" }, to: { deviceId: "D2", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "OUT" }, to: { deviceId: "D2", pinName: "IN" } },
      ],
    },
  },
};
