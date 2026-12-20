/**
 * Intel 8085 Assembly Syntax Profile
 *
 * The 8080's syntax under a name of its own. The profile's CPU is what picks
 * the instruction table: while the 8085 shared the 8080's profile, its boards
 * assembled with the 8080's table, which has no RIM and no SIM.
 */

import type { SyntaxProfile } from "@/tools/ide/lib/types/assembler";
import { i8080IntelProfile } from "@/tools/ide/lib/cpu/i8080/syntax";

export const i8085IntelProfile: SyntaxProfile = {
  ...i8080IntelProfile,
  variant: "i8085-intel",
  cpu: "i8085",
};
