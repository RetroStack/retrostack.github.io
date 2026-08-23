// Index file for multiplexer devices

import { MUX_2TO1_DEFINITION } from "./mux-2to1";
import { MUX_NTO1_DEFINITION } from "./mux-nto1";
import { DEMUX_1TON_DEFINITION } from "./demux-1ton";

export const MUX_DEVICES = {
  MUX_2TO1: MUX_2TO1_DEFINITION,
  MUX_NTO1: MUX_NTO1_DEFINITION,
  DEMUX_1TON: DEMUX_1TON_DEFINITION,
} as const;
