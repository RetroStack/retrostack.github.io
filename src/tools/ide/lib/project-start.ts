/**
 * The file a new project starts with: where the machine in use loads a
 * program, written as that machine's assembler writes it.
 *
 * It began `.ORG 0x4000` on every machine, which is a TRS-80's address in a
 * Z80 assembler's hand.
 *
 * @module tools/ide/lib/project-start
 */

import { formatHexValue } from "@/tools/ide/lib/disassembler/disassembly";
import type { SyntaxProfile } from "@/tools/ide/lib/types/assembler";

/** A project's first file. With no address that can be read, it has no ORG: none is better than a wrong one. */
export function projectStartSource(name: string, machineId: string, loadAddress: number, profile: SyntaxProfile): string {
  const header = `; ${name}\n; Machine: ${machineId}\n\n`;
  const start = `START${profile.labelRequiresColon ? ":" : ""}\n\n`;
  if (!Number.isInteger(loadAddress) || loadAddress < 0 || loadAddress > 0xffff) return header + start;
  return `${header}        ${profile.directivePrefix}ORG    ${formatHexValue(loadAddress, 4, profile)}\n\n${start}`;
}
