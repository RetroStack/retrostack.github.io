/**
 * BI/RBO on the BCD to 7-segment decoders ('46, '47, '48, '247, '248).
 *
 * It is one pin with two jobs, wired-AND. Pulled LOW from outside it is the
 * blanking input, which each part's compute reads. And the part pulls it LOW
 * itself, as the ripple-blanking output, while it blanks a zero: RBI LOW,
 * the lamp test not asserted, and D to A all LOW. Wired to the next digit's
 * RBI, that is what makes a row of digits drop its leading zeros. Otherwise
 * the part lets go of it.
 *
 * The parts read the pin and never drove it, so the next digit was told
 * nothing.
 */

import type { ComputeResults, DeviceContext, LogicValue } from "@/tools/logic/lib/types";
import type { DeviceDefinition } from "@/tools/logic/lib/devices/device-definition";
import { getSingleInput } from "@/tools/logic/lib/utils";

/** What the part puts on BI/RBO: LOW while it ripple-blanks a zero, and nothing otherwise. */
function rippleBlankingOutput(context: DeviceContext): LogicValue {
  const level = (name: string) => getSingleInput(context.input, name);
  const zero = ["A", "B", "C", "D"].every((name) => level(name) === false);
  return level("RBI") === false && level("LT") !== false && zero ? false : null;
}

/** A decoder's compute, with its BI pin driven as the ripple-blanking output as well. */
export function withRippleBlankingOutput(compute: DeviceDefinition["compute"]): DeviceDefinition["compute"] {
  return (context: DeviceContext): ComputeResults => {
    const results = compute(context);
    const BI = rippleBlankingOutput(context);
    return results && results.map((result) => ({ ...result, output: { ...result.output, BI } }));
  };
}
