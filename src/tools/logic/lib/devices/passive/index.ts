// Index file for passive devices

import { PULL_UP_RESISTOR_DEFINITION } from "./pull-up-resistor";
import { PULL_DOWN_RESISTOR_DEFINITION } from "./pull-down-resistor";
import { DIODE_DEFINITION } from "./diode";
import { REFERENCE_POINT_DEFINITION } from "./reference-point";

export const PASSIVE_DEVICES = {
  PULL_UP_RESISTOR: PULL_UP_RESISTOR_DEFINITION,
  PULL_DOWN_RESISTOR: PULL_DOWN_RESISTOR_DEFINITION,
  DIODE: DIODE_DEFINITION,
  REFERENCE_POINT: REFERENCE_POINT_DEFINITION,
} as const;
