/**
 * UEF file format parser — BBC Micro / Acorn Electron tape images.
 *
 * UEF (Unified Emulator Format) is a chunk-based container that may
 * optionally be gzip-compressed.
 *
 * Header: "UEF File!\0" (10 bytes) + minor version + major version
 *
 * Chunk structure: [2-byte ID LE][4-byte length LE][data...]
 *
 * Key chunks:
 *   0x0100 — Data block (bytes with implicit start/stop bit framing)
 *   0x0102 — Explicit data block (bits as they are, with no framing)
 *   0x0104 — Defined data block (its own data bits, parity and stop bits)
 *   0x0110 — Carrier tone (N cycles of high-frequency tone)
 *   0x0111 — Carrier tone with dummy byte
 *   0x0112 — Integer gap (silence in half-bit-period units)
 *   0x0113 — Change of base frequency (IEEE 754 float)
 *   0x0114 — Security cycles (single cycles, slow or fast)
 *   0x0116 — Floating-point gap (IEEE 754 float, seconds)
 *   0x0117 — Data encoding format change (300 or 1200 baud)
 *
 * Default encoding: BBC Micro 1200 baud FSK
 *   "0" = 1 cycle of 1200 Hz
 *   "1" = 2 cycles of 2400 Hz
 *   Carrier tone = continuous 2400 Hz
 * At 300 baud each bit is four times as long: 4 cycles, and 8.
 *
 * Systems: BBC Micro Model A/B, Acorn Electron, BBC Master.
 * Reference: http://electrem.emuunlim.com/UEFSpecs.html (draft 0.10)
 */

import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";
import type { CassetteFormat } from "@/tools/ide/lib/core/emulator/cassette/cassette-format-registry";
import { readU16, readU32 } from "./bytes";
import { assertTapeBudget, assertTransitionCount, inflateTapeData } from "@/tools/ide/lib/core/emulator/cassette/tape-budget";
import { inflatePrefix } from "@/core/lib/inflateCapped";
import {
  halfPeriodTStates,
  encodeFskCycles,
  encodePulse,
  encodeSerialByte,
} from "@/tools/ide/lib/core/emulator/cassette/encodings/fsk-utils";

const UEF_SIGNATURE = [0x55, 0x45, 0x46, 0x20, 0x46, 0x69, 0x6c, 0x65, 0x21, 0x00]; // "UEF File!\0"
const GZIP_MAGIC = [0x1f, 0x8b];

function readFloat32(data: Uint8Array, offset: number): number {
  const buf = new ArrayBuffer(4);
  const view = new DataView(buf);
  for (let i = 0; i < 4; i++) view.setUint8(i, data[offset + i]);
  return view.getFloat32(0, true); // little-endian
}

/**
 * Decompress a gzipped UEF, or null when it is not gzip or is damaged.
 *
 * Synchronous, as CassetteFormat.toTransitions is, and stopped at the size
 * no tape reaches: a one-shot gunzip inflated the whole stream, and sized
 * its buffer from the length the file's own trailer claims, before the size
 * was looked at.
 */
function tryGunzip(data: Uint8Array): Uint8Array | null {
  if (data.length < 2 || data[0] !== GZIP_MAGIC[0] || data[1] !== GZIP_MAGIC[1]) {
    return null;
  }
  return inflateTapeData(data, "gzip");
}

/** Does this decompress to something carrying the UEF signature? Its first bytes say; the rest stays packed. */
function isGzippedUef(data: Uint8Array): boolean {
  const inflated = inflatePrefix(data, { format: "gzip", bytes: 12 });
  if (inflated.length < 12) return false;
  for (let i = 0; i < 10; i++) {
    if (inflated[i] !== UEF_SIGNATURE[i]) return false;
  }
  return true;
}

function uefToTransitions(data: Uint8Array, clockHz: number): Transition[] {
  // Check for gzip compression
  let uefData = data;
  if (data.length >= 2 && data[0] === GZIP_MAGIC[0] && data[1] === GZIP_MAGIC[1]) {
    const decompressed = tryGunzip(data);
    if (decompressed) {
      uefData = decompressed;
    } else {
      // Can't decompress — return empty
      return [];
    }
  }

  // Validate header
  if (uefData.length < 12) return [];
  for (let i = 0; i < 10; i++) {
    if (uefData[i] !== UEF_SIGNATURE[i]) return [];
  }

  const transitions: Transition[] = [];
  let tState = 0;
  let level = false;

  // Default BBC Micro 1200 baud
  let baseFreq = 1200;
  // The data encoding format, which chunk 0117 changes: a 0 is this many
  // cycles at the base frequency and a 1 twice as many at twice the
  // frequency. One at 1200 baud, four at 300.
  let cyclesPerBit = 1;

  function zeroHalf() { return halfPeriodTStates(clockHz, baseFreq); }
  function oneHalf() { return halfPeriodTStates(clockHz, baseFreq * 2); }
  function carrierHalf() { return halfPeriodTStates(clockHz, baseFreq * 2); }

  let offset = 12; // Skip header

  while (offset + 6 <= uefData.length) {
    const chunkId = readU16(uefData, offset);
    const chunkLen = readU32(uefData, offset + 2);
    const chunkStart = offset + 6;
    offset = chunkStart + chunkLen;

    if (offset > uefData.length) break;

    switch (chunkId) {
      case 0x0100: { // Implicit start/stop bit tape data
        for (let i = 0; i < chunkLen; i++) {
          assertTransitionCount(transitions.length);
          ({ tState, level } = encodeSerialByte(
            transitions, uefData[chunkStart + i], tState, level,
            zeroHalf(), oneHalf(), cyclesPerBit, 2 * cyclesPerBit,
            { bitOrder: "lsb", startBits: 1, stopBits: 1, parity: "none" },
          ));
        }
        break;
      }

      case 0x0102: { // Explicit tape data block
        // Bits as they are, each byte's from the lowest, with no start or
        // stop bit. The first byte says how many of the chunk's bits, its
        // own eight among them, are not used. The chunk was stepped over.
        if (chunkLen < 2) break;
        const bitCount = Math.min(chunkLen * 8 - uefData[chunkStart], (chunkLen - 1) * 8);
        for (let bit = 0; bit < bitCount; bit++) {
          if ((bit & 7) === 0) assertTransitionCount(transitions.length);
          const one = ((uefData[chunkStart + 1 + (bit >> 3)] >> (bit & 7)) & 1) === 1;
          ({ tState, level } = encodeFskCycles(transitions, tState, level, one ? oneHalf() : zeroHalf(), (one ? 2 : 1) * cyclesPerBit));
        }
        break;
      }

      case 0x0114: { // Security cycles
        // A 24-bit count of single cycles, eight to a byte from the highest
        // bit: a 0 is a cycle at the base frequency and a 1 one at twice it.
        // The letter P in the fourth byte has only half of the first cycle
        // sent, and in the fifth only half of the last. Stepped over, too.
        if (chunkLen < 5) break;
        const cycleCount = Math.min(uefData[chunkStart] | (uefData[chunkStart + 1] << 8) | (uefData[chunkStart + 2] << 16), (chunkLen - 5) * 8);
        const firstIsPulse = uefData[chunkStart + 3] === 0x50;
        const lastIsPulse = uefData[chunkStart + 4] === 0x50;
        for (let cycle = 0; cycle < cycleCount; cycle++) {
          if ((cycle & 7) === 0) assertTransitionCount(transitions.length);
          const fast = ((uefData[chunkStart + 5 + (cycle >> 3)] >> (7 - (cycle & 7))) & 1) === 1;
          const half = fast ? oneHalf() : zeroHalf();
          const isPulse = (cycle === 0 && firstIsPulse) || (cycle === cycleCount - 1 && lastIsPulse);
          ({ tState, level } = isPulse ? encodePulse(transitions, tState, level, half) : encodeFskCycles(transitions, tState, level, half, 1));
        }
        break;
      }

      case 0x0104: { // Defined data block
        if (chunkLen < 3) break;
        // How many data bits a packet has; the parity, as the letter N, E or
        // O; and the stop bits, where a negative count asks for that many and
        // one short wave more. The parity was looked for as 0, 1 or 2, which
        // no letter is, so it was never sent; the data bits were not looked at.
        const declaredBits = uefData[chunkStart];
        const dataBits = declaredBits >= 1 && declaredBits <= 8 ? declaredBits : 8;
        const parityType = uefData[chunkStart + 1];
        const parity: "none" | "even" | "odd" =
          parityType === 0x45 || parityType === 0x65 || parityType === 2 ? "even"
          : parityType === 0x4f || parityType === 0x6f || parityType === 1 ? "odd"
          : "none";
        const stopCount = (uefData[chunkStart + 2] << 24) >> 24;
        const stopBits = Math.abs(stopCount) || 1;

        for (let i = 3; i < chunkLen; i++) {
          assertTransitionCount(transitions.length);
          ({ tState, level } = encodeSerialByte(
            transitions, uefData[chunkStart + i], tState, level,
            zeroHalf(), oneHalf(), cyclesPerBit, 2 * cyclesPerBit,
            { bitOrder: "lsb", startBits: 1, stopBits, parity, dataBits },
          ));
          // "a single wave ... at twice the base frequency"
          if (stopCount < 0) ({ tState, level } = encodeFskCycles(transitions, tState, level, oneHalf(), 1));
        }
        break;
      }

      case 0x0110: { // Carrier tone (high tone)
        if (chunkLen < 2) break;
        const numCycles = readU16(uefData, chunkStart);
        for (let i = 0; i < numCycles; i++) {
          ({ tState, level } = encodeFskCycles(transitions, tState, level, carrierHalf(), 1));
        }
        break;
      }

      case 0x0111: { // Carrier tone with dummy byte
        if (chunkLen < 4) break;
        const cyclesBefore = readU16(uefData, chunkStart);
        const cyclesAfter = readU16(uefData, chunkStart + 2);

        // Carrier before
        for (let i = 0; i < cyclesBefore; i++) {
          ({ tState, level } = encodeFskCycles(transitions, tState, level, carrierHalf(), 1));
        }

        // Dummy byte 0xAA
        ({ tState, level } = encodeSerialByte(
          transitions, 0xaa, tState, level,
          zeroHalf(), oneHalf(), cyclesPerBit, 2 * cyclesPerBit,
          { bitOrder: "lsb", startBits: 1, stopBits: 1, parity: "none" },
        ));

        // Carrier after
        for (let i = 0; i < cyclesAfter; i++) {
          ({ tState, level } = encodeFskCycles(transitions, tState, level, carrierHalf(), 1));
        }
        break;
      }

      case 0x0112: { // Integer gap
        if (chunkLen < 2) break;
        const halfBitPeriods = readU16(uefData, chunkStart);
        // Each half-bit-period = 1/(2*baudRate) seconds
        const gapSeconds = halfBitPeriods / (2 * baseFreq);
        tState += Math.round(gapSeconds * clockHz);
        break;
      }

      case 0x0113: { // Change of base frequency
        if (chunkLen < 4) break;
        const newFreq = readFloat32(uefData, chunkStart);
        if (newFreq > 0 && isFinite(newFreq)) {
          baseFreq = newFreq;
        }
        break;
      }

      case 0x0116: { // Floating-point gap
        if (chunkLen < 4) break;
        const gapSec = readFloat32(uefData, chunkStart);
        if (gapSec > 0 && isFinite(gapSec)) {
          tState += Math.round(gapSec * clockHz);
        }
        break;
      }

      case 0x0117: { // Data encoding format change
        // A 16-bit value: 300 or 1200, the baud. Anything else the format
        // leaves undefined, and it is left as it was. This was taken for a
        // switch between two modulations, and ignored.
        if (chunkLen < 2) break;
        const baud = readU16(uefData, chunkStart);
        if (baud === 300) cyclesPerBit = 4;
        else if (baud === 1200) cyclesPerBit = 1;
        break;
      }

      default:
        // Unknown chunk — skip (already advanced offset)
        break;
    }

    // A chunk can describe far more signal than it takes to write: a gap is
    // four bytes for any length of silence.
    assertTapeBudget(transitions.length, tState, clockHz);
  }

  return transitions;
}

/** Detect UEF by signature, decompressing first when the file is gzipped. */
function detectUef(data: Uint8Array): boolean {
  if (data.length < 12) return false;

  if (data[0] === GZIP_MAGIC[0] && data[1] === GZIP_MAGIC[1]) {
    // Previously this returned true for ANY gzip file. At priority 85 that outranks WAV
    // and every other content-detected format, so any .gz was claimed by UEF and then
    // decoded to an empty tape. Verify the signature instead of assuming it.
    return isGzippedUef(data);
  }

  for (let i = 0; i < 10; i++) {
    if (data[i] !== UEF_SIGNATURE[i]) return false;
  }
  return true;
}

export const uefFormat: CassetteFormat = {
  id: "uef",
  name: "UEF (BBC Micro / Acorn)",
  extensions: [".uef"],
  priority: 85,
  detect: detectUef,
  toTransitions: uefToTransitions,
};
