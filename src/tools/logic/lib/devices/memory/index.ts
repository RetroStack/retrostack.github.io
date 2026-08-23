// Index file for memory devices

import { RAM_DEFINITION } from "./ram";
import { ROM_DEFINITION } from "./rom";
import { FIFO_DEFINITION } from "./fifo";
import { STACK_DEFINITION } from "./stack";

export const MEMORY_DEVICES = {
  RAM: RAM_DEFINITION,
  ROM: ROM_DEFINITION,
  FIFO: FIFO_DEFINITION,
  STACK: STACK_DEFINITION,
} as const;
