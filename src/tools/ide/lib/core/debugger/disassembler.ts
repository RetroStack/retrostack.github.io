import { getCpu } from "@/tools/ide/lib/cpu/registry";
import { registerAllCpus } from "@/tools/ide/lib/cpu/register-all";

export interface DisassembledInstruction {
  address: number;
  bytes: number[];
  mnemonic: string;
  operands: string;
  size: number;
  cycles?: number;
}

export type CpuType = "z80" | "i8080" | "i8085" | "m6502" | "m6510" | "m6800";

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
