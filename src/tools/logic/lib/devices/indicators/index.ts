// Index file for indicator devices

import { LAMP_DEFINITION } from "./lamp";
import { GLOWING_LED_DEFINITION } from "./glowing-led";
import { VALUE_DISPLAY_DEFINITION } from "./value-display";
import { SEVEN_SEGMENT_DISPLAY_DEFINITION } from "./seven-segment-display";

export const INDICATOR_DEVICES = {
  LAMP: LAMP_DEFINITION,
  LED: GLOWING_LED_DEFINITION,
  VALUE_DISPLAY: VALUE_DISPLAY_DEFINITION,
  SEVEN_SEGMENT_DISPLAY: SEVEN_SEGMENT_DISPLAY_DEFINITION,
} as const;
