/**
 * Uniform adapter layer wrapping all 17 cassette tape encodings.
 *
 * Each adapter provides a consistent interface for the tape converter,
 * mapping to the underlying encoding functions with their reference clocks.
 */

import type { EncodingAdapter } from "./types";
import { REFERENCE_CLOCKS } from "./constants";

// KCS family
import { kcsEncode, kcsDecode, KCS_STANDARD } from "@/tools/ide/lib/core/emulator/cassette/encodings/kcs";
import { cutsEncode, cutsDecode } from "@/tools/ide/lib/core/emulator/cassette/encodings/cuts";
import { bbcMicroEncode, bbcMicroDecode } from "@/tools/ide/lib/core/emulator/cassette/encodings/bbc-micro-encoding";
import { acornAtomEncode, acornAtomDecode } from "@/tools/ide/lib/core/emulator/cassette/encodings/acorn-atom-encoding";
import { msxEncode, msxDecode } from "@/tools/ide/lib/core/emulator/cassette/encodings/msx-encoding";
import { basicodeEncode, basicodeDecode, basicodeDecodeChecked } from "@/tools/ide/lib/core/emulator/cassette/encodings/basicode-encoding";
import { dragonCocoEncode, dragonCocoDecode } from "@/tools/ide/lib/core/emulator/cassette/encodings/dragon-coco-encoding";

// Unique encodings
import { spectrumEncode, spectrumDecode, spectrumDecodeChecked } from "@/tools/ide/lib/core/emulator/cassette/encodings/zx-spectrum-encoding";
import { c64Encode, c64Decode, c64DecodeChecked } from "@/tools/ide/lib/core/emulator/cassette/encodings/c64-encoding";
import { atariEncode, atariDecode } from "@/tools/ide/lib/core/emulator/cassette/encodings/atari-encoding";
import { apple2Encode, apple2Decode, apple2DecodeChecked } from "@/tools/ide/lib/core/emulator/cassette/encodings/apple2-encoding";
import { ti99Encode, ti99Decode, ti99DecodeChecked } from "@/tools/ide/lib/core/emulator/cassette/encodings/ti99-encoding";
import { cosmacEncode, cosmacDecode, cosmacDecodeChecked } from "@/tools/ide/lib/core/emulator/cassette/encodings/cosmac-encoding";

// System-specific (in component dirs)
import { casToTransitions, transitionsToCas } from "@/tools/ide/lib/core/emulator/components/trs80/cas-encoding";
import { apple1Encode, apple1Decode } from "@/tools/ide/lib/core/emulator/components/apple1/apple1-encoding";

function ref(id: string) {
  return REFERENCE_CLOCKS[id] ?? { clockHz: 1_000_000, system: "Unknown" };
}

export const encodingAdapters: EncodingAdapter[] = [
  {
    id: "trs80-cas",
    name: "TRS-80 CAS",
    system: ref("trs80-cas").system,
    referenceClockHz: ref("trs80-cas").clockHz,
    method: "FSK 735/1470 Hz, 500 baud",
    encode: (data, clockHz) => casToTransitions(data, clockHz, 500),
    decode: (transitions, clockHz) => transitionsToCas(transitions, clockHz, 500),
  },
  {
    id: "apple1-aci",
    name: "Apple 1 ACI",
    system: ref("apple1-aci").system,
    referenceClockHz: ref("apple1-aci").clockHz,
    method: "FSK 1000/2000 Hz",
    encode: apple1Encode,
    decode: apple1Decode,
  },
  {
    id: "kcs",
    name: "KCS (300 baud)",
    system: ref("kcs").system,
    referenceClockHz: ref("kcs").clockHz,
    method: "FSK 1200/2400 Hz, 300 baud",
    encode: (data, clockHz) => kcsEncode(data, clockHz, KCS_STANDARD),
    decode: (transitions, clockHz) => kcsDecode(transitions, clockHz, KCS_STANDARD),
  },
  {
    id: "cuts",
    name: "CUTS (1200 baud)",
    system: ref("cuts").system,
    referenceClockHz: ref("cuts").clockHz,
    method: "FSK 1200/2400 Hz, 1200 baud",
    encode: cutsEncode,
    decode: cutsDecode,
  },
  {
    id: "bbc-micro",
    name: "BBC Micro",
    system: ref("bbc-micro").system,
    referenceClockHz: ref("bbc-micro").clockHz,
    method: "FSK 1200/2400 Hz, 1200 baud",
    encode: bbcMicroEncode,
    decode: bbcMicroDecode,
  },
  {
    id: "acorn-atom",
    name: "Acorn Atom",
    system: ref("acorn-atom").system,
    referenceClockHz: ref("acorn-atom").clockHz,
    method: "FSK 1200/2400 Hz, 300 baud",
    encode: acornAtomEncode,
    decode: acornAtomDecode,
  },
  {
    id: "msx-1200",
    name: "MSX (1200 baud)",
    system: ref("msx-1200").system,
    referenceClockHz: ref("msx-1200").clockHz,
    method: "FSK 1200/2400 Hz, 1200 baud",
    encode: (data, clockHz) => msxEncode(data, clockHz, false),
    decode: (transitions, clockHz) => msxDecode(transitions, clockHz, false),
  },
  {
    id: "msx-2400",
    name: "MSX (2400 baud)",
    system: ref("msx-2400").system,
    referenceClockHz: ref("msx-2400").clockHz,
    method: "FSK 2400/4800 Hz, 2400 baud",
    encode: (data, clockHz) => msxEncode(data, clockHz, true),
    decode: (transitions, clockHz) => msxDecode(transitions, clockHz, true),
  },
  {
    id: "basicode",
    name: "BASICODE",
    system: ref("basicode").system,
    referenceClockHz: ref("basicode").clockHz,
    method: "FSK 1200/2400 Hz, 1200 baud",
    encode: basicodeEncode,
    decode: basicodeDecode,
    decodeChecked: basicodeDecodeChecked,
  },
  {
    id: "dragon-coco",
    name: "Dragon / CoCo",
    system: ref("dragon-coco").system,
    referenceClockHz: ref("dragon-coco").clockHz,
    method: "FSK 1200/2400 Hz, 1500 baud",
    encode: dragonCocoEncode,
    decode: dragonCocoDecode,
  },
  {
    id: "zx-spectrum",
    name: "ZX Spectrum",
    system: ref("zx-spectrum").system,
    referenceClockHz: ref("zx-spectrum").clockHz,
    method: "Pulse-pair 855/1710 T-states",
    encode: spectrumEncode,
    decode: spectrumDecode,
    decodeChecked: spectrumDecodeChecked,
  },
  {
    id: "c64",
    name: "Commodore C64",
    system: ref("c64").system,
    referenceClockHz: ref("c64").clockHz,
    method: "Triple pulse-width (S/M/L)",
    encode: c64Encode,
    decode: c64Decode,
    decodeChecked: c64DecodeChecked,
  },
  {
    id: "atari",
    name: "Atari 8-bit",
    system: ref("atari").system,
    referenceClockHz: ref("atari").clockHz,
    method: "FSK 3995/5327 Hz, 600 baud",
    encode: atariEncode,
    decode: atariDecode,
  },
  {
    id: "apple2",
    name: "Apple II",
    system: ref("apple2").system,
    referenceClockHz: ref("apple2").clockHz,
    method: "FSK 1000/2000 Hz",
    encode: apple2Encode,
    decode: apple2Decode,
    decodeChecked: apple2DecodeChecked,
  },
  {
    id: "ti99",
    name: "TI-99/4",
    system: ref("ti99").system,
    referenceClockHz: ref("ti99").clockHz,
    method: "FSK 690/1379 Hz",
    encode: ti99Encode,
    decode: ti99Decode,
    decodeChecked: ti99DecodeChecked,
  },
  {
    id: "cosmac",
    name: "COSMAC VIP",
    system: ref("cosmac").system,
    referenceClockHz: ref("cosmac").clockHz,
    method: "FSK 800/2000 Hz",
    encode: cosmacEncode,
    decode: cosmacDecode,
    decodeChecked: cosmacDecodeChecked,
  },
];

/** Look up an encoding adapter by ID */
export function getEncodingAdapter(id: string): EncodingAdapter | undefined {
  return encodingAdapters.find((a) => a.id === id);
}
