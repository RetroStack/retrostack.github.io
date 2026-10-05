/**
 * A ROM component's built-in alternatives, as the Configuration panel's ROM
 * picker swaps them in.
 *
 * @module tools/ide/lib/rom-choice
 */

import { base64ToUint8Array } from "@/tools/ide/lib/char-rom-bank";
import type { RomSource } from "@/tools/ide/lib/types/machine-config";

/**
 * What choosing `choice` loads: -1 is the component's own ROM, the rest index
 * its alternatives. Null for a choice with no inline image to load.
 */
export function romForChoice(romSource: RomSource, componentId: string, choice: number): { componentId: string; data: Uint8Array } | null {
  if (choice === -1) return romSource.base64 ? { componentId, data: base64ToUint8Array(romSource.base64) } : null;
  const alt = romSource.alternatives?.[choice];
  return alt?.base64 ? { componentId: alt.componentId, data: base64ToUint8Array(alt.base64) } : null;
}
