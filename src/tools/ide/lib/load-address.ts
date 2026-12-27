/**
 * Where a build loads: the field beside Assemble.
 *
 * @module tools/ide/lib/load-address
 */
import { parseNum } from "@/tools/ide/lib/parse-num";
import { hexWord } from "@/tools/ide/lib/hex";
import type { ProgramSegment } from "@/tools/ide/lib/types/assembler";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";

/** The field's label: the forms it takes. It said "(hex)", and bare digits are decimal. */
export const LOAD_ADDRESS_LABEL = "Load address (0x4000, $4000, 4000h or decimal)";

/**
 * The address a build loads at: what the field says, read as the assembler
 * reads a number, or the program's own origin when the field is empty. Null
 * when what it says is not a number.
 *
 * Bare digits are decimal, as the agent's `ide_set_options` documents.
 */
export function resolveLoadAddress(text: string, origin: number): number | null {
  if (text.trim() === "") return origin;
  const typed = parseNum(text);
  return Number.isNaN(typed) ? null : typed & 0xffff;
}

/** What a build says when the field does not hold a number. */
export function notALoadAddress(text: string): string {
  return `Load address "${text.trim()}" is not a number. Write 0xC000, $C000, C000h or 49152.`;
}

/**
 * What a build says when it was loaded somewhere other than where it was
 * assembled for. The whole program is moved, and nothing inside it is.
 */
export function loadedElsewhere(origin: number, loadAddress: number): string {
  const assembledFor = `0x${hexWord(origin)}`;
  return `Assembled for ${assembledFor} but loaded at 0x${hexWord(loadAddress)}, the load address: its jumps and data addresses still point at ${assembledFor}. Use {$ORG} as the origin, or set the load address to ${assembledFor}.`;
}

/**
 * What a build says when the program does not fit in the room the machine
 * has for one, and null when it fits or the machine names no such room.
 *
 * The room is `programLoad.maxSize` bytes from `programLoad.address`: the
 * Apple I's RAM from 0300H up, the Commodore's 4K at C000H. A segment that
 * begins in it has to end in it. One that begins somewhere else was put there
 * by its author, and the room says nothing of it.
 */
export function pastProgramRoom(segments: readonly ProgramSegment[], machine: Pick<MachineConfig, "name" | "programLoad"> | null): string | null {
  const start = parseNum(machine?.programLoad?.address ?? "");
  const end = start + parseNum(machine?.programLoad?.maxSize ?? "");
  if (!machine || Number.isNaN(end)) return null;
  const over = segments.find((segment) => segment.address >= start && segment.address < end && segment.address + segment.bytes.length > end);
  if (!over) return null;
  return `The program runs to 0x${hexWord(over.address + over.bytes.length - 1)}, and the ${machine.name} has room for one from 0x${hexWord(start)} to 0x${hexWord(end - 1)}. Nothing was loaded.`;
}
