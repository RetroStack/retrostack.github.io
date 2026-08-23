import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";

export interface EncodingAdapter {
  id: string;
  name: string;
  system: string;
  referenceClockHz: number;
  method: string;
  encode: (data: Uint8Array, clockHz: number) => Transition[];
  decode: (transitions: Transition[], clockHz: number) => Uint8Array;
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
