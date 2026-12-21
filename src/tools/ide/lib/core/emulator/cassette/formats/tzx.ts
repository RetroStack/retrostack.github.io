/**
 * TZX file format parser — ZX Spectrum tape images.
 *
 * TZX is the most popular format for Spectrum tape preservation.
 * It stores tape data as a sequence of typed blocks, many of which
 * contain explicit pulse timing in T-states at a 3.5 MHz reference clock.
 *
 * Specification: TZX v1.20
 * Reference: https://worldofspectrum.net/TZXformat.html
 *
 * Supported block types:
 *   0x10 — Standard Speed Data (ROM timing)
 *   0x11 — Turbo Speed Data (custom timing)
 *   0x12 — Pure Tone
 *   0x13 — Pulse Sequence
 *   0x14 — Pure Data Block
 *   0x15 — Direct Recording
 *   0x18 — CSW Recording (RLE only; a Z-RLE one is refused, by name)
 *   0x20 — Pause / Stop the Tape
 *   0x24 — Loop Start
 *   0x25 — Loop End
 *   0x2B — Set Signal Level
 *   0x30 — Text Description (metadata, skipped)
 *   0x31 — Message Block (metadata, skipped)
 *   0x32 — Archive Info (metadata, skipped)
 *   0x33 — Hardware Type (metadata, skipped)
 *   0x35 — Custom Info Block (skipped)
 *   0x5A — Glue Block (skipped)
 *
 * Not read, and refused by name so that the tape is not played with a hole in it:
 *   0x19 — Generalized Data Block
 *
 * Systems: ZX Spectrum 48K/128K/+2/+3, Timex Sinclair 2068.
 */

import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";
import type { CassetteFormat } from "@/tools/ide/lib/core/emulator/cassette/cassette-format-registry";
import { scaleTStates, encodePulse } from "@/tools/ide/lib/core/emulator/cassette/encodings/fsk-utils";

import { readU16, readU32 } from "./bytes";
import { assertTapeBudget, assertTransitionCount } from "@/tools/ide/lib/core/emulator/cassette/tape-budget";

const TZX_SIGNATURE = [0x5a, 0x58, 0x54, 0x61, 0x70, 0x65, 0x21, 0x1a]; // "ZXTape!\x1A"
const TZX_REF_CLOCK = 3500000;

/** Standard ROM timing defaults (used by block 0x10) */
const ROM_PILOT_PULSE = 2168;
const ROM_SYNC_1 = 667;
const ROM_SYNC_2 = 735;
const ROM_ZERO_PULSE = 855;
const ROM_ONE_PULSE = 1710;
const ROM_PILOT_HEADER = 8063;
const ROM_PILOT_DATA = 3223;

function readU24(data: Uint8Array, offset: number): number {
  return data[offset] | (data[offset + 1] << 8) | (data[offset + 2] << 16);
}

/**
 * Encode a data block with pilot/sync/data pulses (used by blocks 0x10, 0x11, 0x14).
 */
function encodeDataBlock(
  transitions: Transition[],
  tState: number,
  level: boolean,
  clockHz: number,
  data: Uint8Array,
  pilotPulse: number,
  pilotCount: number,
  sync1: number,
  sync2: number,
  zeroPulse: number,
  onePulse: number,
  usedBitsInLastByte: number,
  pauseMs: number,
): { tState: number; level: boolean } {
  const s = (t: number) => scaleTStates(t, TZX_REF_CLOCK, clockHz);

  // Pilot tone
  for (let i = 0; i < pilotCount; i++) {
    ({ tState, level } = encodePulse(transitions, tState, level, s(pilotPulse)));
  }

  // Sync pulses (only if pilot was generated)
  if (pilotCount > 0) {
    ({ tState, level } = encodePulse(transitions, tState, level, s(sync1)));
    ({ tState, level } = encodePulse(transitions, tState, level, s(sync2)));
  }

  // Data bits
  for (let i = 0; i < data.length; i++) {
    assertTransitionCount(transitions.length);
    const byte = data[i];
    const bitsToEncode = (i === data.length - 1) ? usedBitsInLastByte : 8;
    for (let bit = 7; bit >= 8 - bitsToEncode; bit--) {
      const isOne = ((byte >> bit) & 1) === 1;
      const pulseDuration = s(isOne ? onePulse : zeroPulse);
      ({ tState, level } = encodePulse(transitions, tState, level, pulseDuration));
      ({ tState, level } = encodePulse(transitions, tState, level, pulseDuration));
    }
  }

  // Pause after block
  if (pauseMs > 0) {
    const pauseTStates = Math.round((pauseMs / 1000) * clockHz);
    tState += pauseTStates;
  }

  return { tState, level };
}

/**
 * Parse TZX file and convert to transitions.
 */
function tzxToTransitions(data: Uint8Array, clockHz: number): Transition[] {
  const transitions: Transition[] = [];
  let tState = 0;
  let level = false;
  const s = (t: number) => scaleTStates(t, TZX_REF_CLOCK, clockHz);

  // Validate header
  if (data.length < 10) return [];
  for (let i = 0; i < 8; i++) {
    if (data[i] !== TZX_SIGNATURE[i]) return [];
  }

  let offset = 10; // Skip header
  // The loop being played: where its blocks begin, and how many more times they are due.
  let loop: { start: number; remaining: number } | null = null;

  while (offset < data.length) {
    const blockId = data[offset];
    offset++;

    switch (blockId) {
      case 0x10: { // Standard Speed Data Block
        const pauseMs = readU16(data, offset);
        const dataLen = readU16(data, offset + 2);
        const blockData = data.slice(offset + 4, offset + 4 + dataLen);
        offset += 4 + dataLen;

        const flagByte = blockData[0] ?? 0;
        const pilotCount = flagByte < 0x80 ? ROM_PILOT_HEADER : ROM_PILOT_DATA;

        ({ tState, level } = encodeDataBlock(
          transitions, tState, level, clockHz,
          blockData, ROM_PILOT_PULSE, pilotCount,
          ROM_SYNC_1, ROM_SYNC_2,
          ROM_ZERO_PULSE, ROM_ONE_PULSE, 8, pauseMs,
        ));
        break;
      }

      case 0x11: { // Turbo Speed Data Block
        const pilotPulse = readU16(data, offset);
        const sync1 = readU16(data, offset + 2);
        const sync2 = readU16(data, offset + 4);
        const zeroPulse = readU16(data, offset + 6);
        const onePulse = readU16(data, offset + 8);
        const pilotCount = readU16(data, offset + 10);
        const usedBits = data[offset + 12];
        const pauseMs = readU16(data, offset + 13);
        const dataLen = readU24(data, offset + 15);
        const blockData = data.slice(offset + 18, offset + 18 + dataLen);
        offset += 18 + dataLen;

        ({ tState, level } = encodeDataBlock(
          transitions, tState, level, clockHz,
          blockData, pilotPulse, pilotCount,
          sync1, sync2, zeroPulse, onePulse, usedBits, pauseMs,
        ));
        break;
      }

      case 0x12: { // Pure Tone
        const pulseLen = readU16(data, offset);
        const pulseCount = readU16(data, offset + 2);
        offset += 4;

        const duration = s(pulseLen);
        for (let i = 0; i < pulseCount; i++) {
          ({ tState, level } = encodePulse(transitions, tState, level, duration));
        }
        break;
      }

      case 0x13: { // Pulse Sequence
        const numPulses = data[offset];
        offset++;
        for (let i = 0; i < numPulses; i++) {
          const pulseLen = readU16(data, offset);
          offset += 2;
          ({ tState, level } = encodePulse(transitions, tState, level, s(pulseLen)));
        }
        break;
      }

      case 0x14: { // Pure Data Block (no pilot/sync)
        const zeroPulse = readU16(data, offset);
        const onePulse = readU16(data, offset + 2);
        const usedBits = data[offset + 4];
        const pauseMs = readU16(data, offset + 5);
        const dataLen = readU24(data, offset + 7);
        const blockData = data.slice(offset + 10, offset + 10 + dataLen);
        offset += 10 + dataLen;

        ({ tState, level } = encodeDataBlock(
          transitions, tState, level, clockHz,
          blockData, 0, 0, 0, 0,
          zeroPulse, onePulse, usedBits, pauseMs,
        ));
        break;
      }

      case 0x15: { // Direct Recording
        const tStatesPerSample = readU16(data, offset);
        const pauseMs = readU16(data, offset + 2);
        const usedBitsLast = data[offset + 4];
        const dataLen = readU24(data, offset + 5);
        const sampleData = data.slice(offset + 8, offset + 8 + dataLen);
        offset += 8 + dataLen;

        const sampleDuration = s(tStatesPerSample);
        let prevBit: boolean = level;

        for (let i = 0; i < sampleData.length; i++) {
          assertTransitionCount(transitions.length);
          const byte = sampleData[i];
          const bitsInByte = (i === sampleData.length - 1) ? usedBitsLast : 8;
          for (let bit = 7; bit >= 8 - bitsInByte; bit--) {
            const currentBit = ((byte >> bit) & 1) === 1;
            if (currentBit !== prevBit) {
              level = currentBit;
              tState += sampleDuration;
              transitions.push({ tState, level });
            } else {
              tState += sampleDuration;
            }
            prevBit = currentBit;
          }
        }

        if (pauseMs > 0) {
          tState += Math.round((pauseMs / 1000) * clockHz);
        }
        break;
      }

      case 0x18: { // CSW Recording Block
        const blockLen = readU32(data, offset);
        const pauseMs = readU16(data, offset + 4);
        // 3-byte sample rate
        const sampleRate = readU24(data, offset + 6);
        const compressionType = data[offset + 9];
        // const numPulses = readU32(data, offset + 10); // not needed
        const cswData = data.slice(offset + 14, offset + 4 + blockLen);
        offset += 4 + blockLen;

        // A recording that cannot be read is said. It was left out of the tape
        // without a word, and a sample rate of 0 made every pulse endless.
        if (compressionType === 2) {
          throw new Error("TZX block 18 (CSW recording) is packed with Z-RLE, which is not read yet, so this tape cannot be played.");
        }
        if (compressionType !== 1) {
          throw new Error(`TZX block 18 (CSW recording) has compression type ${compressionType}, which the format does not define.`);
        }
        if (sampleRate === 0) throw new Error("TZX block 18 (CSW recording) gives a sample rate of 0.");

        // RLE: a pulse's length in samples as one byte, or a zero and four bytes.
        let si = 0;
        while (si < cswData.length) {
          assertTransitionCount(transitions.length);
          let pulseSamples: number;
          if (cswData[si] !== 0) {
            pulseSamples = cswData[si];
            si++;
          } else {
            if (si + 4 >= cswData.length) break;
            pulseSamples = readU32(cswData, si + 1);
            si += 5;
          }
          const duration = Math.round(pulseSamples * (clockHz / sampleRate));
          ({ tState, level } = encodePulse(transitions, tState, level, duration));
        }

        if (pauseMs > 0) {
          tState += Math.round((pauseMs / 1000) * clockHz);
        }
        break;
      }

      case 0x20: { // Pause / Stop the Tape
        const pauseMs = readU16(data, offset);
        offset += 2;
        if (pauseMs > 0) {
          tState += Math.round((pauseMs / 1000) * clockHz);
        }
        break;
      }

      case 0x2b: { // Set Signal Level
        const blockLen = readU32(data, offset);
        const signalLevel = data[offset + 4] !== 0;
        offset += 4 + blockLen;
        // The line moves now, where it is not there already. The level was
        // only noted: the next pulse then ended in an edge to the level the
        // line had kept, which is no edge, and the rest played upside down.
        if (signalLevel !== level) transitions.push({ tState, level: signalLevel });
        level = signalLevel;
        break;
      }

      // Metadata / control blocks — skip
      case 0x21: { // Group Start
        const nameLen = data[offset];
        offset += 1 + nameLen;
        break;
      }
      case 0x22: { // Group End
        break;
      }
      case 0x23: { // Jump to Block — not supported (would need block index)
        offset += 2;
        break;
      }
      case 0x24: { // Loop Start: the blocks from here to the Loop End are played this many times
        const repetitions = readU16(data, offset);
        offset += 2;
        // Loops are not to be nested, the format says; a start inside one replaces it.
        loop = { start: offset, remaining: Math.max(1, repetitions) };
        break;
      }
      case 0x25: { // Loop End: back to the start, until it has been played as often as asked
        if (loop && --loop.remaining > 0) offset = loop.start;
        else loop = null;
        break;
      }
      case 0x19: { // Generalized Data Block
        // It was skipped by its length like a block of no consequence, and the tape played without it.
        throw new Error("TZX block 19 (generalized data) is not read yet, so this tape cannot be played.");
      }
      case 0x26: { // Call Sequence
        const count = readU16(data, offset);
        offset += 2 + count * 2;
        break;
      }
      case 0x27: { // Return from Sequence
        break;
      }
      case 0x28: { // Select Block
        const blockLen = readU16(data, offset);
        offset += 2 + blockLen;
        break;
      }
      case 0x2a: { // Stop the Tape if in 48K mode
        offset += 4;
        break;
      }
      case 0x30: { // Text Description
        const textLen = data[offset];
        offset += 1 + textLen;
        break;
      }
      case 0x31: { // Message Block
        offset++; // time byte
        const msgLen = data[offset];
        offset += 1 + msgLen;
        break;
      }
      case 0x32: { // Archive Info
        const infoLen = readU16(data, offset);
        offset += 2 + infoLen;
        break;
      }
      case 0x33: { // Hardware Type
        const numEntries = data[offset];
        offset += 1 + numEntries * 3;
        break;
      }
      case 0x35: { // Custom Info Block
        const customLen = readU32(data, offset + 16);
        offset += 20 + customLen;
        break;
      }
      case 0x5a: { // Glue Block
        offset += 9;
        break;
      }
      // Two blocks from before version 1.10, which say their length their own
      // way and not in the four bytes the rule below goes by.
      case 0x34: // Emulation Info: eight bytes
        offset += 8;
        break;
      case 0x40: // Snapshot: a type, three bytes of length, and the snapshot
        offset += 4 + readU24(data, offset + 1);
        break;

      default: {
        // Unknown block — try to skip using a 4-byte length field
        // This is a best-effort recovery for unknown blocks
        if (offset + 4 <= data.length) {
          const skipLen = readU32(data, offset);
          offset += 4 + skipLen;
        } else {
          offset = data.length; // give up
        }
        break;
      }
    }

    // A block can describe far more signal than it takes to write.
    assertTapeBudget(transitions.length, tState, clockHz);
  }

  return transitions;
}

/** Detect TZX by magic bytes */
function detectTzx(data: Uint8Array): boolean {
  if (data.length < 10) return false;
  for (let i = 0; i < 8; i++) {
    if (data[i] !== TZX_SIGNATURE[i]) return false;
  }
  return true;
}

export const tzxFormat: CassetteFormat = {
  id: "tzx",
  name: "TZX (ZX Spectrum)",
  extensions: [".tzx"],
  priority: 90,
  detect: detectTzx,
  toTransitions: tzxToTransitions,
};
