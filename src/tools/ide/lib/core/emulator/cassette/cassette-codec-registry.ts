/**
 * Pluggable cassette codec registry — allows system plugins to register
 * their cassette encoding/decoding formats.
 */

import type { Transition } from "./cassette-tape";

export interface CassetteCodec {
  /** Format identifier (e.g. "trs80-cas", "apple1-aci") */
  id: string;
  /** Human-readable name */
  name: string;
  /** File extensions this codec handles */
  extensions: string[];
  /** Detection priority — higher values checked first (resolves extension collisions) */
  priority?: number;
  /** Return true if the data matches this codec's expected raw format */
  detect?(data: Uint8Array): boolean;
  /** Encode raw bytes to FSK transitions */
  encode(data: Uint8Array, clockHz: number): Transition[];
  /** Decode FSK transitions back to raw bytes */
  decode(transitions: Transition[], clockHz: number): Uint8Array;
}

class CassetteCodecRegistry {
  private codecs = new Map<string, CassetteCodec>();

  register(codec: CassetteCodec): void {
    this.codecs.set(codec.id, codec);
  }

  get(id: string): CassetteCodec | undefined {
    return this.codecs.get(id);
  }

  /** Find a codec by file extension */
  detectByExtension(filename: string): CassetteCodec | undefined {
    const ext = "." + (filename.split(".").pop()?.toLowerCase() ?? "");
    for (const codec of this.codecs.values()) {
      if (codec.extensions.includes(ext)) return codec;
    }
    return undefined;
  }

  getAll(): CassetteCodec[] {
    return [...this.codecs.values()];
  }
}

export const cassetteCodecRegistry = new CassetteCodecRegistry();
