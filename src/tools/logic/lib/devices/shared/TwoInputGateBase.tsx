"use client";

/**
 * Shared base component for two-input logic gates (AND, OR, NAND, NOR, XOR, XNOR)
 * Handles common rendering logic: input pins, output pin, inversion bubbles, open-collector
 */

import type { ReactNode } from "react";
import type { PinConfiguration, ComponentMode, LogicValue } from "@/tools/logic/lib/types";
import { InputPinLine } from "@/tools/logic/components/InputPinLine";
import { OutputPinLine } from "@/tools/logic/components/OutputPinLine";

export const GATE_WIDTH = 50;
export const GATE_HEIGHT = 40;
export const GATE_PIN_LENGTH = 20;
export const GATE_PIN_SPACING = 16;
export const OUTPUT_BUBBLE_RADIUS = 5;

export interface TwoInputGateBaseProps {
  x: number;
  y: number;
  mode: ComponentMode;
  outputValue: LogicValue;
  in0Value: LogicValue;
  in1Value: LogicValue;
  isIN0Inverted: boolean;
  isIN1Inverted: boolean;
  isOutputOC: boolean;
  pinConfig: PinConfiguration;
  /** X position where the gate body ends (for output pin line start) */
  bodyEndX: number;
  /** Radius of the output inversion bubble, 0 for non-inverted gates */
  outputBubbleRadius?: number;
  /** Render function for the gate body (path elements) */
  renderBody: (fillColor: string) => ReactNode;
}

export function TwoInputGateBase({
  x,
  y,
  mode,
  outputValue,
  in0Value,
  in1Value,
  isIN0Inverted,
  isIN1Inverted,
  isOutputOC,
  pinConfig,
  bodyEndX,
  outputBubbleRadius = 0,
  renderBody,
}: TwoInputGateBaseProps) {
  const isActive = mode === "run" && outputValue === true;
  const fillColor = isActive ? "rgba(34, 197, 94, 0.1)" : "transparent";

  const in0Pin = pinConfig["IN0"];
  const in1Pin = pinConfig["IN1"];
  const yPin = pinConfig["Y"];

  // Output pin line starts after the gate body and optional output bubble
  const outputPinLineStartX = bodyEndX + (outputBubbleRadius > 0 ? outputBubbleRadius * 2 : 0);

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* IN0 pin */}
      <InputPinLine
        wireX={in0Pin.x}
        wireY={in0Pin.y}
        orientation="left"
        length={-in0Pin.x}
        inverted={isIN0Inverted}
        value={in0Value}
        mode={mode}
      />

      {/* IN1 pin */}
      <InputPinLine
        wireX={in1Pin.x}
        wireY={in1Pin.y}
        orientation="left"
        length={-in1Pin.x}
        inverted={isIN1Inverted}
        value={in1Value}
        mode={mode}
      />

      {/* Output pin */}
      <OutputPinLine
        bodyX={outputPinLineStartX}
        bodyY={yPin.y}
        orientation="right"
        length={yPin.x - outputPinLineStartX}
        openCollector={isOutputOC}
        value={outputValue}
        mode={mode}
      />

      {/* Gate body (provided by specific gate) */}
      {renderBody(fillColor)}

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
