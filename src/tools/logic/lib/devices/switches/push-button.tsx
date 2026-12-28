"use client";

/**
 * Push Button device definition
 * Momentary switch with configurable normally-open (NO) or normally-closed (NC) mode
 * When closed, passes signal both ways; when open, outputs null
 */

import type { DeviceContext, PinConfiguration, ParsedJSONDevice, ComputeResults } from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps, ConfigMetadata } from "@/tools/logic/lib/devices/device-definition";
import { BidirectionalPinLine } from "@/tools/logic/lib/devices/shared/BidirectionalPinLine";
import { getDisplayValueColor } from "@/tools/logic/lib/utils";

const WIDTH = 60;
const HEIGHT = 30;

const PIN_CONFIG: PinConfiguration = {
  A: { x: 0, y: HEIGHT / 2, direction: "bidirectional" },
  B: { x: WIDTH, y: HEIGHT / 2, direction: "bidirectional" },
};

function PushButtonComponent({ x, y, mode, context, onClick }: DeviceComponentProps) {
  const normallyClosedMode = (context.config.get("normallyClosedMode") as boolean | undefined) ?? false;
  const pressed = context.state.get("pressed") ?? false;

  // Button is closed when: (NC and not pressed) or (NO and pressed)
  const isClosed = normallyClosedMode ? !pressed : pressed;

  const outputA = context.output.get("A");
  const outputB = context.output.get("B");
  const wireColor = getDisplayValueColor(isClosed ? (outputA ?? outputB) : null, mode);

  const handleClick = () => {
    if (mode === "run") {
      onClick?.();
    }
  };

  return (
    <g transform={`translate(${x}, ${y})`} style={{ cursor: mode === "run" ? "pointer" : "default" }} onClick={handleClick}>
      {/* Left wire */}
      <BidirectionalPinLine x1={0} y1={HEIGHT / 2} x2={15} y2={HEIGHT / 2} value={isClosed ? (outputA ?? outputB) : null} mode={mode} />

      {/* Right wire */}
      <BidirectionalPinLine x1={WIDTH - 15} y1={HEIGHT / 2} x2={WIDTH} y2={HEIGHT / 2} value={isClosed ? (outputA ?? outputB) : null} mode={mode} />

      {/* Contact points */}
      <circle cx={15} cy={HEIGHT / 2} r={3} fill={wireColor} />
      <circle cx={WIDTH - 15} cy={HEIGHT / 2} r={3} fill={wireColor} />

      {/* Switch bar */}
      {isClosed ? (
        // Closed - horizontal bar connecting contacts
        <line x1={15} y1={HEIGHT / 2} x2={WIDTH - 15} y2={HEIGHT / 2} stroke={wireColor} strokeWidth={2} />
      ) : (
        // Open - angled bar
        <line x1={15} y1={HEIGHT / 2} x2={WIDTH - 20} y2={HEIGHT / 2 - 12} stroke="white" strokeWidth={2} />
      )}

      {/* Push button symbol (spring/actuator) */}
      <line x1={WIDTH / 2} y1={0} x2={WIDTH / 2} y2={HEIGHT / 2 - 8} stroke="white" strokeWidth={2} />
      <circle cx={WIDTH / 2} cy={0} r={4} fill="transparent" stroke="white" strokeWidth={1.5} />

      {/* NO/NC label */}
      <text x={WIDTH / 2} y={HEIGHT + 2} fill="gray" fontSize={8} textAnchor="middle">
        {normallyClosedMode ? "NC" : "NO"}
      </text>

      {/* Connection dots at endpoints */}
      <circle cx={0} cy={HEIGHT / 2} r={3} fill={wireColor} />
      <circle cx={WIDTH} cy={HEIGHT / 2} r={3} fill={wireColor} />
    </g>
  );
}

export const PUSH_BUTTON_DEFINITION: DeviceDefinition = {
  displayName: "Push Button",
  description: "Momentary switch",
  isBasic: true,
  category: "switches",
  clickable: true,

  getLayout: () => ({
    width: WIDTH,
    height: HEIGHT,
    pins: PIN_CONFIG,
  }),

  getInitialConfig: () => ({ normallyClosedMode: false }),

  getConfigMetadata: (): ConfigMetadata => ({
    normallyClosedMode: { type: "boolean", label: "Normally Closed" },
  }),

  getInitialState: () => ({ pressed: false }),

  verifyJSONConfig: (_version: number, _device: ParsedJSONDevice) => ({ success: true }),

  compute: (context: DeviceContext): ComputeResults => {
    const normallyClosedMode = (context.config.get("normallyClosedMode") as boolean | undefined) ?? false;
    let pressed = context.state.get("pressed") ?? false;

    // Handle virtual click input - toggle pressed state
    const clicked = context.input.get("<CLICK>");
    if (clicked) {
      pressed = !pressed;
    }

    // Button is closed when: (NC and not pressed) or (NO and pressed)
    const isClosed = normallyClosedMode ? !pressed : pressed;

    if (isClosed) {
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
          state: clicked ? { pressed } : undefined,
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
          state: clicked ? { pressed } : undefined,
        },
      ];
    }
  },

  Component: PushButtonComponent,

  testCases: {
    sequences: [
      {
        description: "Normally open: click closes switch, passes signal",
        config: { normallyClosedMode: false },
        steps: [
          { tick: 0, inputs: { A: true }, expectedOutputs: { A: null, B: null } },
          { tick: 1, inputs: { A: true, "<CLICK>": true } },
          { tick: 2, inputs: { A: true }, expectedOutputs: { B: true } },
        ],
      },
      {
        description: "Normally open: second click opens switch",
        config: { normallyClosedMode: false },
        steps: [
          { tick: 0, inputs: { A: true, "<CLICK>": true } },
          { tick: 1, inputs: { A: true }, expectedOutputs: { B: true } },
          { tick: 2, inputs: { A: true, "<CLICK>": true } },
          { tick: 3, inputs: { A: true }, expectedOutputs: { A: null, B: null } },
        ],
      },
      {
        description: "Normally closed: starts closed, click opens",
        config: { normallyClosedMode: true },
        steps: [
          { tick: 0, inputs: { A: true }, expectedOutputs: { B: true } },
          { tick: 1, inputs: { A: true, "<CLICK>": true } },
          { tick: 2, inputs: { A: true }, expectedOutputs: { A: null, B: null } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "Push Button Demo",
    description: "Momentary switch (normally open). Click and hold the button to connect VCC to LED. Release to disconnect.",
    width: 400,
    height: 250,
    schematic: {
      version: 1,
      nextDeviceId: 4,
      devices: [
        { id: "D0", type: "VCC", x: 100, y: 80 },
        { id: "D1", type: "PUSH_BUTTON", x: 160, y: 120 },
        { id: "D2", type: "LED", x: 280, y: 105 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName: "A" } },
        { from: { deviceId: "D1", pinName: "B" }, to: { deviceId: "D2", pinName: "IN" } },
      ],
    },
  },
};
