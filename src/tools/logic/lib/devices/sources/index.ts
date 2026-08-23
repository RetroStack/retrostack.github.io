// Index file for source devices

import { VCC_DEFINITION } from "./vcc";
import { GND_DEFINITION } from "./gnd";
import { VALUE_TOGGLE_DEFINITION } from "./value-toggle";

export const SOURCE_DEVICES = {
  VCC: VCC_DEFINITION,
  GND: GND_DEFINITION,
  VALUE_TOGGLE: VALUE_TOGGLE_DEFINITION,
} as const;
