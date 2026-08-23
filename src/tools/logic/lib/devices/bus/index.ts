// Index file for bus devices

import { BUS_MAKER_DEFINITION } from "./bus-maker";
import { BUS_SPLITTER_DEFINITION } from "./bus-splitter";

export const BUS_DEVICES = {
  BUS_MAKER: BUS_MAKER_DEFINITION,
  BUS_SPLITTER: BUS_SPLITTER_DEFINITION,
} as const;
