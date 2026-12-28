"use client";

/**
 * Glowing LED device definition
 * LED symbol with glow effect when ON
 */

import type { DeviceContext, PinConfiguration, ComputeResults } from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps } from "@/tools/logic/lib/devices/device-definition";
import { InputPinLine } from "@/tools/logic/lib/devices/shared/InputPinLine";
import { getDisplayValueColor, getWireValue } from "@/tools/logic/lib/utils";

const WIDTH = 40;
const HEIGHT = 40;

const PIN_CONFIG: PinConfiguration = {
  IN: { x: 0, y: HEIGHT / 2, direction: "input" },
};

function GlowingLEDComponent({ x, y, mode, context }: DeviceComponentProps) {
  const inputValue = context.input.get("IN");
  // The stub and its dot are the wire's side of the bubble; the LED itself shows what it reads.
  const wireValue = getWireValue(context.input, context.pinConfig, "IN");
  const inputColor = getDisplayValueColor(wireValue, mode);
  const isOn = inputValue === true;

  const inputOpts = context.pinConfig.get("IN") ?? {};

  // LED colors
  const ledColor = isOn ? "#22c55e" : inputValue === false ? "#374151" : "#6b7280";
  const glowColor = "#22c55e";

  // Unique filter ID for this component instance
  const filterId = `led-glow-${x}-${y}`;

  // LED symbol coordinates
  const centerX = WIDTH / 2 + 4;
  const centerY = HEIGHT / 2;
  const triangleSize = 10;

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* SVG filter for glow effect */}
      <defs>
        <filter id={filterId} x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feFlood floodColor={glowColor} floodOpacity="0.8" />
          <feComposite in2="blur" operator="in" />
          <feMerge>
            <feMergeNode />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Input wire (from left) */}
      <InputPinLine
        wireX={0}
        wireY={centerY}
        orientation="left"
        length={centerX - triangleSize - 2}
        inverted={inputOpts.inverted ?? false}
        terminated={inputOpts.terminated ?? false}
        value={wireValue}
        mode={mode}
      />

      {/* LED symbol group with optional glow */}
      <g filter={isOn ? `url(#${filterId})` : undefined}>
        {/* LED triangle (diode body pointing right) */}
        <polygon
          points={`${centerX - triangleSize},${centerY - triangleSize} ${centerX - triangleSize},${centerY + triangleSize} ${centerX + 2},${centerY}`}
          fill={ledColor}
          stroke="white"
          strokeWidth={1.5}
        />

        {/* Cathode bar (vertical line) */}
        <line
          x1={centerX + 2}
          y1={centerY - triangleSize}
          x2={centerX + 2}
          y2={centerY + triangleSize}
          stroke="white"
          strokeWidth={2}
        />

        {/* Light emission arrows (diagonal lines with arrowheads) */}
        {/* Arrow 1 - upper */}
        <line x1={centerX - 4} y1={centerY - triangleSize - 2} x2={centerX + 4} y2={centerY - triangleSize - 10} stroke={isOn ? glowColor : "white"} strokeWidth={1.5} />
        <polygon
          points={`${centerX + 4},${centerY - triangleSize - 10} ${centerX + 1},${centerY - triangleSize - 6} ${centerX + 6},${centerY - triangleSize - 7}`}
          fill={isOn ? glowColor : "white"}
        />

        {/* Arrow 2 - lower */}
        <line x1={centerX} y1={centerY - triangleSize - 1} x2={centerX + 8} y2={centerY - triangleSize - 7} stroke={isOn ? glowColor : "white"} strokeWidth={1.5} />
        <polygon
          points={`${centerX + 8},${centerY - triangleSize - 7} ${centerX + 5},${centerY - triangleSize - 3} ${centerX + 10},${centerY - triangleSize - 4}`}
          fill={isOn ? glowColor : "white"}
        />
      </g>

      {/* Connection dot at input */}
      <circle cx={0} cy={centerY} r={3} fill={inputColor} />
    </g>
  );
}

export const GLOWING_LED_DEFINITION: DeviceDefinition = {
  displayName: "LED",
  description: "Glowing LED indicator",
  isBasic: true,
  category: "indicators",

  getLayout: () => ({
    width: WIDTH,
    height: HEIGHT,
    pins: PIN_CONFIG,
  }),

  compute: (_context: DeviceContext): ComputeResults => {
    // LED has no outputs - it's just a display device
    return null;
  },

  Component: GlowingLEDComponent,

  testCases: {
    truthTable: [
      { description: "Display-only device (no outputs)", inputs: { IN: true }, expectedOutputs: {} },
      { description: "Display-only device with LOW input", inputs: { IN: false }, expectedOutputs: {} },
      { description: "Display-only device with High-Z input", inputs: { IN: null }, expectedOutputs: {} },
    ],
  },

  showcaseSchematic: {
    title: "LED Demo",
    description: "An LED emits light when its input is HIGH. Connected to VCC, it glows with a nice effect.",
    width: 300,
    height: 200,
    schematic: {
      version: 1,
      nextDeviceId: 3,
      devices: [
        { id: "D0", type: "VCC", x: 80, y: 50 },
        { id: "D1", type: "LED", x: 60, y: 100 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName: "IN" } },
      ],
    },
  },
};
