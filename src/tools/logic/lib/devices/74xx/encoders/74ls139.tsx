"use client";

/**
 * 74LS139 - Dual 2-to-4 Decoder/Demultiplexer
 * 16-pin DIP package (real IC pinout)
 * Contains 2 independent 2-to-4 decoders with active-low outputs
 *
 * Pinout:
 * 1: 1G     16: VCC (not simulated)
 * 2: 1A     15: 2G
 * 3: 1B     14: 2A
 * 4: 1Y0    13: 2B
 * 5: 1Y1    12: 2Y0
 * 6: 1Y2    11: 2Y1
 * 7: 1Y3    10: 2Y2
 * 8: GND     9: 2Y3
 *
 * G is enable (active-low), A and B are select inputs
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
    { name: "1G", slot: -3.5 },
    { name: "1A", slot: -2.5 },
    { name: "1B", slot: -1.5 },
    { name: "1Y0", slot: -0.5, kind: "output" },
    { name: "1Y1", slot: 0.5, kind: "output" },
    { name: "1Y2", slot: 1.5, kind: "output" },
    { name: "1Y3", slot: 2.5, kind: "output" },
  ],
  right: [
    { name: "2G", slot: -3.5 },
    { name: "2A", slot: -2.5 },
    { name: "2B", slot: -1.5 },
    { name: "2Y0", slot: -0.5, kind: "output" },
    { name: "2Y1", slot: 0.5, kind: "output" },
    { name: "2Y2", slot: 1.5, kind: "output" },
    { name: "2Y3", slot: 2.5, kind: "output" },
  ],
};

function Component74LS139({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS139" sublabel="Dual 2-to-4" />
  );
}

export const IC_74LS139_DEFINITION: DeviceDefinition = {
  displayName: "74LS139",
  description: "Dual 2-to-4 Decoder/Demultiplexer (16-pin DIP)",
  isBasic: false,
  category: "74xx-encoders",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const output: Record<string, LogicValue> = {};

    // Decoder 1
    const g1 = getSingleInput(context.input, "1G");
    const a1 = getSingleInput(context.input, "1A");
    const b1 = getSingleInput(context.input, "1B");

    if (g1 !== false) {
      // Disabled: all outputs high
      output["1Y0"] = true;
      output["1Y1"] = true;
      output["1Y2"] = true;
      output["1Y3"] = true;
    } else if (a1 === undefined || b1 === undefined || a1 === null || b1 === null) {
      output["1Y0"] = undefined;
      output["1Y1"] = undefined;
      output["1Y2"] = undefined;
      output["1Y3"] = undefined;
    } else {
      const addr1 = (b1 === true ? 2 : 0) | (a1 === true ? 1 : 0);
      for (let i = 0; i < 4; i++) {
        output[`1Y${i}`] = i !== addr1;
      }
    }

    // Decoder 2
    const g2 = getSingleInput(context.input, "2G");
    const a2 = getSingleInput(context.input, "2A");
    const b2 = getSingleInput(context.input, "2B");

    if (g2 !== false) {
      // Disabled: all outputs high
      output["2Y0"] = true;
      output["2Y1"] = true;
      output["2Y2"] = true;
      output["2Y3"] = true;
    } else if (a2 === undefined || b2 === undefined || a2 === null || b2 === null) {
      output["2Y0"] = undefined;
      output["2Y1"] = undefined;
      output["2Y2"] = undefined;
      output["2Y3"] = undefined;
    } else {
      const addr2 = (b2 === true ? 2 : 0) | (a2 === true ? 1 : 0);
      for (let i = 0; i < 4; i++) {
        output[`2Y${i}`] = i !== addr2;
      }
    }

    return [{ ticks: 0, output }];
  },

  Component: Component74LS139,

  testCases: {
    truthTable: [
      {
        description: "Decoder 1: Select Y0 (enabled)",
        inputs: { "1G": false, "1A": false, "1B": false },
        expectedOutputs: { "1Y0": false, "1Y1": true, "1Y2": true, "1Y3": true },
      },
      {
        description: "Decoder 1: Select Y3 (enabled)",
        inputs: { "1G": false, "1A": true, "1B": true },
        expectedOutputs: { "1Y0": true, "1Y1": true, "1Y2": true, "1Y3": false },
      },
      {
        description: "Decoder 1: Disabled (G=H): all high",
        inputs: { "1G": true, "1A": false, "1B": false },
        expectedOutputs: { "1Y0": true, "1Y1": true, "1Y2": true, "1Y3": true },
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS139 Demo",
    description: "Dual 2-to-4 decoder. G enables (active-low), A/B select output.",
    width: 400,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "GND", x: 80, y: 80 },
        { id: "D1", type: "DIP_SWITCH", x: 50, y: 130, config: { switchCount: 2 } },
        { id: "D2", type: "74LS139", x: 180, y: 180 },
        { id: "D3", type: "LED", x: 80, y: 150 },
        { id: "D4", type: "LED", x: 80, y: 180 },
        { id: "D5", type: "LED", x: 80, y: 210 },
        { id: "D6", type: "LED", x: 80, y: 240 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1G" } },
        { from: { deviceId: "D1", pinName: "Q0" }, to: { deviceId: "D2", pinName: "1A" } },
        { from: { deviceId: "D1", pinName: "Q1" }, to: { deviceId: "D2", pinName: "1B" } },
        { from: { deviceId: "D2", pinName: "1Y0" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "1Y1" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "1Y2" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "1Y3" }, to: { deviceId: "D6", pinName: "IN" } },
      ],
    },
  },
};
