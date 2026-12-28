"use client";

/**
 * SPST (Single Pole Single Throw) Switch device definition
 * Toggle switch - stays in position when clicked
 * When closed, passes signal both ways; when open, outputs null
 */

import type { DeviceContext, PinConfiguration, ComputeResults } from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps } from "@/tools/logic/lib/devices/device-definition";
import { BidirectionalPinLine } from "@/tools/logic/lib/devices/shared/BidirectionalPinLine";
import { getDisplayValueColor } from "@/tools/logic/lib/utils";

const WIDTH = 60;
const HEIGHT = 20;

const PIN_CONFIG: PinConfiguration = {
  A: { x: 0, y: HEIGHT / 2, direction: "bidirectional" },
  B: { x: WIDTH, y: HEIGHT / 2, direction: "bidirectional" },
};

function SPSTSwitchComponent({ x, y, mode, context, onClick }: DeviceComponentProps) {
  const closed = context.state.get("closed") ?? false;

  const outputA = context.output.get("A");
  const outputB = context.output.get("B");
  const wireColor = getDisplayValueColor(closed ? (outputA ?? outputB) : null, mode);

  const handleClick = () => {
    if (mode === "run") {
      onClick?.();
    }
  };

  return (
    <g transform={`translate(${x}, ${y})`} style={{ cursor: mode === "run" ? "pointer" : "default" }} onClick={handleClick}>
      {/* Left wire */}
      <BidirectionalPinLine x1={0} y1={HEIGHT / 2} x2={15} y2={HEIGHT / 2} value={closed ? (outputA ?? outputB) : null} mode={mode} />

      {/* Right wire */}
      <BidirectionalPinLine x1={WIDTH - 15} y1={HEIGHT / 2} x2={WIDTH} y2={HEIGHT / 2} value={closed ? (outputA ?? outputB) : null} mode={mode} />

      {/* Contact points */}
      <circle cx={15} cy={HEIGHT / 2} r={3} fill={wireColor} />
      <circle cx={WIDTH - 15} cy={HEIGHT / 2} r={3} fill={wireColor} />

      {/* Switch bar */}
      {closed ? (
        // Closed - horizontal bar connecting contacts
        <line x1={15} y1={HEIGHT / 2} x2={WIDTH - 15} y2={HEIGHT / 2} stroke={wireColor} strokeWidth={2} />
      ) : (
        // Open - angled bar
        <line x1={15} y1={HEIGHT / 2} x2={WIDTH - 20} y2={HEIGHT / 2 - 10} stroke="white" strokeWidth={2} />
      )}

      {/* Connection dots at endpoints */}
      <circle cx={0} cy={HEIGHT / 2} r={3} fill={wireColor} />
      <circle cx={WIDTH} cy={HEIGHT / 2} r={3} fill={wireColor} />
    </g>
  );
}

export const SPST_SWITCH_DEFINITION: DeviceDefinition = {
  displayName: "SPST Switch",
  description: "Single-pole single-throw toggle",
  isBasic: true,
  category: "switches",
  clickable: true,

  getLayout: () => ({
    width: WIDTH,
    height: HEIGHT,
    pins: PIN_CONFIG,
  }),

  getInitialState: () => ({ closed: false }),

  compute: (context: DeviceContext): ComputeResults => {
    let closed = context.state.get("closed") ?? false;

    // Handle virtual click input - toggle closed state
    const clicked = context.input.get("<CLICK>");
    if (clicked) {
      closed = !closed;
    }

    if (closed) {
      // When closed, cross-pass the signals
      const inputA = context.input.get("A");
      const inputB = context.input.get("B");
      return [
        {
          ticks: 0,
          output: {
            A: inputB,
            B: inputA,
          },
          state: clicked ? { closed } : undefined,
        },
      ];
    } else {
      // When open, output null (high-Z)
      return [
        {
          ticks: 0,
          output: {
            A: null,
            B: null,
          },
          state: clicked ? { closed } : undefined,
        },
      ];
    }
  },

  Component: SPSTSwitchComponent,

  testCases: {
    sequences: [
      {
        description: "Open switch produces high-Z",
        steps: [
          { tick: 0, inputs: { A: true }, expectedOutputs: { A: null, B: null } },
        ],
      },
      {
        description: "Click closes switch, passes signal",
        steps: [
          { tick: 0, inputs: { A: true }, expectedOutputs: { A: null, B: null } },
          { tick: 1, inputs: { A: true, "<CLICK>": true } },
          { tick: 2, inputs: { A: true }, expectedOutputs: { B: true } },
        ],
      },
      {
        description: "Second click reopens switch",
        steps: [
          { tick: 0, inputs: { A: true, "<CLICK>": true } },
          { tick: 1, inputs: { A: true }, expectedOutputs: { B: true } },
          { tick: 2, inputs: { A: true, "<CLICK>": true } },
          { tick: 3, inputs: { A: true }, expectedOutputs: { A: null, B: null } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "SPST Switch Demo",
    description: "Single-pole single-throw toggle switch. Click to toggle position. When closed, connects VCC to LED.",
    width: 400,
    height: 250,
    schematic: {
      version: 1,
      nextDeviceId: 4,
      devices: [
        { id: "D0", type: "VCC", x: 100, y: 70 },
        { id: "D1", type: "SPST_SWITCH", x: 160, y: 110 },
        { id: "D2", type: "LED", x: 280, y: 100 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName: "A" } },
        { from: { deviceId: "D1", pinName: "B" }, to: { deviceId: "D2", pinName: "IN" } },
      ],
    },
  },
};
