"use client";

/**
 * 74LS145 - BCD to Decimal Decoder (Open Collector)
 * 16-pin DIP package
 *
 * Pinout:
 * 1: Y0    16: VCC (not simulated)
 * 2: Y1    15: A
 * 3: Y2    14: B
 * 4: Y3    13: C
 * 5: Y4    12: D
 * 6: Y5    11: Y9
 * 7: Y6    10: Y8
 * 8: GND    9: Y7
 *
 * Open collector outputs (can sink up to 80mA)
 * Only one output active (low) at a time for valid BCD
 * Invalid BCD (10-15) blanks all outputs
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
    { name: "Y0", slot: -3.5, kind: "output", openCollector: true },
    { name: "Y1", slot: -2.5, kind: "output", openCollector: true },
    { name: "Y2", slot: -1.5, kind: "output", openCollector: true },
    { name: "Y3", slot: -0.5, kind: "output", openCollector: true },
    { name: "Y4", slot: 0.5, kind: "output", openCollector: true },
    { name: "Y5", slot: 1.5, kind: "output", openCollector: true },
    { name: "Y6", slot: 2.5, kind: "output", openCollector: true },
  ],
  right: [
    { name: "A", slot: -3.5 },
    { name: "B", slot: -2.5 },
    { name: "C", slot: -1.5 },
    { name: "D", slot: -0.5 },
    { name: "Y9", slot: 0.5, kind: "output", openCollector: true },
    { name: "Y8", slot: 1.5, kind: "output", openCollector: true },
    { name: "Y7", slot: 2.5, kind: "output", openCollector: true },
  ],
};

function Component74LS145({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS145" sublabel="BCD-DEC OC" />
  );
}

export const IC_74LS145_DEFINITION: DeviceDefinition = {
  displayName: "74LS145",
  description: "BCD to Decimal Decoder Open Collector (16-pin DIP)",
  isBasic: false,
  category: "74xx-encoders",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const a = getSingleInput(context.input, "A") === true ? 1 : 0;
    const b = getSingleInput(context.input, "B") === true ? 2 : 0;
    const c = getSingleInput(context.input, "C") === true ? 4 : 0;
    const d = getSingleInput(context.input, "D") === true ? 8 : 0;
    const value = d + c + b + a;

    // Open collector: false = pulling low, null = floating
    const outputs: Record<string, LogicValue> = {
      Y0: null, Y1: null, Y2: null, Y3: null, Y4: null,
      Y5: null, Y6: null, Y7: null, Y8: null, Y9: null,
    };

    if (value <= 9) {
      outputs[`Y${value}`] = false;
    }

    return [{
      ticks: 0,
      output: outputs,
    }];
  },

  Component: Component74LS145,

  testCases: {
    truthTable: [
      { description: "BCD 0: Y0 active (low)", inputs: { A: false, B: false, C: false, D: false }, expectedOutputs: { Y0: false, Y1: null, Y9: null } },
      { description: "BCD 5: Y5 active (low)", inputs: { A: true, B: false, C: true, D: false }, expectedOutputs: { Y5: false, Y0: null, Y9: null } },
      { description: "BCD 9: Y9 active (low)", inputs: { A: true, B: false, C: false, D: true }, expectedOutputs: { Y9: false, Y0: null, Y5: null } },
      { description: "Invalid BCD 15: all outputs floating", inputs: { A: true, B: true, C: true, D: true }, expectedOutputs: { Y0: null, Y5: null, Y9: null } },
    ],
  },

  showcaseSchematic: {
    title: "74LS145 Demo",
    description: "BCD to decimal decoder with open collector outputs.",
    width: 400,
    height: 380,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 320, y: 120, config: { switchCount: 4 } },
        { id: "D1", type: "74LS145", x: 180, y: 180 },
        { id: "D2", type: "LED", x: 80, y: 120 },
        { id: "D3", type: "PULL_UP_RESISTOR", x: 80, y: 80 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "Q0" }, to: { deviceId: "D1", pinName: "A" } },
        { from: { deviceId: "D0", pinName: "Q1" }, to: { deviceId: "D1", pinName: "B" } },
        { from: { deviceId: "D0", pinName: "Q2" }, to: { deviceId: "D1", pinName: "C" } },
        { from: { deviceId: "D0", pinName: "Q3" }, to: { deviceId: "D1", pinName: "D" } },
        { from: { deviceId: "D1", pinName: "Y0" }, to: { deviceId: "D2", pinName: "IN" } },
        { from: { deviceId: "D1", pinName: "Y0" }, to: { deviceId: "D3", pinName: "OUT" } },
      ],
    },
  },
};
