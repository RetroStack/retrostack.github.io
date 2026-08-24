/**
 * Helpers for devices with variable input counts (N-input gates, etc.)
 * Provides consistent pin generation and height calculation.
 */

import type { PinConfiguration } from "@/tools/logic/lib/types";

// The same pin geometry the fixed-input gate devices use (see gates/aoi-gate.tsx)
export const VARIABLE_GATE_PIN_SPACING = 16;
export const VARIABLE_GATE_PIN_LENGTH = 20;
export const VARIABLE_GATE_MIN_HEIGHT = 40;

/**
 * Generate input pins for a gate with N inputs
 * Pins are named IN0, IN1, IN2, etc.
 * Centered vertically around y=0
 *
 * @param inputCount - Number of input pins to generate (min 2)
 * @returns Pin configuration object with IN0, IN1, ... INn-1
 */
export function generateInputPins(inputCount: number): PinConfiguration {
  const pins: PinConfiguration = {};
  const totalHeight = (inputCount - 1) * VARIABLE_GATE_PIN_SPACING;
  const startY = -totalHeight / 2;

  for (let i = 0; i < inputCount; i++) {
    pins[`IN${i}`] = {
      x: -VARIABLE_GATE_PIN_LENGTH,
      y: startY + i * VARIABLE_GATE_PIN_SPACING,
      direction: "input",
    };
  }

  return pins;
}

/**
 * Calculate gate height based on input count
 * Ensures minimum height and proper spacing for all inputs
 *
 * @param inputCount - Number of inputs
 * @returns Height in pixels (centered on y=0, so -height/2 to +height/2)
 */
export function calculateGateHeight(inputCount: number): number {
  // Height needed to fit all inputs with spacing
  const needed = (inputCount - 1) * VARIABLE_GATE_PIN_SPACING + VARIABLE_GATE_PIN_SPACING;
  return Math.max(VARIABLE_GATE_MIN_HEIGHT, needed);
}
