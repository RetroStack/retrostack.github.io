"use client";

/**
 * SPDT (Single Pole Double Throw) Switch device definition
 * Three terminal switch - COMMON connects to either NO or NC based on position
 */

import type { DeviceContext, PinConfiguration, ComputeResults } from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps } from "@/tools/logic/lib/devices/device-definition";
import { BidirectionalPinLine } from "@/tools/logic/lib/devices/shared/BidirectionalPinLine";
import { getDisplayValueColor } from "@/tools/logic/lib/utils";

const WIDTH = 60;
const HEIGHT = 40;

const PIN_CONFIG: PinConfiguration = {
  COMMON: { x: 0, y: HEIGHT / 2, direction: "bidirectional" },
  NO: { x: WIDTH, y: 5, direction: "bidirectional" },
  NC: { x: WIDTH, y: HEIGHT - 5, direction: "bidirectional" },
};

function SPDTSwitchComponent({ x, y, mode, context, onClick }: DeviceComponentProps) {
  const position = (context.state.get("position") as "NO" | "NC") ?? "NO";

  const outputCommon = context.output.get("COMMON");
  const outputNO = context.output.get("NO");
  const outputNC = context.output.get("NC");

  // Get wire colors based on which terminal is active
  const commonColor = getDisplayValueColor(outputCommon, mode);
  const noColor = getDisplayValueColor(position === "NO" ? outputNO : null, mode);
  const ncColor = getDisplayValueColor(position === "NC" ? outputNC : null, mode);

  const handleClick = () => {
    if (mode === "run") {
      onClick?.();
    }
  };

  // Calculate switch bar endpoint based on position
  const switchEndX = WIDTH - 15;
  const switchEndY = position === "NO" ? 5 : HEIGHT - 5;

  return (
    <g transform={`translate(${x}, ${y})`} style={{ cursor: mode === "run" ? "pointer" : "default" }} onClick={handleClick}>
      {/* Common terminal wire */}
      <BidirectionalPinLine x1={0} y1={HEIGHT / 2} x2={15} y2={HEIGHT / 2} value={outputCommon} mode={mode} />

      {/* NO terminal wire */}
      <BidirectionalPinLine x1={WIDTH - 15} y1={5} x2={WIDTH} y2={5} value={position === "NO" ? outputNO : null} mode={mode} />

      {/* NC terminal wire */}
      <BidirectionalPinLine x1={WIDTH - 15} y1={HEIGHT - 5} x2={WIDTH} y2={HEIGHT - 5} value={position === "NC" ? outputNC : null} mode={mode} />

      {/* Contact points */}
      <circle cx={15} cy={HEIGHT / 2} r={3} fill={commonColor} />
      <circle cx={WIDTH - 15} cy={5} r={3} fill={noColor} />
      <circle cx={WIDTH - 15} cy={HEIGHT - 5} r={3} fill={ncColor} />

      {/* Switch bar from common to active terminal */}
      <line x1={15} y1={HEIGHT / 2} x2={switchEndX} y2={switchEndY} stroke={commonColor} strokeWidth={2} />

      {/* Terminal labels */}
      <text x={WIDTH + 5} y={8} fill="gray" fontSize={8}>
        NO
      </text>
      <text x={WIDTH + 5} y={HEIGHT - 2} fill="gray" fontSize={8}>
        NC
      </text>

      {/* Connection dots at endpoints */}
      <circle cx={0} cy={HEIGHT / 2} r={3} fill={commonColor} />
      <circle cx={WIDTH} cy={5} r={3} fill={noColor} />
      <circle cx={WIDTH} cy={HEIGHT - 5} r={3} fill={ncColor} />
    </g>
  );
}

export const SPDT_SWITCH_DEFINITION: DeviceDefinition = {
  displayName: "SPDT Switch",
  description: "Single-pole double-throw toggle",
  category: "switches",
  clickable: true,

  getLayout: () => ({
    width: WIDTH,
    height: HEIGHT,
    pins: PIN_CONFIG,
  }),

  getInitialState: () => ({ position: "NO" as "NO" | "NC" }),

  compute: (context: DeviceContext): ComputeResults => {
    let position = (context.state.get("position") as "NO" | "NC") ?? "NO";

    // Handle virtual click input - toggle position
    const clicked = context.input.get("<CLICK>");
    if (clicked) {
      position = position === "NO" ? "NC" : "NO";
    }

    const inputCommon = context.input.get("COMMON");
    const inputNO = context.input.get("NO");
    const inputNC = context.input.get("NC");

    if (position === "NO") {
      // COMMON connected to NO
      return [
        {
          ticks: 0,
          output: {
            COMMON: inputNO,
            NO: inputCommon,
            NC: null, // NC is disconnected
          },
          state: clicked ? { position } : undefined,
        },
      ];
    } else {
      // COMMON connected to NC
      return [
        {
          ticks: 0,
          output: {
            COMMON: inputNC,
            NO: null, // NO is disconnected
            NC: inputCommon,
          },
          state: clicked ? { position } : undefined,
        },
      ];
    }
  },

  Component: SPDTSwitchComponent,

  testCases: {
    sequences: [
      {
        description: "Default position (NO) connects COMMON to NO terminal",
        steps: [
          { tick: 0, inputs: { NO: true, NC: false }, expectedOutputs: { COMMON: true, NO: null, NC: null } },
        ],
      },
      {
        description: "Click toggles to NC position",
        steps: [
          { tick: 0, inputs: { NO: true, NC: false }, expectedOutputs: { COMMON: true } },
          { tick: 1, inputs: { NO: true, NC: false, "<CLICK>": true } },
          { tick: 2, inputs: { NO: true, NC: false }, expectedOutputs: { COMMON: false, NO: null } },
        ],
      },
      {
        description: "NC position connects COMMON to NC terminal",
        steps: [
          { tick: 0, inputs: { NO: false, NC: true, "<CLICK>": true } },
          { tick: 1, inputs: { NO: false, NC: true }, expectedOutputs: { COMMON: true } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "SPDT Switch Demo",
    description: "Single-pole double-throw switch. Click to toggle between NO (GND) and NC (VCC) terminals. LED follows selected input.",
    width: 400,
    height: 250,
    schematic: {
      version: 1,
      nextDeviceId: 5,
      devices: [
        { id: "D0", type: "GND", x: 280, y: 60 },
        { id: "D1", type: "VCC", x: 280, y: 160 },
        { id: "D2", type: "SPDT_SWITCH", x: 180, y: 100 },
        { id: "D3", type: "LED", x: 80, y: 100 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "NO" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "NC" } },
        { from: { deviceId: "D2", pinName: "COMMON" }, to: { deviceId: "D3", pinName: "IN" } },
      ],
    },
  },
};
