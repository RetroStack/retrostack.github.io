"use client";

/**
 * DIP Switch device definition
 * Array of N toggle switches, each with independent output
 * Click individual switches to toggle them
 */

import type {
  DeviceContext,
  PinConfiguration,
  LogicValue,
  ComputeResults,
} from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps, ConfigMetadata } from "@/tools/logic/lib/devices/device-definition";
import { OutputPinLine } from "@/tools/logic/lib/devices/shared/OutputPinLine";

const PIN_LENGTH = 20;
const SWITCH_WIDTH = 14;
const SWITCH_HEIGHT = 24;
const SWITCH_SPACING = 4;
const BODY_PADDING = 8;

function calculateWidth(switchCount: number): number {
  return switchCount * SWITCH_WIDTH + (switchCount - 1) * SWITCH_SPACING + BODY_PADDING * 2;
}

const BODY_HEIGHT = 50;

function DipSwitchComponent({ x, y, mode, context, onClick }: DeviceComponentProps) {
  const switchCount = (context.config.get("switchCount") ?? 4) as number;
  const width = calculateWidth(switchCount);

  // Get switch states
  const states: boolean[] = [];
  for (let i = 0; i < switchCount; i++) {
    states.push((context.state.get(`sw${i}`) as boolean) ?? false);
  }

  const handleSwitchClick = (index: number) => {
    if (mode === "run") {
      onClick?.(`sw${index}`);
    }
  };

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Body */}
      <rect x={0} y={-BODY_HEIGHT / 2} width={width} height={BODY_HEIGHT}
        fill="#333" stroke="white" strokeWidth={2} rx={2} ry={2} />

      {/* Individual switches */}
      {states.map((isOn, i) => {
        const switchX = BODY_PADDING + i * (SWITCH_WIDTH + SWITCH_SPACING);
        const switchY = -SWITCH_HEIGHT / 2;
        const qValue = context.output.get(`Q${i}`);
        const qOpts = context.pinConfig.get(`Q${i}`) ?? {};

        return (
          <g key={i}>
            {/* Switch housing */}
            <rect
              x={switchX}
              y={switchY}
              width={SWITCH_WIDTH}
              height={SWITCH_HEIGHT}
              fill="#222"
              stroke="#666"
              strokeWidth={1}
              rx={2}
              ry={2}
              style={{ cursor: mode === "run" ? "pointer" : "default" }}
              onClick={() => handleSwitchClick(i)}
            />

            {/* Switch toggle */}
            <rect
              x={switchX + 2}
              y={isOn ? switchY + 2 : switchY + SWITCH_HEIGHT / 2}
              width={SWITCH_WIDTH - 4}
              height={SWITCH_HEIGHT / 2 - 2}
              fill={isOn ? "#22c55e" : "#666"}
              rx={1}
              ry={1}
              style={{ cursor: mode === "run" ? "pointer" : "default" }}
              onClick={() => handleSwitchClick(i)}
            />

            {/* Switch label */}
            <text x={switchX + SWITCH_WIDTH / 2} y={-BODY_HEIGHT / 2 + 8}
              fill="white" fontSize={7} fontFamily="monospace" textAnchor="middle">
              {i}
            </text>

            {/* Output pin */}
            <OutputPinLine
              bodyX={switchX + SWITCH_WIDTH / 2}
              bodyY={BODY_HEIGHT / 2}
              orientation="down"
              length={PIN_LENGTH}
              inverted={qOpts.inverted ?? false}
              openCollector={qOpts.openCollector ?? false}
              terminated={qOpts.terminated ?? false}
              value={qValue}
              mode={mode}
            />
          </g>
        );
      })}

      {/* Label */}
      <text x={width / 2} y={BODY_HEIGHT / 2 - 6} fill="white" fontSize={8} fontFamily="monospace" textAnchor="middle">
        DIP
      </text>
    </g>
  );
}

export const DIP_SWITCH_DEFINITION: DeviceDefinition = {
  displayName: "DIP Switch",
  description: "Array of toggle switches",
  isBasic: true,
  category: "inputs",
  clickable: true,

  getLayout: (config) => {
    const switchCount = (config.get("switchCount") as number | undefined) ?? 4;
    const width = calculateWidth(switchCount);

    const pins: PinConfiguration = {};
    for (let i = 0; i < switchCount; i++) {
      const switchX = BODY_PADDING + i * (SWITCH_WIDTH + SWITCH_SPACING) + SWITCH_WIDTH / 2;
      pins[`Q${i}`] = {
        x: switchX,
        y: BODY_HEIGHT / 2 + PIN_LENGTH,
        direction: "output",
        initiator: true,
      };
    }

    return { width, height: BODY_HEIGHT, pins };
  },

  getInitialConfig: () => ({ switchCount: 4 }),

  getConfigMetadata: (): ConfigMetadata => ({
    switchCount: { type: "integer", min: 2, max: 8, label: "Switch Count" },
  }),

  getInitialState: () => {
    const state: Record<string, boolean> = {};
    for (let i = 0; i < 8; i++) {
      state[`sw${i}`] = false;
    }
    return state;
  },

  compute: (context: DeviceContext): ComputeResults => {
    const switchCount = (context.config.get("switchCount") ?? 4) as number;
    const output: Record<string, LogicValue> = {};
    const newState: Record<string, boolean> = {};
    let stateChanged = false;

    for (let i = 0; i < switchCount; i++) {
      let isOn = (context.state.get(`sw${i}`) as boolean) ?? false;

      // Handle click
      const clicked = context.input.get(`<CLICK:sw${i}>`);
      if (clicked) {
        isOn = !isOn;
        stateChanged = true;
      }

      newState[`sw${i}`] = isOn;
      output[`Q${i}`] = isOn;
    }

    return [{
      ticks: 0,
      output,
      state: stateChanged ? newState : undefined,
    }];
  },

  Component: DipSwitchComponent,

  testCases: {
    sequences: [
      {
        description: "Initial state: all switches off",
        config: { switchCount: 4 },
        steps: [
          { tick: 0, inputs: {}, expectedOutputs: { Q0: false, Q1: false, Q2: false, Q3: false } },
        ],
      },
      {
        description: "Click switch 0 turns it on",
        config: { switchCount: 4 },
        steps: [
          { tick: 0, inputs: {}, expectedOutputs: { Q0: false } },
          { tick: 1, inputs: { "<CLICK:sw0>": true } },
          { tick: 2, inputs: {}, expectedOutputs: { Q0: true, Q1: false, Q2: false, Q3: false } },
        ],
      },
      {
        description: "Multiple switches can be toggled independently",
        config: { switchCount: 4 },
        steps: [
          { tick: 0, inputs: { "<CLICK:sw0>": true } },
          { tick: 1, inputs: { "<CLICK:sw2>": true } },
          { tick: 2, inputs: {}, expectedOutputs: { Q0: true, Q1: false, Q2: true, Q3: false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "DIP Switch Demo",
    description: "Click individual switches to toggle them on/off. Outputs go directly to LEDs.",
    width: 350,
    height: 250,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 100, y: 80, config: { switchCount: 4 } },
        { id: "D1", type: "LED", x: 80, y: 180 },
        { id: "D2", type: "LED", x: 120, y: 180 },
        { id: "D3", type: "LED", x: 160, y: 180 },
        { id: "D4", type: "LED", x: 200, y: 180 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "Q0" }, to: { deviceId: "D1", pinName: "IN" } },
        { from: { deviceId: "D0", pinName: "Q1" }, to: { deviceId: "D2", pinName: "IN" } },
        { from: { deviceId: "D0", pinName: "Q2" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D0", pinName: "Q3" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
};
