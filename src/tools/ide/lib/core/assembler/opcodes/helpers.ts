import type { ImmediateSpec, OpcodeEntry } from "./types";

/** Build an ImmediateSpec for a 1-byte immediate operand */
export function imm8(operandIndex: number): ImmediateSpec[] {
  return [{ operandIndex, size: 1 }];
}

/** Build an ImmediateSpec for a 2-byte immediate operand */
export function imm16(operandIndex: number, bigEndian?: boolean): ImmediateSpec[] {
  return bigEndian
    ? [{ operandIndex, size: 2, bigEndian: true }]
    : [{ operandIndex, size: 2 }];
}

/** Build an ImmediateSpec for a 1-byte relative offset */
export function rel8(operandIndex: number): ImmediateSpec[] {
  return [{ operandIndex, size: 1, relative: true }];
}

/** Build an OpcodeEntry from components */
export function opcodeEntry(
  bytes: number[],
  cycles: number,
  immediateBytes?: ImmediateSpec[],
  cyclesAlt?: number,
): OpcodeEntry {
  const entry: OpcodeEntry = { bytes, cycles };
  if (immediateBytes) entry.immediateBytes = immediateBytes;
  if (cyclesAlt !== undefined) entry.cyclesAlt = cyclesAlt;
  return entry;
}
