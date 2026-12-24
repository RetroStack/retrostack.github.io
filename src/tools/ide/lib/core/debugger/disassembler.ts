import { getCpu } from "@/tools/ide/lib/cpu/registry";
import { registerAllCpus } from "@/tools/ide/lib/cpu/register-all";
import type { DisassembledInstruction } from "@/tools/ide/lib/types/cpu-definition";
import type { CpuType } from "@/tools/ide/lib/types/machine-config";

/**
 * Disassemble a block of memory starting at `startAddress`.
 * Returns up to `count` instructions.
 * `readByte` is a function that reads a byte from the given address.
 */
export function disassemble(
  cpu: CpuType,
  startAddress: number,
  count: number,
  readByte: (address: number) => number
): DisassembledInstruction[] {
  registerAllCpus();
  const cpuDef = getCpu(cpu);
  return cpuDef.disassemble(startAddress, count, readByte);
}
