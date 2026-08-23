/**
 * Barrel export and registration for all cassette tape encodings.
 *
 * Encoding summary (13 total + 2 existing):
 *
 * KCS family (parameterized, 1200/2400 Hz FSK):
 *   - KCS (Kansas City Standard) — KIM-1, Altair, IMSAI, SOL-20 (300 baud)
 *   - CUTS (Processor Technology) — SOL-20 high-speed (1200 baud)
 *   - BBC Micro — BBC Micro, Acorn Electron (1200 baud, 1 stop bit)
 *   - Acorn Atom — Acorn Atom (300 baud, 1 stop bit)
 *   - MSX — MSX, MSX2, SVI-318/328 (1200/2400 baud)
 *   - BASICODE — Cross-platform radio broadcast (1200 baud, STX/ETX framing)
 *   - Dragon/CoCo — Dragon 32/64, Tandy CoCo (1500 baud, MSB first)
 *
 * Unique encodings:
 *   - ZX Spectrum — Pulse-pair width modulation (855/1710 T-states)
 *   - Commodore C64/VIC-20 — Triple pulse-width (S/M/L pulses)
 *   - Atari 8-bit — FSK 3995/5327 Hz (600 baud)
 *   - Apple II — FSK 1000/2000 Hz with sync byte and checksum
 *   - TI-99/4 — FSK 690/1379 Hz with error-correction doubling
 *   - COSMAC VIP/ELF — FSK 800/2000 Hz with parity
 *
 * Already implemented (in system-specific component directories):
 *   - TRS-80 CAS — FSK 735/1470 Hz (500 baud)
 *   - Apple 1 ACI — FSK 1000/2000 Hz (firmware-timed)
 */

// Shared utilities
export {
  halfPeriodTStates,
  encodeFskCycles,
  encodeFskBit,
  encodeSerialByte,
  encodeLeader,
  encodePulse,
  encodeGap,
  scaleTStates,
  parityBit,
  measureHalfCycles,
  classifyHalfCycles,
  bitsToBytes,
  findSyncPattern,
  decodeFskSerialBytes,
  decodeFskSerialFrames,
} from "./fsk-utils";

// KCS family
export { kcsEncode, kcsDecode, KCS_STANDARD, type KcsParams } from "./kcs";
export { cutsEncode, cutsDecode, CUTS_PARAMS } from "./cuts";
export { bbcMicroEncode, bbcMicroDecode, BBC_MICRO_PARAMS } from "./bbc-micro-encoding";
export { acornAtomEncode, acornAtomDecode, ACORN_ATOM_PARAMS } from "./acorn-atom-encoding";
export { msxEncode, msxDecode, MSX_1200_PARAMS, MSX_2400_PARAMS } from "./msx-encoding";
export { basicodeEncode, basicodeDecode, BASICODE_PARAMS } from "./basicode-encoding";
export { dragonCocoEncode, dragonCocoDecode, DRAGON_COCO_PARAMS } from "./dragon-coco-encoding";

// Unique encodings
export { spectrumEncode, spectrumDecode, spectrumEncodeBlock } from "./zx-spectrum-encoding";
export { c64Encode, c64Decode } from "./c64-encoding";
export { atariEncode, atariDecode } from "./atari-encoding";
export { apple2Encode, apple2Decode } from "./apple2-encoding";
export { ti99Encode, ti99Decode } from "./ti99-encoding";
export { cosmacEncode, cosmacDecode } from "./cosmac-encoding";
