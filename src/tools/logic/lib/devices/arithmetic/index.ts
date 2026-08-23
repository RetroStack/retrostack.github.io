// Index file for arithmetic devices

import { HALF_ADDER_DEFINITION } from "./half-adder";
import { FULL_ADDER_DEFINITION } from "./full-adder";
import { COMPARATOR_DEFINITION } from "./comparator";

export const ARITHMETIC_DEVICES = {
  HALF_ADDER: HALF_ADDER_DEFINITION,
  FULL_ADDER: FULL_ADDER_DEFINITION,
  COMPARATOR: COMPARATOR_DEFINITION,
} as const;
