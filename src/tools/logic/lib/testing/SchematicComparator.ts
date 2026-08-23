/**
 * SchematicComparator - Utility for comparing two schematics for functional equivalence
 *
 * Compares the outputs of two schematics given the same inputs to verify
 * they produce equivalent results.
 */

import { HeadlessLogicRuntime } from "@/tools/logic/lib/HeadlessLogicRuntime";
import type { SignalValue } from "@/tools/logic/lib/types";

/**
 * Result of comparing two schematics
 */
export interface ComparisonResult {
  /** Whether all tested input combinations produced matching outputs */
  passed: boolean;
  /** Number of input combinations tested */
  inputsTested: number;
  /** Details of any failed input combinations */
  failedInputs: Array<{
    inputs: Record<string, SignalValue>;
    schematic1Outputs: Record<string, SignalValue>;
    schematic2Outputs: Record<string, SignalValue>;
  }>;
}

/**
 * Compare two schematics for functional equivalence
 *
 * Loads both schematics, applies each input combination to both,
 * and compares the resulting outputs.
 *
 * @param schematic1Json JSON string for the first schematic
 * @param schematic2Json JSON string for the second schematic
 * @param inputCombinations Array of input combinations to test
 * @param options Optional settings
 * @returns ComparisonResult with pass/fail and any mismatches
 */
export function compareSchematicsForEquivalence(
  schematic1Json: string,
  schematic2Json: string,
  inputCombinations: Array<Record<string, SignalValue>>,
  options?: {
    /** Number of ticks to wait for outputs to settle (default: 100) */
    ticksToSettle?: number;
  },
): ComparisonResult {
  const ticksToSettle = options?.ticksToSettle ?? 100;
  const failedInputs: ComparisonResult["failedInputs"] = [];

  // Load both schematics
  const runtime1 = HeadlessLogicRuntime.fromJSON(schematic1Json);
  const runtime2 = HeadlessLogicRuntime.fromJSON(schematic2Json);

  for (const inputs of inputCombinations) {
    // Reset both runtimes
    runtime1.reset();
    runtime2.reset();

    // Apply inputs and run
    runtime1.setInputs(inputs);
    runtime2.setInputs(inputs);

    runtime1.runTicks(ticksToSettle);
    runtime2.runTicks(ticksToSettle);

    // Get outputs
    const outputs1 = runtime1.getOutputs();
    const outputs2 = runtime2.getOutputs();

    // Compare outputs
    if (!outputsEqual(outputs1, outputs2)) {
      failedInputs.push({
        inputs,
        schematic1Outputs: outputs1,
        schematic2Outputs: outputs2,
      });
    }
  }

  return {
    passed: failedInputs.length === 0,
    inputsTested: inputCombinations.length,
    failedInputs,
  };
}

/**
 * Generate all boolean combinations for a given set of labels
 *
 * Creates 2^n combinations where n is the number of labels.
 * Useful for exhaustive truth table testing.
 *
 * @param labels Array of input label names
 * @returns Array of all boolean input combinations
 *
 * @example
 * generateBooleanCombinations(["A", "B"])
 * // Returns:
 * // [
 * //   { A: false, B: false },
 * //   { A: true, B: false },
 * //   { A: false, B: true },
 * //   { A: true, B: true },
 * // ]
 */
export function generateBooleanCombinations(labels: string[]): Array<Record<string, boolean>> {
  const combinations: Array<Record<string, boolean>> = [];
  const count = Math.pow(2, labels.length);

  for (let i = 0; i < count; i++) {
    const combo: Record<string, boolean> = {};
    for (let j = 0; j < labels.length; j++) {
      // Extract bit j from i
      combo[labels[j]] = Boolean((i >> j) & 1);
    }
    combinations.push(combo);
  }

  return combinations;
}

/**
 * Generate boolean combinations up to a limit
 *
 * For large numbers of inputs, generates a limited number of
 * random combinations instead of all 2^n combinations.
 *
 * @param labels Array of input label names
 * @param limit Maximum number of combinations to generate
 * @returns Array of boolean input combinations
 */
export function generateLimitedBooleanCombinations(labels: string[], limit: number): Array<Record<string, boolean>> {
  const totalCombinations = Math.pow(2, labels.length);

  // If we can generate all, do so
  if (totalCombinations <= limit) {
    return generateBooleanCombinations(labels);
  }

  // Generate random unique combinations
  const combinations: Array<Record<string, boolean>> = [];
  const seen = new Set<number>();

  while (combinations.length < limit) {
    const randomIndex = Math.floor(Math.random() * totalCombinations);

    if (!seen.has(randomIndex)) {
      seen.add(randomIndex);

      const combo: Record<string, boolean> = {};
      for (let j = 0; j < labels.length; j++) {
        combo[labels[j]] = Boolean((randomIndex >> j) & 1);
      }
      combinations.push(combo);
    }
  }

  return combinations;
}

/**
 * Compare two output records for equality
 */
function outputsEqual(outputs1: Record<string, SignalValue>, outputs2: Record<string, SignalValue>): boolean {
  const keys1 = Object.keys(outputs1);
  const keys2 = Object.keys(outputs2);

  // Check all keys in outputs1
  for (const key of keys1) {
    if (!signalValuesEqual(outputs1[key], outputs2[key])) {
      return false;
    }
  }

  // Check for extra keys in outputs2
  for (const key of keys2) {
    if (!(key in outputs1)) {
      return false;
    }
  }

  return true;
}

/**
 * Compare two signal values for equality
 */
function signalValuesEqual(a: SignalValue, b: SignalValue): boolean {
  if (a === b) return true;
  if (a === null || b === null) return a === b;
  if (a === undefined || b === undefined) return a === b;

  if (typeof a === "object" && typeof b === "object") {
    const keysA = Object.keys(a);
    const keysB = Object.keys(b);
    if (keysA.length !== keysB.length) return false;
    for (const key of keysA) {
      if (a[key] !== b[key]) return false;
    }
    return true;
  }

  return false;
}
