// Index file for flip-flop and latch devices

import { RS_LATCH_DEFINITION } from "./rs-latch";
import { D_FLIP_FLOP_DEFINITION } from "./d-flip-flop";
import { JK_FLIP_FLOP_DEFINITION } from "./jk-flip-flop";
import { T_FLIP_FLOP_DEFINITION } from "./t-flip-flop";
import { GATED_D_LATCH_DEFINITION } from "./gated-d-latch";

export const FLIP_FLOP_DEVICES = {
  RS_LATCH: RS_LATCH_DEFINITION,
  D_FLIP_FLOP: D_FLIP_FLOP_DEFINITION,
  JK_FLIP_FLOP: JK_FLIP_FLOP_DEFINITION,
  T_FLIP_FLOP: T_FLIP_FLOP_DEFINITION,
  GATED_D_LATCH: GATED_D_LATCH_DEFINITION,
} as const;
