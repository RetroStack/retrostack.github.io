"use client";

/**
 * Gated D Latch device definition
 * Level-sensitive - transparent when EN=HIGH, holds when EN=LOW
 * Q follows D when enabled, holds previous value when disabled
 */

import type {
  DeviceContext,
  PinConfiguration,
  ComputeResults,
} from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps } from "@/tools/logic/lib/devices/device-definition";
import { InputPinLine } from "@/tools/logic/lib/devices/shared/InputPinLine";
import { OutputPinLine } from "@/tools/logic/lib/devices/shared/OutputPinLine";
import { getRawInput, getSingleInput } from "@/tools/logic/lib/utils";
import { generateTextCounterTransformAtPosition } from "@/tools/logic/lib/transform-utils";

const WIDTH = 50;
const HEIGHT = 50;
const PIN_LENGTH = 20;
const PIN_SPACING = 16;

const PIN_CONFIG: PinConfiguration = {
  D: { x: -PIN_LENGTH, y: -PIN_SPACING * 0.5, direction: "input" },
  EN: { x: -PIN_LENGTH, y: PIN_SPACING * 0.5, direction: "input" },
  Q: { x: WIDTH + PIN_LENGTH, y: -PIN_SPACING * 0.5, direction: "output", initiator: false },
  QB: { x: WIDTH + PIN_LENGTH, y: PIN_SPACING * 0.5, direction: "output", initiator: false },
};

function GatedDLatchComponent({ x, y, mode, context, transform }: DeviceComponentProps) {
  const qValue = context.output.get("Q");
  const isActive = mode === "run" && qValue === true;
  const fillColor = isActive ? "rgba(34, 197, 94, 0.1)" : "transparent";

  const dValue = getRawInput(context.input, context.pinConfig, "D");
  const enValue = getRawInput(context.input, context.pinConfig, "EN");

  const dOpts = context.pinConfig.get("D") ?? {};
  const enOpts = context.pinConfig.get("EN") ?? {};
  const qOpts = context.pinConfig.get("Q") ?? {};
  const qbOpts = context.pinConfig.get("QB") ?? {};

  const dTextTransform = transform ? generateTextCounterTransformAtPosition(8, -PIN_SPACING * 0.5 + 4, transform) : undefined;
  const enTextTransform = transform ? generateTextCounterTransformAtPosition(8, PIN_SPACING * 0.5 + 4, transform) : undefined;
  const qTextTransform = transform ? generateTextCounterTransformAtPosition(WIDTH - 12, -PIN_SPACING * 0.5 + 4, transform) : undefined;
  const qbTextTransform = transform ? generateTextCounterTransformAtPosition(WIDTH - 16, PIN_SPACING * 0.5 + 4, transform) : undefined;

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* D input pin */}
      <InputPinLine wireX={-PIN_LENGTH} wireY={-PIN_SPACING * 0.5} orientation="left" length={PIN_LENGTH}
        inverted={dOpts.inverted ?? false} terminated={dOpts.terminated ?? false} value={dValue} mode={mode} />
      <text x={8} y={-PIN_SPACING * 0.5 + 4} fill="white" fontSize={9} transform={dTextTransform}>D</text>

      {/* EN input pin */}
      <InputPinLine wireX={-PIN_LENGTH} wireY={PIN_SPACING * 0.5} orientation="left" length={PIN_LENGTH}
        inverted={enOpts.inverted ?? false} terminated={enOpts.terminated ?? false} value={enValue} mode={mode} />
      <text x={8} y={PIN_SPACING * 0.5 + 4} fill="white" fontSize={9} transform={enTextTransform}>EN</text>

      {/* Q output pin */}
      <OutputPinLine bodyX={WIDTH} bodyY={-PIN_SPACING * 0.5} orientation="right" length={PIN_LENGTH}
        inverted={qOpts.inverted ?? false} openCollector={qOpts.openCollector ?? false}
        terminated={qOpts.terminated ?? false} value={qValue} mode={mode} />
      <text x={WIDTH - 12} y={-PIN_SPACING * 0.5 + 4} fill="white" fontSize={9} textAnchor="end" transform={qTextTransform}>Q</text>

      {/* QB output pin */}
      <OutputPinLine bodyX={WIDTH} bodyY={PIN_SPACING * 0.5} orientation="right" length={PIN_LENGTH}
        inverted={qbOpts.inverted ?? false} openCollector={qbOpts.openCollector ?? false}
        terminated={qbOpts.terminated ?? false} value={context.output.get("QB")} mode={mode} />
      <text x={WIDTH - 16} y={PIN_SPACING * 0.5 + 4} fill="white" fontSize={9} textAnchor="end" transform={qbTextTransform}>QB</text>

      {/* Latch body */}
      <rect x={0} y={-HEIGHT / 2} width={WIDTH} height={HEIGHT} fill={fillColor} stroke="white" strokeWidth={2} />
    </g>
  );
}

export const GATED_D_LATCH_DEFINITION: DeviceDefinition = {
  displayName: "Gated D Latch",
  description: "Level-sensitive D latch - transparent when EN=HIGH",
  isBasic: false,
  category: "flip-flops",

  getLayout: () => ({
    width: WIDTH,
    height: HEIGHT,
    pins: PIN_CONFIG,
  }),

  getInitialState: () => ({ q: false }),

  compute: (context: DeviceContext): ComputeResults => {
    const d = getSingleInput(context.input, "D");
    const en = getSingleInput(context.input, "EN");

    let q = context.state.get("q") as boolean;

    // Level-sensitive: when EN is HIGH, Q follows D
    if (en === true) {
      if (d === true) {
        q = true;
      } else if (d === false) {
        q = false;
      }
      // If D is null/undefined, hold state
    }
    // When EN is LOW, hold state (do nothing)

    return [
      {
        ticks: 0,
        output: { Q: q, QB: !q },
        state: { q },
      },
    ];
  },

  Component: GatedDLatchComponent,

  showcaseSchematic: {
    title: "Gated D Latch Demo",
    description: "Level-sensitive latch. While EN is HIGH, Q follows D: click D (top) to change it. Click EN (bottom) to make it LOW, and Q holds whatever D does.",
    width: 450,
    height: 250,
    schematic: {
      version: 1,
      nextDeviceId: 7,
      devices: [
        // Clicked, each toggles between HIGH and LOW: D to change the data, EN to open and close the latch
        { id: "D0", type: "VALUE_TOGGLE", x: 70, y: 60 },
        { id: "D1", type: "VALUE_TOGGLE", x: 70, y: 120 },
        { id: "D2", type: "GATED_D_LATCH", x: 200, y: 105 },
        { id: "D3", type: "LED", x: 320, y: 75 },
        { id: "D4", type: "LED", x: 320, y: 115 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "D" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "EN" } },
        { from: { deviceId: "D2", pinName: "Q" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "QB" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },

  testCases: {
    sequences: [
      {
        description: "Transparent mode: EN=HIGH, Q follows D=HIGH",
        steps: [
          { tick: 0, inputs: { D: true, EN: true }, expectedOutputs: { Q: true, QB: false } },
        ],
      },
      {
        description: "Transparent mode: EN=HIGH, Q follows D=LOW",
        steps: [
          { tick: 0, inputs: { D: false, EN: true }, expectedOutputs: { Q: false, QB: true } },
        ],
      },
      {
        description: "Opaque mode: EN=LOW, Q holds previous state",
        steps: [
          { tick: 0, inputs: { D: true, EN: true }, expectedOutputs: { Q: true } },
          { tick: 1, inputs: { EN: false } },
          { tick: 2, inputs: { D: false }, expectedOutputs: { Q: true, QB: false } },
        ],
      },
      {
        description: "Transition from opaque to transparent",
        steps: [
          { tick: 0, inputs: { D: false, EN: false }, expectedOutputs: { Q: false } },
          { tick: 1, inputs: { D: true } },
          { tick: 2, inputs: { EN: true }, expectedOutputs: { Q: true, QB: false } },
        ],
      },
    ],
  },
};
