// Index file for gate devices

import { AND_DEFINITION } from "./and-gate";
import { OR_DEFINITION } from "./or-gate";
import { NAND_DEFINITION } from "./nand-gate";
import { NOR_DEFINITION } from "./nor-gate";
import { XOR_DEFINITION } from "./xor-gate";
import { XNOR_DEFINITION } from "./xnor-gate";
import { AOI_DEFINITION } from "./aoi-gate";
import { OAI_DEFINITION } from "./oai-gate";

export const GATE_DEVICES = {
  AND: AND_DEFINITION,
  OR: OR_DEFINITION,
  NAND: NAND_DEFINITION,
  NOR: NOR_DEFINITION,
  XOR: XOR_DEFINITION,
  XNOR: XNOR_DEFINITION,
  AOI: AOI_DEFINITION,
  OAI: OAI_DEFINITION,
} as const;
