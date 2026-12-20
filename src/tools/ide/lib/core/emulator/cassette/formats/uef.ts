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
 *   0x0104 — Defined data block (custom framing)
 *   0x0110 — Carrier tone (N cycles of high-frequency tone)
 *   0x0111 — Carrier tone with dummy byte
 *   0x0112 — Integer gap (silence in half-bit-period units)
 *   0x0113 — Change of base frequency (IEEE 754 float)
 *   0x0116 — Floating-point gap (IEEE 754 float, seconds)
 *
 * Default encoding: BBC Micro 1200 baud FSK
 *   "0" = 1 cycle of 1200 Hz
 *   "1" = 2 cycles of 2400 Hz
 *   Carrier tone = continuous 2400 Hz
 *
 * Systems: BBC Micro Model A/B, Acorn Electron, BBC Master.
 * Reference: https://electrem.emuunlim.com/UEFspec.html
 */

import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";
import type { CassetteFormat } from "@/tools/ide/lib/core/emulator/cassette/cassette-format-registry";
import { readU16, readU32 } from "./bytes";
import { assertTapeBudget, assertTransitionCount } from "@/tools/ide/lib/core/emulator/cassette/tape-budget";
import { gunzipSync } from "fflate";
import {
  halfPeriodTStates,
  encodeFskCycles,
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
 * Try to decompress gzip data using DecompressionStream (available in modern browsers/workers).
 * Falls back to returning null if not available.
 */
/** Refuse absurd inflated sizes rather than letting a zip bomb exhaust memory. */
const MAX_INFLATED_BYTES = 32 * 1024 * 1024;

/**
 * Decompress a gzipped UEF.
 *
 * This used to return null unconditionally — the DecompressionStream check above it was
 * dead code, since that API is async and CassetteFormat.toTransitions is synchronous. So
 * every gzipped UEF silently produced an empty tape. fflate's gunzipSync is synchronous,
 * which is what the interface requires.
 */
function tryGunzip(data: Uint8Array): Uint8Array | null {
  if (data.length < 2 || data[0] !== GZIP_MAGIC[0] || data[1] !== GZIP_MAGIC[1]) {
    return null;
  }
  try {
    const out = gunzipSync(data);
    return out.length > MAX_INFLATED_BYTES ? null : out;
  } catch {
    return null;
  }
}

/** Does this decompress to something carrying the UEF signature? */
function isGzippedUef(data: Uint8Array): boolean {
  const inflated = tryGunzip(data);
  if (!inflated || inflated.length < 12) return false;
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
            zeroHalf(), oneHalf(), 1, 2,
            { bitOrder: "lsb", startBits: 1, stopBits: 1, parity: "none" },
          ));
        }
        break;
      }

      case 0x0104: { // Defined data block
        if (chunkLen < 3) break;
        const dataBitsPerPacket = uefData[chunkStart]; // usually 8
        const parityType = uefData[chunkStart + 1]; // 0=N, 1=O, 2=E
        const stopBitsSpec = uefData[chunkStart + 2];
        // stopBitsSpec is encoded as: -log2(actual stop bits) but commonly just 1
        // Simplified: treat as literal value clamped to [1,2]
        const stopBits = Math.max(1, Math.min(2, stopBitsSpec || 1));
        const parity: "none" | "even" | "odd" =
          parityType === 1 ? "odd" : parityType === 2 ? "even" : "none";

        for (let i = 3; i < chunkLen; i++) {
          assertTransitionCount(transitions.length);
          ({ tState, level } = encodeSerialByte(
            transitions, uefData[chunkStart + i], tState, level,
            zeroHalf(), oneHalf(), 1, 2,
            { bitOrder: "lsb", startBits: 1, stopBits, parity },
          ));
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
          zeroHalf(), oneHalf(), 1, 2,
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
        // 0 = FM, 1 = Manchester — we only support FM (standard)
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
