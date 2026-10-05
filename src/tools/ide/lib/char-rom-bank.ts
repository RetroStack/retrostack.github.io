/**
 * A machine's bank of alternative character ROMs, and the one a choice in the
 * Config panel picks out of it.
 *
 * @module tools/ide/lib/char-rom-bank
 */

import type { DisplayConfig } from "@/tools/ide/lib/types/machine-config";

export type CharRomBank = NonNullable<DisplayConfig["characterRomBank"]>;

/**
 * The character set chosen from a bank. In "combinations" mode the slot is the
 * toggle bits; in "named" mode it is the named set's slot, or -1 for the
 * machine's own.
 */
export interface CharRomChoice {
  mode: "combinations" | "named";
  bits: number;
  named: number;
}

/** Decode base64 string to Uint8Array */
export function base64ToUint8Array(base64: string): Uint8Array {
  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return new Uint8Array(0);
  }
}

/** Extract a 1KB slot from a decoded ROM bank */
export function extractSlot(bankData: Uint8Array, slot: number, slotSize: number): Uint8Array {
  const offset = slot * slotSize;
  return bankData.subarray(offset, offset + slotSize);
}

/** A bank's bytes: inline, or served from /roms/. Empty when it cannot be fetched. */
export async function loadCharRomBank(bank: CharRomBank, fetchFn?: typeof fetch): Promise<Uint8Array> {
  if (bank.base64) return base64ToUint8Array(bank.base64);
  if (!bank.file) return new Uint8Array(0);
  try {
    const response = await (fetchFn ?? fetch)(`/roms/${bank.file}`);
    return response.ok ? new Uint8Array(await response.arrayBuffer()) : new Uint8Array(0);
  } catch {
    return new Uint8Array(0);
  }
}

/** The character ROM a choice selects, or null for the machine's own. */
export function charRomForChoice(bankData: Uint8Array, bank: CharRomBank, choice: CharRomChoice | null): Uint8Array | null {
  if (!choice) return null;
  const slot = choice.mode === "combinations" ? choice.bits : choice.named;
  if (slot === -1) return null;
  return extractSlot(bankData, slot, bank.slotSize ?? 1024);
}
