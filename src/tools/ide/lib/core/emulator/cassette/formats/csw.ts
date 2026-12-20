/**
 * CSW file format parser — Compressed Square Wave.
 *
 * CSW stores RLE-compressed transition data that maps almost directly
 * to Transition[]. Each pulse entry represents the number of samples
 * before the next signal edge.
 *
 * Version 1 header (32 bytes):
 *   0x00: "Compressed Square Wave" (22 bytes) + 0x1A
 *   0x17: Major version (1)
 *   0x18: Minor version
 *   0x19: Sample rate (2 bytes LE)
 *   0x1B: Compression type (1 = RLE)
 *   0x1C: Flags (bit 0 = initial polarity)
 *   0x1D: Reserved (3 bytes)
 *   0x20: Pulse data...
 *
 * Version 2 header (52 bytes):
 *   0x00: "Compressed Square Wave" (22 bytes) + 0x1A
 *   0x17: Major version (2)
 *   0x18: Minor version
 *   0x19: Sample rate (4 bytes LE)
 *   0x1D: Total pulses (4 bytes LE)
 *   0x21: Compression type (1 = RLE, 2 = Z-RLE)
 *   0x22: Flags (bit 0 = initial polarity)
 *   0x23: Header extension length
 *   0x24: Encoding application description (null-terminated)
 *   0x34+HDR: Pulse data...
 *
 * RLE encoding:
 *   byte 1-255: pulse duration in samples
 *   byte 0x00 + 4 bytes LE: exact pulse duration for long pulses
 *
 * Systems: Cross-platform (ZX Spectrum, BBC Micro, Amstrad, etc.)
 */

import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";
import type { CassetteFormat } from "@/tools/ide/lib/core/emulator/cassette/cassette-format-registry";
import { encodePulse } from "@/tools/ide/lib/core/emulator/cassette/encodings/fsk-utils";

import { readU16, readU32 } from "./bytes";
import { assertTapeDuration, assertTransitionCount, inflateTapeData } from "@/tools/ide/lib/core/emulator/cassette/tape-budget";

const CSW_SIGNATURE = "Compressed Square Wave";

function cswToTransitions(data: Uint8Array, clockHz: number): Transition[] {
  if (data.length < 32) return [];

  const majorVersion = data[0x17];
  let sampleRate: number;
  let compressionType: number;
  let initialPolarity: boolean;
  let pulseDataOffset: number;

  if (majorVersion === 1) {
    sampleRate = readU16(data, 0x19);
    compressionType = data[0x1b];
    initialPolarity = (data[0x1c] & 1) !== 0;
    pulseDataOffset = 0x20;
  } else if (majorVersion === 2) {
    if (data.length < 52) return [];
    sampleRate = readU32(data, 0x19);
    compressionType = data[0x21];
    initialPolarity = (data[0x22] & 1) !== 0;
    const hdrExtLen = data[0x23];
    pulseDataOffset = 0x34 + hdrExtLen;
  } else {
    return []; // Unknown version
  }

  if (sampleRate === 0) return [];

  // Get pulse data (decompress if Z-RLE)
  let pulseData: Uint8Array;
  if (compressionType === 2) {
    // Z-RLE. CSW v2 compresses the pulse stream with zlib (RFC 1950), not raw deflate or
    // gzip. Unpacked up to the size no tape reaches; a one-shot inflate turned a megabyte
    // of file into a gigabyte of pulses before anything looked.
    const unpacked = inflateTapeData(data.subarray(pulseDataOffset), "zlib");
    if (!unpacked) return [];
    pulseData = unpacked;
  } else {
    pulseData = data.slice(pulseDataOffset);
  }

  const transitions: Transition[] = [];
  let tState = 0;
  let level = initialPolarity;

  let i = 0;
  while (i < pulseData.length) {
    assertTransitionCount(transitions.length);
    let pulseSamples: number;
    if (pulseData[i] !== 0) {
      pulseSamples = pulseData[i];
      i++;
    } else {
      if (i + 4 >= pulseData.length) break;
      pulseSamples = readU32(pulseData, i + 1);
      i += 5;
    }

    const duration = Math.round(pulseSamples * (clockHz / sampleRate));
    ({ tState, level } = encodePulse(transitions, tState, level, duration));
  }

  return transitions;
}

function writeU16(buf: Uint8Array, offset: number, value: number): void {
  buf[offset] = value & 0xff;
  buf[offset + 1] = (value >> 8) & 0xff;
}

function writeU32(buf: Uint8Array, offset: number, value: number): void {
  buf[offset] = value & 0xff;
  buf[offset + 1] = (value >> 8) & 0xff;
  buf[offset + 2] = (value >> 16) & 0xff;
  buf[offset + 3] = (value >>> 24) & 0xff;
}

/**
 * Serialize transitions to CSW v1 format (RLE-compressed).
 *
 * Converts each transition gap into sample counts at 44100 Hz,
 * then RLE-encodes: byte 1-255 = sample count, 0x00 + 4-byte LE = long count.
 */
function transitionsToCsw(transitions: Transition[], clockHz: number): Uint8Array {
  if (transitions.length === 0) return new Uint8Array(0);

  const sampleRate = 44100;
  assertTapeDuration(transitions[transitions.length - 1].tState / clockHz);
  const initialPolarity = transitions.length > 0 ? !transitions[0].level : false;

  // Build RLE pulse data
  const pulseBytes: number[] = [];
  let prevTState = 0;

  for (let i = 0; i < transitions.length; i++) {
    const deltaTStates = transitions[i].tState - prevTState;
    prevTState = transitions[i].tState;

    const samples = Math.max(1, Math.round(deltaTStates * (sampleRate / clockHz)));

    if (samples <= 255) {
      pulseBytes.push(samples);
    } else {
      // Overflow: 0x00 + 4-byte LE
      pulseBytes.push(0x00);
      pulseBytes.push(samples & 0xff);
      pulseBytes.push((samples >> 8) & 0xff);
      pulseBytes.push((samples >> 16) & 0xff);
      pulseBytes.push((samples >>> 24) & 0xff);
    }
  }

  // CSW v1 header: 32 bytes
  const headerSize = 0x20;
  const result = new Uint8Array(headerSize + pulseBytes.length);

  // Signature: "Compressed Square Wave" + 0x1A
  for (let i = 0; i < CSW_SIGNATURE.length; i++) {
    result[i] = CSW_SIGNATURE.charCodeAt(i);
  }
  result[0x16] = 0x1a;

  // Version 1.01
  result[0x17] = 1;  // major
  result[0x18] = 1;  // minor

  // Sample rate (16-bit LE)
  writeU16(result, 0x19, sampleRate);

  // Compression type: 1 = RLE
  result[0x1b] = 1;

  // Flags: bit 0 = initial polarity
  result[0x1c] = initialPolarity ? 1 : 0;

  // Reserved (3 bytes at 0x1D-0x1F) — already zero

  // Pulse data
  result.set(pulseBytes, headerSize);

  return result;
}

/** Detect CSW by signature string */
function detectCsw(data: Uint8Array): boolean {
  if (data.length < 32) return false;
  for (let i = 0; i < CSW_SIGNATURE.length; i++) {
    if (data[i] !== CSW_SIGNATURE.charCodeAt(i)) return false;
  }
  return data[0x16] === 0x1a; // Terminator byte
}

export const cswFormat: CassetteFormat = {
  id: "csw",
  name: "CSW (Compressed Square Wave)",
  extensions: [".csw"],
  priority: 90,
  detect: detectCsw,
  toTransitions: cswToTransitions,
  fromTransitions: transitionsToCsw,
};
