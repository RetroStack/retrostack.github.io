// Index file for generator devices

import { FREE_CLOCK_DEFINITION } from "./free-clock";
import { GATED_CLOCK_DEFINITION } from "./gated-clock";
import { FREE_RANDOM_DEFINITION } from "./free-random";
import { GATED_RANDOM_DEFINITION } from "./gated-random";
import { TRUTH_TABLE_INPUT_DEFINITION } from "./truth-table-input";

export const GENERATOR_DEVICES = {
  FREE_CLOCK: FREE_CLOCK_DEFINITION,
  GATED_CLOCK: GATED_CLOCK_DEFINITION,
  FREE_RANDOM: FREE_RANDOM_DEFINITION,
  GATED_RANDOM: GATED_RANDOM_DEFINITION,
  TRUTH_TABLE_INPUT: TRUTH_TABLE_INPUT_DEFINITION,
} as const;
