// Index file for buffer devices

import { BUFFER_DEFINITION } from "./buffer";
import { INVERTER_DEFINITION } from "./inverter";
import { TRI_STATE_BUFFER_DEFINITION } from "./tri-state-buffer";
import { TRI_STATE_INVERTER_DEFINITION } from "./tri-state-inverter";
import { BUS_DRIVER_DEFINITION } from "./bus-driver";

export const BUFFER_DEVICES = {
  BUFFER: BUFFER_DEFINITION,
  INVERTER: INVERTER_DEFINITION,
  TRI_STATE_BUFFER: TRI_STATE_BUFFER_DEFINITION,
  TRI_STATE_INVERTER: TRI_STATE_INVERTER_DEFINITION,
  BUS_DRIVER: BUS_DRIVER_DEFINITION,
} as const;
