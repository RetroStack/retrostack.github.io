// Index file for sheet I/O devices

import { SHEET_INPUT_DEFINITION } from "./sheet-input";
import { SHEET_OUTPUT_DEFINITION } from "./sheet-output";
import { SCHEMATIC_DEFINITION } from "./schematic-device";

export const SHEET_DEVICES = {
  SHEET_INPUT: SHEET_INPUT_DEFINITION,
  SHEET_OUTPUT: SHEET_OUTPUT_DEFINITION,
  SCHEMATIC: SCHEMATIC_DEFINITION,
} as const;
