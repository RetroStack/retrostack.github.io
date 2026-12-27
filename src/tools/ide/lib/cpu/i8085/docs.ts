/**
 * Intel 8085 Instruction Documentation
 *
 * The 8080's, and the two instructions the 8085 adds. Used by the editor's
 * hover tooltip and auto-complete.
 */
import type { InstructionDoc } from "@/tools/ide/lib/types/cpu-definition";
import { i8080Instructions } from "@/tools/ide/lib/cpu/i8080/docs";

export const i8085Instructions: Record<string, InstructionDoc> = {
  ...i8080Instructions,
  RIM: { mnemonic: "RIM", description: "Read the interrupt masks, the pending interrupts and the serial input into A", syntax: "RIM", flags: "None", cycles: "4", bytes: "1", example: "RIM         ; bit 7 = SID, 6-4 pending 7.5/6.5/5.5, 3 = IE, 2-0 masks" },
  SIM: { mnemonic: "SIM", description: "Set the interrupt masks and the serial output from A", syntax: "SIM", flags: "None", cycles: "4", bytes: "1", example: "SIM         ; bit 7 = SOD if bit 6, bit 4 resets 7.5, masks 2-0 if bit 3" },
};
