/**
 * A machine's bank of alternative character ROMs, and the one a choice in the
 * Config panel picks out of it.
 *
 * @module tools/ide/lib/char-rom-bank
 */

import { createLogger } from "@/core/lib/log";
import type { DisplayConfig } from "@/tools/ide/lib/types/machine-config";
import { tryBase64ToBytes } from "@/core/lib/encoding/base64";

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
  // Nothing rather than a throw for text that is not base64: a bank with no bytes draws blanks.
  return tryBase64ToBytes(base64) ?? new Uint8Array(0);
}

/** Extract a 1KB slot from a decoded ROM bank */
export function extractSlot(bankData: Uint8Array, slot: number, slotSize: number): Uint8Array {
  const offset = slot * slotSize;
  return bankData.subarray(offset, offset + slotSize);
}

const log = createLogger("ide");

/**
 * A bank's bytes: inline, or served from /roms/. Null when the file cannot be
 * fetched, with a warning that names it: /roms/ is the user's to fill, and
 * an empty bank handed on as a bank drew every character blank.
 */
export async function loadCharRomBank(bank: CharRomBank, fetchFn?: typeof fetch): Promise<Uint8Array | null> {
  if (bank.base64) return base64ToUint8Array(bank.base64);
  if (!bank.file) return null;
  const url = `/roms/${bank.file}`;
  try {
    const response = await (fetchFn ?? fetch)(url);
    if (response.ok) return new Uint8Array(await response.arrayBuffer());
    log.warn(`the character ROM bank ${url} could not be loaded: HTTP ${response.status}`);
  } catch (error) {
    log.warn(`the character ROM bank ${url} could not be loaded`, error);
  }
  return null;
}

/** The character ROM a choice selects, or null for the machine's own - which it also is when the bank does not hold the chosen set. */
export function charRomForChoice(bankData: Uint8Array | null, bank: CharRomBank, choice: CharRomChoice | null): Uint8Array | null {
  if (!choice || !bankData) return null;
  const slot = choice.mode === "combinations" ? choice.bits : choice.named;
  if (slot === -1) return null;
  const slotSize = bank.slotSize ?? 1024;
  if (bankData.length < (slot + 1) * slotSize) return null;
  return extractSlot(bankData, slot, slotSize);
}
