/**
 * Passing an Invalid input on.
 *
 * Invalid (`undefined`) is a conflict between drivers: the input has a level,
 * and nobody can say which. A part's compute, written for levels, reads it
 * with `=== true` and so takes it for LOW, or inverts it into HIGH: the
 * conflict comes out of the part as a clean level.
 *
 * `withInvalidPassedOn` computes the part once for each level its Invalid
 * inputs could have. An output that comes out the same every time does not
 * depend on them and keeps its value; one that differs is Invalid. A decoder
 * with one address bit Invalid has two outputs Invalid, the two it could be
 * selecting, and the rest as they are. With more than six inputs Invalid at
 * once the combinations are sampled, not counted through.
 *
 * Controls are left out of it. An enable, a strobe or a blanking input
 * asserts at one level only, and anything else, Invalid included, is "not
 * asserted": that rule was the same in every part and stays.
 */

import type { DeviceContext, SignalValue } from "@/tools/logic/lib/types";
import type { DeviceDefinition } from "@/tools/logic/lib/devices/device-definition";

type Compute = DeviceDefinition["compute"];

/** Up to this many Invalid inputs, every combination of their levels is computed. */
const MOST_INVALID_INPUTS = 6;
/** Beyond it, this many mixtures of levels, besides all low and all high. */
const MIXTURES = 30;

/** The levels to try for `count` Invalid inputs: every combination, or a fixed sample of them. */
function levelsToTry(count: number): boolean[][] {
  if (count <= MOST_INVALID_INPUTS) {
    return Array.from({ length: 1 << count }, (_, levels) => Array.from({ length: count }, (__, bit) => ((levels >> bit) & 1) === 1));
  }
  const tries = [new Array<boolean>(count).fill(false), new Array<boolean>(count).fill(true)];
  let seed = 0x2f6e2b1;
  for (let i = 0; i < MIXTURES; i += 1) {
    tries.push(Array.from({ length: count }, () => (((seed = (seed * 1664525 + 1013904223) >>> 0) >>> 16) & 1) === 1));
  }
  return tries;
}

/**
 * `compute`, with Invalid on any input but the `controls` passed on to the
 * outputs it decides. For a part that keeps no state and answers at once:
 * one that returns a state or more than one result is computed as it is.
 */
export function withInvalidPassedOn(compute: Compute, controls: readonly string[]): Compute {
  const kept = new Set(controls);
  return (context: DeviceContext) => {
    const invalid: string[] = [];
    for (const [name, value] of context.input) {
      if (value === undefined && !kept.has(name)) invalid.push(name);
    }
    if (invalid.length === 0) return compute(context);

    const outcomes: Array<Record<string, SignalValue>> = [];
    for (const levels of levelsToTry(invalid.length)) {
      const input = new Map(context.input);
      invalid.forEach((name, i) => input.set(name, levels[i]));
      const results = compute({ ...context, input });
      const [only] = results ?? [];
      if (!only?.output || results?.length !== 1 || only.state) return compute(context);
      outcomes.push(only.output);
    }

    const output: Record<string, SignalValue> = {};
    for (const [name, value] of Object.entries(outcomes[0])) {
      output[name] = outcomes.every((outcome) => outcome[name] === value) ? value : undefined;
    }
    return [{ ticks: 0, output }];
  };
}
