"use client";

/**
 * 74LS240 - Octal Inverting Buffer with Tri-State Outputs
 * 20-pin DIP package (real IC pinout)
 * 8 inverting buffers with two enable controls
 *
 * Pinout:
 * 1: 1OE     20: VCC (not simulated)
 * 2: 1A1     19: 2OE
 * 3: 2Y4     18: 1Y1
 * 4: 1A2     17: 2A4
 * 5: 2Y3     16: 1Y2
 * 6: 1A3     15: 2A3
 * 7: 2Y2     14: 1Y3
 * 8: 1A4     13: 2A2
 * 9: 2Y1     12: 1Y4
 * 10: GND    11: 2A1
 *
 * 1OE enables outputs 1Y1-1Y4 (active-low)
 * 2OE enables outputs 2Y1-2Y4 (active-low)
 * All outputs are inverting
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
  pinCount: 20,
  left: [
    { name: "1OE", slot: -4.5 },
    { name: "1A1", slot: -3.5 },
    { name: "2Y4", slot: -2.5, kind: "output" },
    { name: "1A2", slot: -1.5 },
    { name: "2Y3", slot: -0.5, kind: "output" },
    { name: "1A3", slot: 0.5 },
    { name: "2Y2", slot: 1.5, kind: "output" },
    { name: "1A4", slot: 2.5 },
    { name: "2Y1", slot: 3.5, kind: "output" },
  ],
  right: [
    { name: "2OE", slot: -4.5 },
    { name: "1Y1", slot: -3.5, kind: "output" },
    { name: "2A4", slot: -2.5 },
    { name: "1Y2", slot: -1.5, kind: "output" },
    { name: "2A3", slot: -0.5 },
    { name: "1Y3", slot: 0.5, kind: "output" },
    { name: "2A2", slot: 1.5 },
    { name: "1Y4", slot: 2.5, kind: "output" },
    { name: "2A1", slot: 3.5 },
  ],
};

function Component74LS240({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS240" sublabel="Octal Inv Buf" />
  );
}

export const IC_74LS240_DEFINITION: DeviceDefinition = {
  displayName: "74LS240",
  description: "Octal Inverting Buffer with Tri-State (20-pin DIP)",
  isBasic: false,
  category: "74xx-buffers",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const oe1 = getSingleInput(context.input, "1OE");
    const oe2 = getSingleInput(context.input, "2OE");

    const invertIfEnabled = (oe: LogicValue, input: LogicValue): LogicValue => {
      if (oe !== false) {
        return null; // High-Z when not enabled
      }
      if (input === true) return false;
      if (input === false) return true;
      return undefined;
    };

    return [{
      ticks: 0,
      output: {
        "1Y1": invertIfEnabled(oe1, getSingleInput(context.input, "1A1")),
        "1Y2": invertIfEnabled(oe1, getSingleInput(context.input, "1A2")),
        "1Y3": invertIfEnabled(oe1, getSingleInput(context.input, "1A3")),
        "1Y4": invertIfEnabled(oe1, getSingleInput(context.input, "1A4")),
        "2Y1": invertIfEnabled(oe2, getSingleInput(context.input, "2A1")),
        "2Y2": invertIfEnabled(oe2, getSingleInput(context.input, "2A2")),
        "2Y3": invertIfEnabled(oe2, getSingleInput(context.input, "2A3")),
        "2Y4": invertIfEnabled(oe2, getSingleInput(context.input, "2A4")),
      },
    }];
  },

  Component: Component74LS240,

  testCases: {
    truthTable: [
      { description: "1OE=L, 1A1=H: inverted output = L", inputs: { "1OE": false, "1A1": true }, expectedOutputs: { "1Y1": false } },
      { description: "1OE=L, 1A1=L: inverted output = H", inputs: { "1OE": false, "1A1": false }, expectedOutputs: { "1Y1": true } },
      { description: "1OE=H (disabled): output high-Z", inputs: { "1OE": true, "1A1": true }, expectedOutputs: { "1Y1": null } },
      { description: "2OE=L, 2A1=H: inverted output = L", inputs: { "2OE": false, "2A1": true }, expectedOutputs: { "2Y1": false } },
    ],
  },

  showcaseSchematic: {
    title: "74LS240 Demo",
    description: "Octal inverting buffer. OE low enables inverted output.",
    width: 450,
    height: 450,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "GND", x: 60, y: 60 },
        { id: "D1", type: "DIP_SWITCH", x: 50, y: 170, config: { switchCount: 4 } },
        { id: "D2", type: "74LS240", x: 180, y: 200 },
        { id: "D3", type: "LED", x: 340, y: 115 },
        { id: "D4", type: "LED", x: 340, y: 170 },
        { id: "D5", type: "LED", x: 340, y: 225 },
        { id: "D6", type: "LED", x: 340, y: 280 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1OE" } },
        { from: { deviceId: "D1", pinName: "Q0" }, to: { deviceId: "D2", pinName: "1A1" } },
        { from: { deviceId: "D1", pinName: "Q1" }, to: { deviceId: "D2", pinName: "1A2" } },
        { from: { deviceId: "D1", pinName: "Q2" }, to: { deviceId: "D2", pinName: "1A3" } },
        { from: { deviceId: "D1", pinName: "Q3" }, to: { deviceId: "D2", pinName: "1A4" } },
        { from: { deviceId: "D2", pinName: "1Y1" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "1Y2" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "1Y3" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "1Y4" }, to: { deviceId: "D6", pinName: "IN" } },
      ],
    },
  },
};
