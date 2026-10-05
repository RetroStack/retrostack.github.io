/**
 * The CPU instruction reference the Instructions panel searches.
 *
 * @module tools/ide/lib/instruction-docs
 */

import { getCpu, hasCpu } from "@/tools/ide/lib/cpu/registry";
import type { InstructionDoc } from "@/tools/ide/lib/types/cpu-definition";

/**
 * Instruction documentation for a CPU, from its own definition.
 *
 * This used to require() a separate docs module and pick from a hand-written map of five
 * keys. That module never exported i8085Instructions, so the map's entry for it was
 * undefined and the 8085 tab came up empty; and the map had no m6510 key at all, so the
 * C64's did too. Both CPUs have always carried docs on their CpuDefinition.
 */
export function getInstructionDocs(cpuId: string): Record<string, InstructionDoc> {
  return hasCpu(cpuId) ? getCpu(cpuId).instructionDocs : {};
}

/** The mnemonics, sorted, whose name or description contains the search. */
export function findInstructions(docs: Record<string, InstructionDoc>, search: string): string[] {
  const all = Object.keys(docs).sort();
  if (!search) return all;
  const q = search.toLowerCase();
  return all.filter((m) => m.toLowerCase().includes(q) || docs[m].description.toLowerCase().includes(q));
}
