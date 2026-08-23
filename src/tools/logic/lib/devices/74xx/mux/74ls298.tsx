"use client";

/**
 * 74LS298 - Quad 2-to-1 Multiplexer with Storage
 * 16-pin DIP package
 *
 * Pinout:
 * 1: B2    16: VCC (not simulated)
 * 2: A2    15: B1
 * 3: A1    14: A4
 * 4: Q1    13: A3
 * 5: Q2    12: Q3
 * 6: B3    11: Q4
 * 7: B4    10: CLK
 * 8: GND    9: S
 *
 * S = Select (H=A, L=B)
 * CLK = Clock (positive-edge triggered)
 * Data is selected and stored on rising edge of clock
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
    { name: "B2", slot: -3.5 },
    { name: "A2", slot: -2.5 },
    { name: "A1", slot: -1.5 },
    { name: "Q1", slot: -0.5, kind: "output" },
    { name: "Q2", slot: 0.5, kind: "output" },
    { name: "B3", slot: 1.5 },
    { name: "B4", slot: 2.5 },
  ],
  right: [
    { name: "B1", slot: -3.5 },
    { name: "A4", slot: -2.5 },
    { name: "A3", slot: -1.5 },
    { name: "Q3", slot: -0.5, kind: "output" },
    { name: "Q4", slot: 0.5, kind: "output" },
    { name: "CLK", slot: 1.5 },
    { name: "S", slot: 2.5 },
  ],
};

function Component74LS298({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS298" sublabel="Mux+Reg" />
  );
}

export const IC_74LS298_DEFINITION: DeviceDefinition = {
  displayName: "74LS298",
  description: "Quad 2-to-1 Multiplexer with Storage (16-pin DIP)",
  isBasic: false,
  category: "74xx-mux",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  getInitialState: () => ({
    q1: false,
    q2: false,
    q3: false,
    q4: false,
    prevClk: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let q1 = (context.state.get("q1") as boolean) ?? false;
    let q2 = (context.state.get("q2") as boolean) ?? false;
    let q3 = (context.state.get("q3") as boolean) ?? false;
    let q4 = (context.state.get("q4") as boolean) ?? false;
    const prevClk = context.state.get("prevClk") as boolean | undefined;

    const clk = getSingleInput(context.input, "CLK");
    const s = getSingleInput(context.input, "S");

    if (isRisingEdge(prevClk, clk)) {
      if (s === true) {
        // Select A inputs
        q1 = getSingleInput(context.input, "A1") === true;
        q2 = getSingleInput(context.input, "A2") === true;
        q3 = getSingleInput(context.input, "A3") === true;
        q4 = getSingleInput(context.input, "A4") === true;
      } else {
        // Select B inputs
        q1 = getSingleInput(context.input, "B1") === true;
        q2 = getSingleInput(context.input, "B2") === true;
        q3 = getSingleInput(context.input, "B3") === true;
        q4 = getSingleInput(context.input, "B4") === true;
      }
    }

    return [{
      ticks: 0,
      output: { Q1: q1, Q2: q2, Q3: q3, Q4: q4 },
      state: { q1, q2, q3, q4, prevClk: clk },
    }];
  },

  Component: Component74LS298,

  testCases: {
    sequences: [
      {
        description: "S=H selects A inputs on rising CLK edge",
        steps: [
          { tick: 0, inputs: { S: true, CLK: false, A1: true, A2: false, B1: false, B2: true } },
          { tick: 1, inputs: { S: true, CLK: true, A1: true, A2: false, B1: false, B2: true }, expectedOutputs: { Q1: true, Q2: false } },
        ],
      },
      {
        description: "S=L selects B inputs on rising CLK edge",
        steps: [
          { tick: 0, inputs: { S: false, CLK: false, A1: true, A2: false, B1: false, B2: true } },
          { tick: 1, inputs: { S: false, CLK: true, A1: true, A2: false, B1: false, B2: true }, expectedOutputs: { Q1: false, Q2: true } },
        ],
      },
      {
        description: "Holds state without clock edge",
        initialState: { q1: true, q2: false, q3: false, q4: false, prevClk: true },
        steps: [
          { tick: 0, inputs: { S: true, CLK: true, A1: false, A2: true }, expectedOutputs: { Q1: true, Q2: false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS298 Demo",
    description: "Quad 2-to-1 multiplexer with storage register.",
    width: 400,
    height: 380,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "VCC", x: 320, y: 240 },
        { id: "D1", type: "DIP_SWITCH", x: 50, y: 120, config: { switchCount: 2 } },
        { id: "D2", type: "FREE_CLOCK", x: 320, y: 200 },
        { id: "D3", type: "74LS298", x: 180, y: 180 },
        { id: "D4", type: "LED", x: 100, y: 170 },
        { id: "D5", type: "LED", x: 100, y: 200 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "S" } },
        { from: { deviceId: "D1", pinName: "Q0" }, to: { deviceId: "D3", pinName: "A1" } },
        { from: { deviceId: "D1", pinName: "Q1" }, to: { deviceId: "D3", pinName: "A2" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D3", pinName: "CLK" } },
        { from: { deviceId: "D3", pinName: "Q1" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "Q2" }, to: { deviceId: "D5", pinName: "IN" } },
      ],
    },
  },
};
