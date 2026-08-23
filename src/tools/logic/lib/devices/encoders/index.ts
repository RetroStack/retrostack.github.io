// Index file for encoder and decoder devices

import { DECODER_DEFINITION } from "./decoder";
import { PRIORITY_ENCODER_DEFINITION } from "./priority-encoder";
import { BCD_TO_7SEG_DEFINITION } from "./bcd-to-7seg";

export const ENCODER_DEVICES = {
  DECODER: DECODER_DEFINITION,
  PRIORITY_ENCODER: PRIORITY_ENCODER_DEFINITION,
  BCD_TO_7SEG: BCD_TO_7SEG_DEFINITION,
} as const;
