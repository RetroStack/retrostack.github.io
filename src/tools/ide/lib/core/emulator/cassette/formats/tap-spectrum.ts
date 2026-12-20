/**
 * TAP file format parser — ZX Spectrum simple tape images.
 *
 * TAP is a sequence of data blocks, each preceded by a 2-byte
 * little-endian length field. No timing information is stored;
 * standard ROM loader timing is used for all blocks.
 *
 * Block structure:
 *   [2 bytes: data length N] [N bytes: block data]
 *
 * Each block's first byte is the flag byte:
 *   0x00 = header block (17 bytes payload + flag + checksum = 19 total)
 *   0xFF = data block
 *   flag < 0x80 → 8063 pilot pulses (header)
 *   flag >= 0x80 → 3223 pilot pulses (data)
 *
 * Standard ROM timing (at 3.5 MHz reference):
 *   Pilot pulse: 2168 T-states
 *   Sync 1: 667, Sync 2: 735 T-states
 *   Zero bit: 2 × 855 T-states
 *   One bit: 2 × 1710 T-states
 *   Pause between blocks: 1 second
 *
 * Systems: ZX Spectrum 48K/128K/+2/+3.
 */

import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";
import type { CassetteFormat } from "@/tools/ide/lib/core/emulator/cassette/cassette-format-registry";
import { scaleTStates, encodePulse } from "@/tools/ide/lib/core/emulator/cassette/encodings/fsk-utils";
import { assertTapeBudget, assertTransitionCount } from "@/tools/ide/lib/core/emulator/cassette/tape-budget";

const TAP_REF_CLOCK = 3500000;
const PILOT_PULSE = 2168;
const SYNC_1 = 667;
const SYNC_2 = 735;
const ZERO_PULSE = 855;
const ONE_PULSE = 1710;
const PILOT_HEADER = 8063;
const PILOT_DATA = 3223;
const PAUSE_MS = 1000;

function readU16(data: Uint8Array, offset: number): number {
  return data[offset] | (data[offset + 1] << 8);
}

function tapToTransitions(data: Uint8Array, clockHz: number): Transition[] {
  const transitions: Transition[] = [];
  let tState = 0;
  let level = false;
  const s = (t: number) => scaleTStates(t, TAP_REF_CLOCK, clockHz);

  let offset = 0;

  while (offset + 2 <= data.length) {
    const blockLen = readU16(data, offset);
    offset += 2;

    if (blockLen === 0 || offset + blockLen > data.length) break;

    const blockData = data.slice(offset, offset + blockLen);
    offset += blockLen;

    // Determine pilot length from flag byte
    const flagByte = blockData[0] ?? 0;
    const pilotCount = flagByte < 0x80 ? PILOT_HEADER : PILOT_DATA;

    // Pilot tone
    const pilotDuration = s(PILOT_PULSE);
    for (let i = 0; i < pilotCount; i++) {
      ({ tState, level } = encodePulse(transitions, tState, level, pilotDuration));
    }

    // Sync pulses
    ({ tState, level } = encodePulse(transitions, tState, level, s(SYNC_1)));
    ({ tState, level } = encodePulse(transitions, tState, level, s(SYNC_2)));
    // Three bytes of file are a block with a pilot of thousands of pulses, so the count is looked at here too.
    assertTransitionCount(transitions.length);

    // Data bits — MSB first, each bit = 2 equal pulses
    for (let i = 0; i < blockData.length; i++) {
      assertTransitionCount(transitions.length);
      const byte = blockData[i];
      for (let bit = 7; bit >= 0; bit--) {
        const isOne = ((byte >> bit) & 1) === 1;
        const pulseDuration = s(isOne ? ONE_PULSE : ZERO_PULSE);
        ({ tState, level } = encodePulse(transitions, tState, level, pulseDuration));
        ({ tState, level } = encodePulse(transitions, tState, level, pulseDuration));
      }
    }

    // Pause between blocks
    tState += Math.round((PAUSE_MS / 1000) * clockHz);
    assertTapeBudget(transitions.length, tState, clockHz);
  }

  return transitions;
}

/**
 * Detect Spectrum TAP files.
 *
 * TAP has no magic bytes, but we can check structural validity:
 * the first block should be a valid header (length 19, flag 0x00)
 * or any block with a reasonable length.
 */
function detectTapSpectrum(data: Uint8Array): boolean {
  if (data.length < 4) return false;

  // Check that the first block has a valid length and flag byte
  const firstLen = readU16(data, 0);
  if (firstLen === 0 || firstLen > data.length - 2) return false;

  // Standard header blocks are exactly 19 bytes with flag 0x00
  if (firstLen === 19 && data[2] === 0x00) return true;

  // Could also be a non-header block — check that the structure parses
  let offset = 0;
  let validBlocks = 0;
  while (offset + 2 <= data.length) {
    const len = readU16(data, offset);
    offset += 2;
    if (len === 0 || offset + len > data.length) break;
    offset += len;
    validBlocks++;
    if (validBlocks >= 2) return true; // At least 2 valid blocks
  }
  // If we parsed the entire file cleanly with at least 1 block
  return validBlocks >= 1 && offset === data.length;
}

export const tapSpectrumFormat: CassetteFormat = {
  id: "tap-spectrum",
  name: "TAP (ZX Spectrum)",
  extensions: [".tap"],
  priority: 50, // Lower than TZX; also lower than C64 TAP (which has magic bytes)
  detect: detectTapSpectrum,
  toTransitions: tapToTransitions,
};
