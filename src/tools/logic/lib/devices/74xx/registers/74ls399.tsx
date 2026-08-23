"use client";

/**
 * 74LS399 - Quad 2-Input Multiplexer with Storage
 * 16-pin DIP package
 *
 * Pinout:
 * 1: S      16: VCC (not simulated)
 * 2: I0A    15: CLK
 * 3: I1A    14: I0D
 * 4: QA     13: I1D
 * 5: I0B    12: QD
 * 6: I1B    11: I0C
 * 7: QB     10: I1C
 * 8: GND     9: QC
 *
 * S = Select (low=I0, high=I1)
 * CLK = Clock (positive-edge triggered)
 * Data is selected and latched on rising edge of clock
 */

import type {
  DeviceContext,
  LogicValue,
  ComputeResults,
} from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps } from "@/tools/logic/lib/devices/index";
import { DipPackage } from "@/tools/logic/lib/devices/shared/DipPackage";
import { dipLayout, type DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput, isRisingEdge } from "@/tools/logic/lib/utils";

const PIN_TABLE: DipPinTable = {
  pinCount: 16,
  left: [
    { name: "S", slot: -3.5 },
    { name: "I0A", slot: -2.5 },
    { name: "I1A", slot: -1.5 },
    { name: "QA", slot: -0.5, kind: "output" },
    { name: "I0B", slot: 0.5 },
    { name: "I1B", slot: 1.5 },
    { name: "QB", slot: 2.5, kind: "output" },
  ],
  right: [
    { name: "CLK", slot: -3.5 },
    { name: "I0D", slot: -2.5 },
    { name: "I1D", slot: -1.5 },
    { name: "QD", slot: -0.5, kind: "output" },
    { name: "I0C", slot: 0.5 },
    { name: "I1C", slot: 1.5 },
    { name: "QC", slot: 2.5, kind: "output" },
  ],
};

function Component74LS399({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS399" sublabel="Mux+Latch" />
  );
}

export const IC_74LS399_DEFINITION: DeviceDefinition = {
  displayName: "74LS399",
  description: "Quad 2-Input Multiplexer with Storage (16-pin DIP)",
  isBasic: false,
  category: "74xx-registers",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  getInitialState: () => ({
    qa: false,
    qb: false,
    qc: false,
    qd: false,
    prevClk: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let qa = (context.state.get("qa") as boolean) ?? false;
    let qb = (context.state.get("qb") as boolean) ?? false;
    let qc = (context.state.get("qc") as boolean) ?? false;
    let qd = (context.state.get("qd") as boolean) ?? false;
    const prevClk = context.state.get("prevClk") as boolean | undefined;

    const clk = getSingleInput(context.input, "CLK");
    const s = getSingleInput(context.input, "S");

    if (isRisingEdge(prevClk, clk)) {
      if (s === true) {
        // Select I1 inputs
        qa = getSingleInput(context.input, "I1A") === true;
        qb = getSingleInput(context.input, "I1B") === true;
        qc = getSingleInput(context.input, "I1C") === true;
        qd = getSingleInput(context.input, "I1D") === true;
      } else {
        // Select I0 inputs
        qa = getSingleInput(context.input, "I0A") === true;
        qb = getSingleInput(context.input, "I0B") === true;
        qc = getSingleInput(context.input, "I0C") === true;
        qd = getSingleInput(context.input, "I0D") === true;
      }
    }

    return [{
      ticks: 0,
      output: { QA: qa, QB: qb, QC: qc, QD: qd },
      state: { qa, qb, qc, qd, prevClk: clk },
    }];
  },

  Component: Component74LS399,

  testCases: {
    sequences: [
      {
        description: "S=L: selects I0 inputs on rising CLK",
        steps: [
          { tick: 0, inputs: { S: false, CLK: false, I0A: true, I1A: false } },
          { tick: 1, inputs: { S: false, CLK: true, I0A: true, I1A: false }, expectedOutputs: { QA: true } },
        ],
      },
      {
        description: "S=H: selects I1 inputs on rising CLK",
        steps: [
          { tick: 0, inputs: { S: true, CLK: false, I0A: true, I1A: false } },
          { tick: 1, inputs: { S: true, CLK: true, I0A: true, I1A: false }, expectedOutputs: { QA: false } },
        ],
      },
      {
        description: "Holds value when no clock edge",
        initialState: { qa: true, qb: false, qc: false, qd: false, prevClk: true },
        steps: [
          { tick: 0, inputs: { S: false, CLK: true, I0A: false }, expectedOutputs: { QA: true } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS399 Demo",
    description: "Quad 2-input multiplexer with storage register.",
    width: 400,
    height: 380,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "GND", x: 60, y: 100 },
        { id: "D1", type: "DIP_SWITCH", x: 50, y: 180, config: { switchCount: 2 } },
        { id: "D2", type: "FREE_CLOCK", x: 320, y: 100 },
        { id: "D3", type: "74LS399", x: 180, y: 180 },
        { id: "D4", type: "LED", x: 100, y: 180 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "S" } },
        { from: { deviceId: "D1", pinName: "Q0" }, to: { deviceId: "D3", pinName: "I0A" } },
        { from: { deviceId: "D1", pinName: "Q1" }, to: { deviceId: "D3", pinName: "I0B" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D3", pinName: "CLK" } },
        { from: { deviceId: "D3", pinName: "QA" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
};
