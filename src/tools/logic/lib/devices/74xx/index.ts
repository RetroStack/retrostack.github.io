// Main index file for 74xx series devices
// Aggregates all subcategory objects into a single export

import { IC_74XX_GATES } from "./gates";
import { IC_74XX_BUFFERS } from "./buffers";
import { IC_74XX_FLIP_FLOPS } from "./flip-flops";
import { IC_74XX_LATCHES } from "./latches";
import { IC_74XX_COUNTERS } from "./counters";
import { IC_74XX_REGISTERS } from "./registers";
import { IC_74XX_MUX } from "./mux";
import { IC_74XX_ENCODERS } from "./encoders";
import { IC_74XX_ARITHMETIC } from "./arithmetic";
import { IC_74XX_MEMORY } from "./memory";
import { IC_74XX_SPECIAL } from "./special";

export const IC_74XX_DEVICES = {
  ...IC_74XX_GATES,
  ...IC_74XX_BUFFERS,
  ...IC_74XX_FLIP_FLOPS,
  ...IC_74XX_LATCHES,
  ...IC_74XX_COUNTERS,
  ...IC_74XX_REGISTERS,
  ...IC_74XX_MUX,
  ...IC_74XX_ENCODERS,
  ...IC_74XX_ARITHMETIC,
  ...IC_74XX_MEMORY,
  ...IC_74XX_SPECIAL,
} as const;
