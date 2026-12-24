"use client";

/**
 * Shared base component for variable-input logic gates
 * Handles N-input gates with dynamic pin rendering
 */

import type { ReactNode } from "react";
import type { ComponentMode, DeviceContext } from "@/tools/logic/lib/types";
import { InputPinLine } from "@/tools/logic/lib/devices/shared/InputPinLine";
import { OutputPinLine } from "@/tools/logic/lib/devices/shared/OutputPinLine";
import { getRawInput } from "@/tools/logic/lib/utils";
import {
  VARIABLE_GATE_PIN_SPACING,
  VARIABLE_GATE_PIN_LENGTH,
  calculateGateHeight,
} from "@/tools/logic/lib/devices/shared/variable-input-helpers";

export const VARIABLE_GATE_WIDTH = 50;
export const OUTPUT_BUBBLE_RADIUS = 5;

export interface VariableInputGateBaseProps {
  x: number;
  y: number;
  mode: ComponentMode;
  context: DeviceContext;
  /** X position where the gate body ends (for output pin line start) */
  bodyEndX: number;
  /** Radius of the output inversion bubble, 0 for non-inverted gates */
  outputBubbleRadius?: number;
  /** Render function for the gate body (path elements) */
  renderBody: (fillColor: string, height: number) => ReactNode;
}

export function VariableInputGateBase({
  x,
  y,
  mode,
  context,
  bodyEndX,
  outputBubbleRadius = 0,
  renderBody,
}: VariableInputGateBaseProps) {
  const inputCount = (context.config.get("inputCount") as number | undefined) ?? 2;
  const outputValue = context.output.get("Y");
  const isActive = mode === "run" && outputValue === true;
  const fillColor = isActive ? "rgba(34, 197, 94, 0.1)" : "transparent";

  const height = calculateGateHeight(inputCount);
  const totalPinHeight = (inputCount - 1) * VARIABLE_GATE_PIN_SPACING;
  const startY = -totalPinHeight / 2;

  // Output pin position
  const outputPinX = VARIABLE_GATE_WIDTH + VARIABLE_GATE_PIN_LENGTH;
  const outputPinLineStartX = bodyEndX + (outputBubbleRadius > 0 ? outputBubbleRadius * 2 : 0);
  const outputOpts = context.pinConfig.get("Y") ?? {};

  // Generate input pins data
  const inputs = [];
  for (let i = 0; i < inputCount; i++) {
    const pinName = `IN${i}`;
    const pinY = startY + i * VARIABLE_GATE_PIN_SPACING;
    const pinOpts = context.pinConfig.get(pinName) ?? {};
    const value = getRawInput(context.input, context.pinConfig, pinName);
    inputs.push({ pinName, pinY, pinOpts, value });
  }

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Input pins */}
      {inputs.map(({ pinName, pinY, pinOpts, value }) => (
        <InputPinLine
          key={pinName}
          wireX={-VARIABLE_GATE_PIN_LENGTH}
          wireY={pinY}
          orientation="left"
          length={VARIABLE_GATE_PIN_LENGTH}
          inverted={pinOpts.inverted ?? false}
          terminated={pinOpts.terminated ?? false}
          value={value}
          mode={mode}
        />
      ))}

      {/* Output pin */}
      <OutputPinLine
        bodyX={outputPinLineStartX}
        bodyY={0}
        orientation="right"
        length={outputPinX - outputPinLineStartX}
        inverted={outputOpts.inverted ?? false}
        openCollector={outputOpts.openCollector ?? false}
        terminated={outputOpts.terminated ?? false}
        value={outputValue}
        mode={mode}
      />

      {/* Gate body (provided by specific gate) */}
      {renderBody(fillColor, height)}

      {/* Built-in output inversion bubble (for NAND, NOR, XNOR) */}
      {outputBubbleRadius > 0 && (
        <circle
          cx={bodyEndX + outputBubbleRadius}
          cy={0}
          r={outputBubbleRadius}
          fill="transparent"
          stroke="white"
          strokeWidth={2}
        />
      )}
    </g>
  );
}
