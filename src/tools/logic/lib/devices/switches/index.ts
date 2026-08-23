// Index file for switch devices

import { PUSH_BUTTON_DEFINITION } from "./push-button";
import { SPST_SWITCH_DEFINITION } from "./spst-switch";
import { SPDT_SWITCH_DEFINITION } from "./spdt-switch";
import { DIP_SWITCH_DEFINITION } from "./dip-switch";

export const SWITCH_DEVICES = {
  PUSH_BUTTON: PUSH_BUTTON_DEFINITION,
  SPST_SWITCH: SPST_SWITCH_DEFINITION,
  SPDT_SWITCH: SPDT_SWITCH_DEFINITION,
  DIP_SWITCH: DIP_SWITCH_DEFINITION,
} as const;
