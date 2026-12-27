import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";
import type { CheckedDecode } from "@/tools/ide/lib/core/emulator/cassette/encodings/checked-decode";

export interface EncodingAdapter {
  id: string;
  name: string;
  system: string;
  referenceClockHz: number;
  method: string;
  encode: (data: Uint8Array, clockHz: number) => Transition[];
  decode: (transitions: Transition[], clockHz: number) => Uint8Array;
  /**
   * The same decode with what the tape's own checks say of it, for an
   * encoding that has any to go by: a checksum, a parity bit, a second copy.
   * Its bytes are `decode`'s where the tape is sound, and are mended from the
   * second copy where there is one and the first is damaged.
   */
  decodeChecked?: (transitions: Transition[], clockHz: number) => CheckedDecode;
}

/** What the converter remembers about a finished conversion: the bytes are regenerated on download. */
export interface ConversionResult {
  filename: string;
  size: number;
}

export interface DetectedFile {
  name: string;
  data: Uint8Array;
  size: number;
  formatId: string;
  formatName: string;
}

export interface BasicDetokenizer {
  id: string;
  name: string;
  systemEncoding: string;
  detect: (data: Uint8Array) => boolean;
  detokenize: (data: Uint8Array) => string;
}
