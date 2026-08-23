"use client";

/**
 * 74LS126 - Quad Tri-State Buffers (Active-High Enable)
 * 14-pin DIP package (real IC pinout)
 * Contains 4 independent tri-state buffers with active-high enables
 *
 * Pinout:
 * 1: 1OE    14: VCC (not simulated)
 * 2: 1A     13: 4OE
 * 3: 1Y     12: 4A
 * 4: 2OE    11: 4Y
 * 5: 2A     10: 3OE
 * 6: 2Y      9: 3A
 * 7: GND     8: 3Y
 *
 * OE = Output Enable (active-high)
 * When OE is high, Y = A; when OE is low, Y = high-Z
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
    { name: "1OE", slot: -3 },
    { name: "1A", slot: -2 },
    { name: "1Y", slot: -1, kind: "output" },
    { name: "2OE", slot: 0 },
    { name: "2A", slot: 1 },
    { name: "2Y", slot: 2, kind: "output" },
  ],
  right: [
    { name: "4OE", slot: -3 },
    { name: "4A", slot: -2 },
    { name: "4Y", slot: -1, kind: "output" },
    { name: "3OE", slot: 0 },
    { name: "3A", slot: 1 },
    { name: "3Y", slot: 2, kind: "output" },
  ],
};

function Component74LS126({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS126" sublabel="Quad 3-State" />
  );
}

export const IC_74LS126_DEFINITION: DeviceDefinition = {
  displayName: "74LS126",
  description: "Quad Tri-State Buffers with Active-High Enable (14-pin DIP)",
  isBasic: false,
  category: "74xx-buffers",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const triStateBuffer = (oe: LogicValue, a: LogicValue): LogicValue => {
      // OE is active-high: when OE=H, output = input; when OE=L, output = high-Z
      if (oe === true) {
        return a;
      } else {
        return null; // High impedance
      }
    };

    const y1 = triStateBuffer(
      getSingleInput(context.input, "1OE"),
      getSingleInput(context.input, "1A")
    );
    const y2 = triStateBuffer(
      getSingleInput(context.input, "2OE"),
      getSingleInput(context.input, "2A")
    );
    const y3 = triStateBuffer(
      getSingleInput(context.input, "3OE"),
      getSingleInput(context.input, "3A")
    );
    const y4 = triStateBuffer(
      getSingleInput(context.input, "4OE"),
      getSingleInput(context.input, "4A")
    );

    return [{
      ticks: 0,
      output: {
        "1Y": y1,
        "2Y": y2,
        "3Y": y3,
        "4Y": y4,
      },
    }];
  },

  Component: Component74LS126,

  testCases: {
    truthTable: [
      { description: "OE=H (active): passes input HIGH", inputs: { "1OE": true, "1A": true }, expectedOutputs: { "1Y": true } },
      { description: "OE=H (active): passes input LOW", inputs: { "1OE": true, "1A": false }, expectedOutputs: { "1Y": false } },
      { description: "OE=L (disabled): high-Z output", inputs: { "1OE": false, "1A": true }, expectedOutputs: { "1Y": null } },
    ],
  },

  showcaseSchematic: {
    title: "74LS126 Demo",
    description: "Quad tri-state buffer. OE high enables output, OE low = high-Z.",
    width: 400,
    height: 300,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "PUSH_BUTTON", x: 60, y: 100 },
        { id: "D1", type: "DIP_SWITCH", x: 50, y: 160, config: { switchCount: 2 } },
        { id: "D2", type: "74LS126", x: 180, y: 150 },
        { id: "D3", type: "LED", x: 80, y: 115 },
        { id: "D4", type: "LED", x: 80, y: 195 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "B" }, to: { deviceId: "D2", pinName: "1OE" } },
        { from: { deviceId: "D0", pinName: "B" }, to: { deviceId: "D2", pinName: "2OE" } },
        { from: { deviceId: "D1", pinName: "Q0" }, to: { deviceId: "D2", pinName: "1A" } },
        { from: { deviceId: "D1", pinName: "Q1" }, to: { deviceId: "D2", pinName: "2A" } },
        { from: { deviceId: "D2", pinName: "1Y" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "2Y" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
};
